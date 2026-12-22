"""Render storyboard scenes in parallel into MP4 clips via Three.js + Playwright with GPU encoding, incremental cache & watchdog retry."""

from __future__ import annotations

import asyncio
import hashlib
import http.server
import json
import os
import shutil
import subprocess
import threading
import urllib.parse
from pathlib import Path
from typing import IO, Any, Callable, Optional

import imageio_ffmpeg
from playwright.async_api import async_playwright

from src.hw_accel import (
    SCENE_CACHE_DIR,
    build_h264_encode_args,
    compute_renderer_fingerprint,
    prune_cache_dir,
)
from src.story_schema import StoryConfig

RENDERER_DIR = Path(__file__).resolve().parent
ProgressCallback = Optional[Callable[[float, str], None]]


class _RenderStreamServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True

    def __init__(self, server_address, RequestHandlerClass):
        super().__init__(server_address, RequestHandlerClass)
        self.ffmpeg_stdins: dict[str, IO[bytes]] = {}
        self.lock = threading.Lock()
        self.on_batch: Optional[Callable[[int], None]] = None


class _RenderRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(RENDERER_DIR), **kwargs)

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        pass

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/frame_batch":
            self.send_response(404)
            self.end_headers()
            return

        length = int(self.headers.get("Content-Length", "0"))
        data = self.rfile.read(length) if length > 0 else b""
        qs = urllib.parse.parse_qs(parsed.query)
        frames_count = int(qs.get("frames", ["1"])[0])
        scene_key = qs.get("scene", ["0"])[0]

        srv: _RenderStreamServer = self.server  # type: ignore[assignment]
        with srv.lock:
            stdin = srv.ffmpeg_stdins.get(scene_key)
            if stdin is not None and data:
                stdin.write(data)
            if srv.on_batch is not None:
                srv.on_batch(frames_count)

        self.send_response(200)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"OK")


