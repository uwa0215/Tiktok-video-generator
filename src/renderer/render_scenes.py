"""Render storyboard scenes in parallel into 1080x1920 30fps MP4 clips via Three.js + Playwright."""

from __future__ import annotations

import asyncio
import http.server
import os
import subprocess
import threading
import urllib.parse
from pathlib import Path
from typing import IO, Callable, Optional

import imageio_ffmpeg
from playwright.async_api import async_playwright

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

    # Precompute cumulative world time offsets so parallel scenes keep continuous world time
    time_offsets: list[float] = []
    acc = 0.0
    for d in scene_durations:
        time_offsets.append(acc)
        acc += d

    server, port = _start_render_server()
    base_post_url = f"http://127.0.0.1:{port}/frame_batch"
    story_payload = story.model_dump(mode="json")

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

    # Concurrency: up to 3 parallel WebGL tabs (or fewer if story has <3 scenes)
    workers_count = max(1, min(3, num_scenes, (os.cpu_count() or 4) // 2))
    queue: asyncio.Queue[int] = asyncio.Queue()
    for idx in range(num_scenes):
        queue.put_nowait(idx)

    clip_paths: list[Optional[Path]] = [None] * num_scenes
    init_lock = asyncio.Lock()

    try:
        async with async_playwright() as p:
            browser = await _launch_browser_async(p)

            async def _worker(worker_id: int) -> None:
                async with init_lock:
                    context = await browser.new_context(
                        viewport={"width": story.width, "height": story.height},
                        device_scale_factor=1,
                    )
                    page = await context.new_page()
                    await page.goto(f"http://127.0.0.1:{port}/scene.html", wait_until="networkidle")
                    await page.wait_for_function(
                        "() => typeof window.loadStory === 'function' && typeof window.updateCamera === 'function'"
                    )
                    await page.evaluate("(story) => window.loadStory(story)", story_payload)

                while not queue.empty():
                    try:
                        idx = queue.get_nowait()
                    except asyncio.QueueEmpty:
                        break

                    scene_cfg = story.scenes[idx]
                    dur = scene_durations[idx]
                    offset = time_offsets[idx]
                    scene_key = str(idx)
                    clip_path = work_dir / f"scene_{idx:02d}_{scene_cfg.id}.mp4"
                    print(
                        f"  [Render W{worker_id}] Scene {idx + 1}/{num_scenes} "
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
                        "-c:v",
                        "libx264",
                        "-preset",
                        "ultrafast",
                        "-crf",
                        "18",
                        "-pix_fmt",
                        "yuv420p",
                        "-r",
                        str(fps),
                        str(clip_path),
                    ]
                    proc = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE)
                    assert proc.stdin is not None

                    with server.lock:
                        server.ffmpeg_stdins[scene_key] = proc.stdin

                    scene_post_url = f"{base_post_url}?scene={scene_key}"
                    prev_dur = scene_durations[idx - 1] if idx > 0 else 0.0
                    try:
                        await page.evaluate(
                            "([idx, offset, dur, fps, url, prevDur]) => window.renderSceneToServer(idx, offset, dur, fps, url, prevDur)",
                            [idx, offset, dur, fps, scene_post_url, prev_dur],
                        )
                    finally:
                        with server.lock:
                            server.ffmpeg_stdins.pop(scene_key, None)
                        proc.stdin.close()
                        ret = await asyncio.to_thread(proc.wait)
                        if ret != 0:
                            raise RuntimeError(
                                f"FFmpeg failed encoding scene {scene_cfg.id} (exit {ret})"
                            )

                    clip_paths[idx] = clip_path

                await context.close()

            await asyncio.gather(*(_worker(w + 1) for w in range(workers_count)))
            await browser.close()
    finally:
        server.shutdown()
        server.server_close()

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