def _start_render_server() -> tuple[_RenderStreamServer, int]:
    server = _RenderStreamServer(("127.0.0.1", 0), _RenderRequestHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


async def _launch_browser_async(p):
    args = [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--disable-dev-shm-usage",
        "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
    ]
    for channel in ("chrome", "msedge", None):
        try:
            if channel:
                return await p.chromium.launch(headless=True, channel=channel, args=args)
            return await p.chromium.launch(headless=True, args=args)
        except Exception:
            continue
    raise RuntimeError(
        "Could not launch Chrome, Edge, or Chromium via Playwright. "
        "Install Chrome or run 'playwright install chromium'."
    )


def compute_scene_cache_key(
    story_payload: dict[str, Any],
    idx: int,
    scene_durations: list[float],
    time_offsets: list[float],
) -> str:
    """Compute a deterministic cache hash covering scene config, transition predecessor, cast, town & renderer code."""
    sc = story_payload["scenes"][idx]
    tr = sc.get("transition") or "cross_dissolve"
    prev_tail = None
    if idx > 0 and tr not in ("cut", "fade"):
        prev_tail = {
            "scene": story_payload["scenes"][idx - 1],
            "dur": round(float(scene_durations[idx - 1]), 2),
        }
    key_obj = {
        "fp": compute_renderer_fingerprint(),
        "style": story_payload.get("visual_style", "cinematic_blocks"),
        "w": int(story_payload.get("width", 1080)),
        "h": int(story_payload.get("height", 1920)),
        "fps": int(story_payload.get("fps", 30)),
        "town": story_payload.get("town", {}),
        "cast": story_payload.get("cast", []),
        "idx": idx,
        "dur": round(float(scene_durations[idx]), 2),
        "off": round(float(time_offsets[idx]), 2),
        "scene": sc,
        "prev_tail": prev_tail,
    }
    raw = json.dumps(key_obj, sort_keys=True, ensure_ascii=True, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


async def _render_story_scenes_async(
    story: StoryConfig,
    scene_durations: list[float],
    work_dir: Path,
    on_progress: ProgressCallback = None,
) -> list[Path]:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    fps = story.fps
    num_scenes = len(story.scenes)
    total_all_frames = sum(max(1, int(round(d * fps))) for d in scene_durations)
    completed_frames = 0

    time_offsets: list[float] = []
    acc = 0.0
    for d in scene_durations:
        time_offsets.append(acc)
        acc += d

    story_payload = story.model_dump(mode="json")
    SCENE_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    clip_paths: list[Optional[Path]] = [None] * num_scenes
    scene_hashes: list[str] = []
    uncached_indices: list[int] = []

    for idx in range(num_scenes):
        sc_hash = compute_scene_cache_key(story_payload, idx, scene_durations, time_offsets)
        scene_hashes.append(sc_hash)
        cached_mp4 = SCENE_CACHE_DIR / f"{sc_hash}.mp4"
        dest_mp4 = work_dir / f"scene_{idx:02d}_{story.scenes[idx].id}.mp4"
        if cached_mp4.exists() and cached_mp4.stat().st_size >= 4096:
            shutil.copy2(cached_mp4, dest_mp4)
            clip_paths[idx] = dest_mp4
            cached_frames = max(1, int(round(scene_durations[idx] * fps)))
            completed_frames += cached_frames
        else:
            uncached_indices.append(idx)

    if completed_frames > 0 and on_progress:
        cache_cnt = num_scenes - len(uncached_indices)
        frac = min(0.99, completed_frames / max(1, total_all_frames))
        on_progress(
            frac,
            f"Loaded {cache_cnt}/{num_scenes} unchanged 3D scenes from Smart Cache",
        )
        print(f"  [Cache] Reused {cache_cnt}/{num_scenes} cached 3D scenes.", flush=True)

    if not uncached_indices:
        if on_progress:
            on_progress(1.0, f"All {num_scenes} 3D scenes loaded from Smart Cache!")
        return [c for c in clip_paths if c is not None]

    server, port = _start_render_server()
    base_post_url = f"http://127.0.0.1:{port}/frame_batch"

    def _handle_batch(n_frames: int) -> None:
        nonlocal completed_frames
        completed_frames += n_frames
        if on_progress:
            frac = min(0.99, completed_frames / max(1, total_all_frames))
            on_progress(
                frac,
                f"Rendering 3D Block-Town ({completed_frames}/{total_all_frames} frames across {num_scenes} scenes)",
            )

    server.on_batch = _handle_batch

    workers_count = max(1, min(3, len(uncached_indices), (os.cpu_count() or 4) // 2))
    queue: asyncio.Queue[int] = asyncio.Queue()
    for idx in uncached_indices:
        queue.put_nowait(idx)

    init_lock = asyncio.Lock()

    async def _create_worker_page(browser):
        async with init_lock:
            context = await browser.new_context(
                viewport={"width": story.width, "height": story.height},
                device_scale_factor=1,
            )
            page = await context.new_page()
            js_errors: list[str] = []
            page.on("pageerror", lambda err: js_errors.append(str(err)))
            page.on("crash", lambda _: js_errors.append("Playwright renderer tab crashed"))
            await page.goto(f"http://127.0.0.1:{port}/scene.html", wait_until="networkidle")
            await page.wait_for_function(
                "() => typeof window.loadStory === 'function' && typeof window.updateCamera === 'function'"
            )
            await page.evaluate("(story) => window.loadStory(story)", story_payload)
            return context, page, js_errors

    async def _render_one_scene(page, js_errors: list[str], idx: int, force_cpu: bool = False) -> Path:
        scene_cfg = story.scenes[idx]
        dur = scene_durations[idx]
        offset = time_offsets[idx]
        scene_key = str(idx)
        clip_path = work_dir / f"scene_{idx:02d}_{scene_cfg.id}.mp4"
        v_args, enc_name = build_h264_encode_args(purpose="scene", force_cpu=force_cpu)
        print(
            f"  [Render {enc_name}] Scene {idx + 1}/{num_scenes} "
            f"({scene_cfg.id}, {dur:.1f}s, mood={scene_cfg.mood})...",
            flush=True,
        )

        ff_cmd = [
            ffmpeg_exe,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "image2pipe",
            "-vcodec",
            "mjpeg",
            "-framerate",
            str(fps),
            "-i",
            "-",
            *v_args,
            "-r",
            str(fps),
            str(clip_path),
        ]
        proc = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE)
        assert proc.stdin is not None
        js_errors.clear()

        with server.lock:
            server.ffmpeg_stdins[scene_key] = proc.stdin

        scene_post_url = f"{base_post_url}?scene={scene_key}"
        prev_dur = scene_durations[idx - 1] if idx > 0 else 0.0
        timeout_sec = max(90.0, dur * 20.0)
        try:
            await asyncio.wait_for(
                page.evaluate(
                    "([idx, offset, dur, fps, url, prevDur]) => window.renderSceneToServer(idx, offset, dur, fps, url, prevDur)",
                    [idx, offset, dur, fps, scene_post_url, prev_dur],
                ),
                timeout=timeout_sec,
            )
            if js_errors:
                raise RuntimeError(f"WebGL/JS error in {scene_cfg.id}: {'; '.join(js_errors)}")
        finally:
            with server.lock:
                server.ffmpeg_stdins.pop(scene_key, None)
            try:
                proc.stdin.close()
            except Exception:
                pass
            ret = await asyncio.to_thread(proc.wait)
            if ret != 0:
                raise RuntimeError(f"FFmpeg ({enc_name}) failed encoding scene {scene_cfg.id} (exit {ret})")

        if not clip_path.exists() or clip_path.stat().st_size < 4096:
            raise RuntimeError(f"Rendered clip {clip_path.name} is empty or corrupt.")
        return clip_path

    try:
        async with async_playwright() as p:
            browser = await _launch_browser_async(p)

            async def _worker(worker_id: int) -> None:
                context, page, js_errors = await _create_worker_page(browser)
                while not queue.empty():
                    try:
                        idx = queue.get_nowait()
                    except asyncio.QueueEmpty:
                        break

                    try:
                        clip_path = await _render_one_scene(page, js_errors, idx, force_cpu=False)
                    except Exception as exc:
                        print(f"  [Watchdog W{worker_id}] Scene {idx + 1} retrying on fresh tab ({exc})...", flush=True)
                        try:
                            await context.close()
                        except Exception:
                            pass
                        context, page, js_errors = await _create_worker_page(browser)
                        clip_path = await _render_one_scene(page, js_errors, idx, force_cpu=True)

                    clip_paths[idx] = clip_path
                    try:
                        shutil.copy2(clip_path, SCENE_CACHE_DIR / f"{scene_hashes[idx]}.mp4")
                    except Exception:
                        pass

                await context.close()

            await asyncio.gather(*(_worker(w + 1) for w in range(workers_count)))
            await browser.close()
    finally:
        server.shutdown()
        server.server_close()

    prune_cache_dir(SCENE_CACHE_DIR, max_files=65, extensions=(".mp4",))
    if on_progress:
        on_progress(1.0, f"Finished rendering all {num_scenes} 3D scenes.")
    return [c for c in clip_paths if c is not None]


def render_story_scenes(
    story: StoryConfig,
    scene_durations: list[float],
    work_dir: Path,
    on_progress: ProgressCallback = None,
) -> list[Path]:
    """Render each scene in `story` to an individual 30fps H.264 clip in `work_dir`."""
    work_dir.mkdir(parents=True, exist_ok=True)
    return asyncio.run(
        _render_story_scenes_async(
            story=story,
            scene_durations=scene_durations,
            work_dir=work_dir,
            on_progress=on_progress,
        )
    )
