#!/usr/bin/env python3
"""Reelzology — Local Animated Shorts Studio Server.

Run:
    python app.py
Then open http://127.0.0.1:8000 in your browser.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

import imageio_ffmpeg
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from src.audio import (
    fetch_elevenlabs_library_voices,
    list_creatory_voices,
    synthesize_voice_preview,
)
from src.hw_accel import (
    clear_studio_caches,
    compute_renderer_fingerprint,
    detect_best_h264_encoder,
    get_cache_stats,
)
from src.pipeline import generate_story_video
from src.story_generator import generate_story_from_rule
from src.story_schema import CharacterConfig, StoryConfig, load_story, save_story
from src.studio_store import (
    CHARS_DIR,
    CREATORY_CAPTION_LOOKS,
    CREATORY_STYLES_CATALOG,
    FONTS_DIR,
    create_character_from_image,
    delete_character,
    load_characters,
    load_settings,
    save_settings,
)

ROOT_DIR = Path(__file__).resolve().parent
STORIES_DIR = ROOT_DIR / "stories"
OUTPUT_DIR = ROOT_DIR / "output"
VOICEOVERS_DIR = OUTPUT_DIR / "voiceovers"
THUMBS_DIR = OUTPUT_DIR / "thumbnails"
CAPTIONS_DIR = OUTPUT_DIR / "captions"
WEB_DIR = ROOT_DIR / "src" / "web"

for _d in (STORIES_DIR, OUTPUT_DIR, VOICEOVERS_DIR, THUMBS_DIR, CAPTIONS_DIR, CHARS_DIR, FONTS_DIR):
    _d.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Reelzology")
app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")
app.mount("/videos", StaticFiles(directory=str(OUTPUT_DIR)), name="videos")
app.mount("/thumbnails", StaticFiles(directory=str(THUMBS_DIR)), name="thumbnails")
app.mount("/captions", StaticFiles(directory=str(CAPTIONS_DIR)), name="captions")
app.mount("/voiceovers", StaticFiles(directory=str(VOICEOVERS_DIR)), name="voiceovers")
app.mount("/renderer", StaticFiles(directory=str(ROOT_DIR / "src" / "renderer")), name="renderer")
app.mount("/characters-media", StaticFiles(directory=str(CHARS_DIR)), name="characters_media")
app.mount("/fonts-media", StaticFiles(directory=str(FONTS_DIR)), name="fonts_media")


@app.exception_handler(Exception)
async def _unhandled_json_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(status_code=500, content={"detail": f"Server error: {exc}"})


_DURATION_CACHE: dict[tuple[str, float, int], float] = {}
_JOBS: dict[str, dict[str, Any]] = {}
_JOBS_LOCK = threading.Lock()

VALID_STYLES = {s["id"] for s in CREATORY_STYLES_CATALOG}

FORMAT_DIMS: dict[str, tuple[int, int]] = {
    "9:16": (1080, 1920),
    "3:4": (1080, 1440),
    "16:9": (1920, 1080),
}


def _probe_duration(media_path: Path) -> float:
    stat = media_path.stat()
    key = (media_path.name, stat.st_mtime, stat.st_size)
    if key in _DURATION_CACHE:
        return _DURATION_CACHE[key]
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.run(
        [ffmpeg_exe, "-hide_banner", "-i", str(media_path)],
        capture_output=True,
        text=True,
    )
    m = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr)
    dur = 0.0
    if m:
        dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    _DURATION_CACHE[key] = round(dur, 1)
    return _DURATION_CACHE[key]


def _fmt_mmss(sec: float) -> str:
    total = max(0, int(round(sec)))
    return f"{total // 60}:{total % 60:02d}"


def _build_post_caption(story: StoryConfig) -> str:
    if story.post_caption:
        return story.post_caption
    if story.language == "en":
        return f"{story.title} — Watch until the end! #shorts #animation #storytime #fyp"
    return f"{story.title} — Panoorin hanggang dulo! #shorts #kwento #animation #fyp"


def _project_summary(story_path: Path) -> Optional[dict[str, Any]]:
    try:
        st = load_story(story_path)
    except Exception:
        return None
    mp4 = OUTPUT_DIR / f"{st.slug}.mp4"
    thumb = THUMBS_DIR / f"{st.slug}.jpg"
    srt = CAPTIONS_DIR / f"{st.slug}.srt"
    exported = mp4.exists() and mp4.stat().st_size > 1000
    dur = _probe_duration(mp4) if exported else round(sum(sc.duration for sc in st.scenes), 1)
    mtime = mp4.stat().st_mtime if exported else story_path.stat().st_mtime

    style_meta = next((s for s in CREATORY_STYLES_CATALOG if s["id"] == st.visual_style), CREATORY_STYLES_CATALOG[1])
    thumb_url = (
        f"/thumbnails/{thumb.name}?t={int(thumb.stat().st_mtime)}"
        if thumb.exists()
        else style_meta["thumb_main"]
    )
    return {
        "slug": st.slug,
        "title": st.title,
        "rule": st.rule,
        "language": st.language,
        "story_kind": st.story_kind,
        "aspect_format": st.aspect_format,
        "voice": st.voice,
        "visual_style": st.visual_style,
        "style_name": style_meta["name"],
        "shots_count": len(st.scenes),
        "duration_sec": dur,
        "duration_formatted": _fmt_mmss(dur),
        "status": "exported" if exported else "draft",
        "exported": exported,
        "video_url": f"/videos/{mp4.name}?t={int(mp4.stat().st_mtime)}" if exported else None,
        "download_url": f"/api/download/{mp4.name}" if exported else None,
        "srt_url": f"/api/download-srt/{srt.name}" if srt.exists() else None,
        "thumbnail_url": thumb_url,
        "size_mb": round(mp4.stat().st_size / (1024 * 1024), 2) if exported else 0.0,
        "updated_at": datetime.fromtimestamp(mtime).strftime("%Y-%m-%d %H:%M"),
        "updated_ts": mtime,
    }


def _list_all_projects() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for p in STORIES_DIR.glob("*.json"):
        item = _project_summary(p)
        if item:
            rows.append(item)
    rows.sort(key=lambda r: r["updated_ts"], reverse=True)
    return rows


# --- Request Models ---

class CreateStoryboardRequest(BaseModel):
    start_mode: str = "make_story"  # "make_story" | "have_script" | "own_audio"
    title: Optional[str] = None
    topic: str = ""
    what_you_want: str = ""
    script_text: str = ""
    story_kind: str = "daily_life"  # "daily_life" | "mystery" | "scary" | "explainer"
    language: str = "tl"
    duration: float = 120.0
    visual_style: Optional[str] = None
    aspect_format: str = "9:16"
    voice: Optional[str] = None
    voice_speed: float = 1.0
    trim_pauses: bool = True
    custom_voice_audio: Optional[str] = None
    custom_lead_id: Optional[str] = None
    draft_story: Optional[dict[str, Any]] = None
    save_project: bool = True


class GenerateProjectRequest(BaseModel):
    slug: Optional[str] = None
    story_data: Optional[dict[str, Any]] = None
    voice: Optional[str] = None
    voice_speed: Optional[float] = None
    trim_pauses: Optional[bool] = None
    music_db: Optional[float] = None
    visual_style: Optional[str] = None
    custom_voice_audio: Optional[str] = None
    gemini_api_key: Optional[str] = None
    elevenlabs_api_key: Optional[str] = None
    elevenlabs_voice_id: Optional[str] = None


class ApplyEditRequest(BaseModel):
    scope: str = "shot"  # "shot" | "whole"
    shot_index: int = 0
    instruction: str = ""
    story_data: Optional[dict[str, Any]] = None


class VoicePreviewRequest(BaseModel):
    voice: str = "creatory-free-tl-male"
    language: str = "tl"
    text: Optional[str] = None
    gemini_api_key: Optional[str] = None
    elevenlabs_api_key: Optional[str] = None
    elevenlabs_voice_id: Optional[str] = None


class ElevenLabsFetchRequest(BaseModel):
    api_key: str


# --- Core Routes ---

@app.get("/", response_class=HTMLResponse)
def index() -> HTMLResponse:
    return HTMLResponse((WEB_DIR / "index.html").read_text(encoding="utf-8"))


@app.get("/api/bootstrap")
def bootstrap() -> dict[str, Any]:
    settings = load_settings()
    projects = _list_all_projects()
    active_job: Optional[dict[str, Any]] = None
    with _JOBS_LOCK:
        for j in reversed(list(_JOBS.values())):
            if j.get("status") == "running":
                active_job = {
                    "job_id": j["job_id"],
                    "slug": j["slug"],
                    "title": j["title"],
                    "status": j["status"],
                    "percent": j["percent"],
                    "stage": j["stage"],
                    "message": j["message"],
                }
                break
    return {
        "settings": settings,
        "styles": CREATORY_STYLES_CATALOG,
        "caption_looks": list(CREATORY_CAPTION_LOOKS.values()),
        "voices": list_creatory_voices(),
        "characters": load_characters(),
        "projects": projects,
        "active_job": active_job,
        "hw_encoder": detect_best_h264_encoder(),
        "stats": {
            "projects": len(projects),
            "exported": sum(1 for p in projects if p["exported"]),
        },
    }


@app.get("/api/diagnostics")
def get_diagnostics() -> dict[str, Any]:
    settings = load_settings()
    hw = detect_best_h264_encoder()
    cache = get_cache_stats()
    gemini_ready = bool((settings.get("gemini_api_key") or "").strip())
    eleven_ready = bool((settings.get("elevenlabs_api_key") or "").strip())
    return {
        "status": "healthy",
        "hw_encoder": hw,
        "ffmpeg_path": imageio_ffmpeg.get_ffmpeg_exe(),
        "ai_director_ready": gemini_ready,
        "elevenlabs_ready": eleven_ready,
        "renderer_fingerprint": compute_renderer_fingerprint(),
        "cache": cache,
    }


@app.post("/api/cache/clear")
def clear_cache_endpoint() -> dict[str, Any]:
    stats = clear_studio_caches()
    return {"ok": True, "cache": stats}


@app.get("/api/settings")
def get_settings() -> dict[str, Any]:
    return load_settings()


@app.post("/api/settings")
async def update_settings(request: Request) -> dict[str, Any]:
    patch = await request.json()
    if not isinstance(patch, dict):
        raise HTTPException(status_code=400, detail="Invalid settings payload.")
    return save_settings(patch)


@app.post("/api/fonts/upload")
async def upload_custom_font(file: UploadFile = File(...)) -> dict[str, Any]:
    raw = await file.read()
    if not raw or len(raw) < 128:
        raise HTTPException(status_code=400, detail="Font file is empty.")
    orig = Path(file.filename or "custom.ttf")
    ext = orig.suffix.lower()
    if ext not in (".ttf", ".otf", ".woff", ".woff2"):
        raise HTTPException(status_code=400, detail="Upload a .ttf, .otf, .woff, or .woff2 font.")
    safe_stem = re.sub(r"[^a-zA-Z0-9_-]+", "_", orig.stem).strip("_")[:40] or "CustomFont"
    target = FONTS_DIR / f"{safe_stem}{ext}"
    target.write_bytes(raw)
    saved = save_settings({"captions": {"font_name": safe_stem, "font_file": f"/fonts-media/{target.name}"}})
    return {"font_name": safe_stem, "font_file": f"/fonts-media/{target.name}", "settings": saved}


# --- Voices ---

@app.get("/api/voices")
def get_voices() -> list[dict[str, str]]:
    return list_creatory_voices()


@app.post("/api/voices/elevenlabs")
def fetch_elevenlabs_voices(req: ElevenLabsFetchRequest) -> dict[str, Any]:
    key = (req.api_key or load_settings().get("elevenlabs_api_key") or "").strip()
    if not key:
        raise HTTPException(status_code=400, detail="Enter your ElevenLabs API key first.")
    try:
        voices = fetch_elevenlabs_library_voices(key)
        return {"voices": voices}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"ElevenLabs fetch failed: {exc}")


@app.post("/api/voice/preview")
def preview_voice(req: VoicePreviewRequest) -> Response:
    settings = load_settings()
    mp3_bytes = synthesize_voice_preview(
        voice_id=req.voice,
        sample_text=req.text,
        gemini_api_key=req.gemini_api_key or settings.get("gemini_api_key") or None,
        elevenlabs_api_key=req.elevenlabs_api_key or settings.get("elevenlabs_api_key") or None,
        elevenlabs_voice_id=req.elevenlabs_voice_id or settings.get("elevenlabs_voice_id") or None,
        language=req.language or settings.get("default_language", "tl"),
    )
    return Response(content=mp3_bytes, media_type="audio/mpeg")


@app.post("/api/voice/upload")
async def upload_voice_audio(
    file: UploadFile = File(...),
    label: str = Form("voiceover"),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    if not raw_bytes or len(raw_bytes) < 256:
        raise HTTPException(status_code=400, detail="Audio file is empty or too short.")

    safe_label = re.sub(r"[^a-zA-Z0-9_-]+", "_", label).strip("_")[:32] or "voiceover"
    uid = uuid.uuid4().hex[:8]
    orig_ext = Path(file.filename or "rec.webm").suffix.lower()
    if orig_ext not in (".mp3", ".wav", ".m4a", ".ogg", ".webm", ".flac", ".aac"):
        orig_ext = ".webm"
    raw_path = VOICEOVERS_DIR / f"{safe_label}_{uid}_raw{orig_ext}"
    clean_mp3 = VOICEOVERS_DIR / f"{safe_label}_{uid}.mp3"
    raw_path.write_bytes(raw_bytes)

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(raw_path),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "44100",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(clean_mp3),
        ],
        capture_output=True,
        text=True,
    )
    try:
        raw_path.unlink(missing_ok=True)
    except Exception:
        pass
    if proc.returncode != 0 or not clean_mp3.exists():
        raise HTTPException(status_code=400, detail=f"Could not decode audio: {proc.stderr[:180]}")

    dur = _probe_duration(clean_mp3)
    return {
        "audio_path": str(clean_mp3),
        "audio_url": f"/voiceovers/{clean_mp3.name}?t={int(time.time())}",
        "filename": clean_mp3.name,
        "duration_sec": dur,
        "duration_formatted": _fmt_mmss(dur),
    }


# --- Characters ---

@app.get("/api/characters")
def get_characters() -> list[dict[str, Any]]:
    return load_characters()


@app.post("/api/characters")
async def build_character(
    name: str = Form(...),
    style: str = Form("cinematic_blocks"),
    notes: str = Form(""),
    superpower: str = Form("none"),
    cape: bool = Form(False),
    file: UploadFile = File(...),
) -> dict[str, Any]:
    raw = await file.read()
    if not raw or len(raw) < 128:
        raise HTTPException(status_code=400, detail="Drop a PNG, JPG, or WebP picture.")
    eff_style = style if style in VALID_STYLES else "cinematic_blocks"
    rec = create_character_from_image(
        name=name,
        style=eff_style,
        notes=notes,
        image_bytes=raw,
        filename=file.filename or "character.png",
        superpower=superpower,
        cape=cape,
    )
    return {"character": rec, "characters": load_characters()}


@app.delete("/api/characters/{char_id}")
def remove_character(char_id: str) -> dict[str, Any]:
    if not delete_character(char_id):
        raise HTTPException(status_code=404, detail="Character not found.")
    return {"deleted": char_id, "characters": load_characters()}


# --- Projects & Storyboards ---

@app.get("/api/projects")
def list_projects() -> list[dict[str, Any]]:
    return _list_all_projects()


@app.get("/api/projects/{slug}")
def get_project(slug: str) -> dict[str, Any]:
    p = STORIES_DIR / f"{slug}.json"
    if not p.exists():
        raise HTTPException(status_code=404, detail=f"Project '{slug}' not found.")
    st = load_story(p)
    summary = _project_summary(p)
    return {"story": st.model_dump(mode="json"), "summary": summary}


@app.put("/api/projects/{slug}")
async def update_project(slug: str, request: Request) -> dict[str, Any]:
    payload = await request.json()
    st = StoryConfig.model_validate(payload)
    st.slug = slug
    out_p = STORIES_DIR / f"{slug}.json"
    save_story(st, out_p)
    return {"story": st.model_dump(mode="json"), "summary": _project_summary(out_p)}


_DEFERRED_DELETE_LOCK = threading.Lock()
_DEFERRED_DELETE_PATHS: set[Path] = set()
_DEFERRED_DELETE_THREAD_STARTED = False


def _deferred_delete_worker() -> None:
    while True:
        time.sleep(3.0)
        with _DEFERRED_DELETE_LOCK:
            pending = list(_DEFERRED_DELETE_PATHS)
        if not pending:
            continue
        removed: list[Path] = []
        for path in pending:
            try:
                if not path.exists():
                    removed.append(path)
                else:
                    path.unlink(missing_ok=True)
                    removed.append(path)
            except OSError:
                pass
        if removed:
            with _DEFERRED_DELETE_LOCK:
                for path in removed:
                    _DEFERRED_DELETE_PATHS.discard(path)


def _safe_unlink(path: Path) -> bool:
    """Windows-safe file removal: retries briefly for closing video streams, then defers cleanup if still locked."""
    global _DEFERRED_DELETE_THREAD_STARTED
    if not path.exists():
        return True
    for attempt in range(5):
        try:
            path.unlink(missing_ok=True)
            return True
        except OSError:
            time.sleep(0.12 * (attempt + 1))
    with _DEFERRED_DELETE_LOCK:
        _DEFERRED_DELETE_PATHS.add(path)
        if not _DEFERRED_DELETE_THREAD_STARTED:
            _DEFERRED_DELETE_THREAD_STARTED = True
            threading.Thread(target=_deferred_delete_worker, daemon=True, name="deferred-unlink").start()
    return False


@app.delete("/api/projects/{slug}")
def delete_project(slug: str) -> dict[str, Any]:
    p = STORIES_DIR / f"{slug}.json"
    _safe_unlink(p)
    for extra in (OUTPUT_DIR / f"{slug}.mp4", THUMBS_DIR / f"{slug}.jpg", CAPTIONS_DIR / f"{slug}.srt"):
        _safe_unlink(extra)
    return {"deleted": slug, "projects": _list_all_projects()}


@app.post("/api/projects/import")
async def import_project(file: UploadFile = File(...)) -> dict[str, Any]:
    raw = await file.read()
    try:
        data = json.loads(raw.decode("utf-8"))
        st = StoryConfig.model_validate(data)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid Reelzology project JSON: {exc}")
    out_p = STORIES_DIR / f"{st.slug}.json"
    save_story(st, out_p)
    return {"story": st.model_dump(mode="json"), "summary": _project_summary(out_p)}


@app.post("/api/storyboard/create")
def create_storyboard(req: CreateStoryboardRequest) -> dict[str, Any]:
    settings = load_settings()
    eff_style = req.visual_style if req.visual_style in VALID_STYLES else settings.get("default_style", "cinematic_blocks")
    eff_lang = "en" if req.language == "en" else "tl"
    eff_voice = req.voice or settings.get("default_voice") or (
        "creatory-free-en-male" if eff_lang == "en" else "creatory-free-tl-male"
    )
    if req.start_mode == "own_audio" and req.custom_voice_audio:
        eff_voice = "creatory-own-audio"

    # Build source premise/script cleanly WITHOUT mixing appearance notes ("red hair") into spoken sentences!
    visual_notes = ""
    if req.start_mode == "have_script" and req.script_text.strip():
        source_prompt = req.script_text.strip()
    elif req.start_mode == "own_audio":
        source_prompt = req.script_text.strip() or req.topic.strip() or req.title or "A quiet story told in my own voice"
    else:
        source_prompt = req.topic.strip() or req.what_you_want.strip()
        visual_notes = req.what_you_want.strip()
        if len(source_prompt) < 4:
            raise HTTPException(status_code=400, detail="Enter a topic or story idea first.")

    kind_bgm = {
        "daily_life": "quirky",
        "mystery": "mysterious",
        "scary": "eerie",
        "explainer": "mysterious",
    }.get(req.story_kind, "mysterious")

    if req.draft_story and req.start_mode == "make_story":
        story = StoryConfig.model_validate(req.draft_story)
        story.voice = eff_voice
        story.visual_style = eff_style
        story.bgm_mood = kind_bgm  # type: ignore[assignment]
    else:
        story = generate_story_from_rule(
            rule=source_prompt,
            voice=eff_voice,
            language=eff_lang,
            target_duration=req.duration,
            bgm_override=kind_bgm,
            visual_style=eff_style,
            gemini_api_key=settings.get("gemini_api_key") or None,
            enable_web_research=False,
            visual_notes=visual_notes,
            story_kind=req.story_kind,
        )

    if req.title and req.title.strip() and req.title.strip().lower() != "untitled short":
        story.title = req.title.strip()
        slug_base = re.sub(r"[^a-z0-9]+", "_", story.title.lower()).strip("_")[:42]
        if slug_base:
            story.slug = f"{slug_base}_{uuid.uuid4().hex[:4]}"

    story.story_kind = req.story_kind if req.story_kind in ("daily_life", "mystery", "scary", "explainer") else "daily_life"
    story.aspect_format = req.aspect_format if req.aspect_format in FORMAT_DIMS else "9:16"
    w, h = FORMAT_DIMS[story.aspect_format]
    story.width = w
    story.height = h
    story.voice_speed = req.voice_speed
    story.trim_pauses = req.trim_pauses
    story.post_caption = _build_post_caption(story)
    story.caption_settings = settings.get("captions")
    story.watermark_settings = settings.get("watermark")
    if req.custom_voice_audio:
        story.custom_voice_audio = req.custom_voice_audio

    # Apply user's custom built Lead Character from Workspace -> Characters if chosen
    if req.custom_lead_id:
        match = next((c for c in load_characters() if c.get("id") == req.custom_lead_id), None)
        if match and match.get("config"):
            story.custom_lead_id = req.custom_lead_id
            lead_cfg = CharacterConfig.model_validate(match["config"])
            replaced = False
            for i, c in enumerate(story.cast):
                if c.id == "lead":
                    story.cast[i] = lead_cfg
                    replaced = True
                    break
            if not replaced:
                story.cast.insert(0, lead_cfg)

    # If user chose "I have a script", preserve their exact pasted lines cleanly across scenes!
    if req.start_mode == "have_script" and req.script_text.strip():
        raw_lines = [ln.strip() for ln in re.split(r"(?<=[.!?])\s+|\n+", req.script_text.strip()) if len(ln.strip()) > 3]
        if raw_lines:
            # Group lines into scene chunks matching scene count
            n_sc = len(story.scenes)
            chunk_sz = max(1, (len(raw_lines) + n_sc - 1) // n_sc)
            grouped = [" ".join(raw_lines[i : i + chunk_sz]) for i in range(0, len(raw_lines), chunk_sz)]
            story.scenes = story.scenes[: max(3, min(len(story.scenes), len(grouped)))]
            for idx, sc in enumerate(story.scenes):
                if idx < len(grouped):
                    sc.narration = grouped[idx]

    out_p = STORIES_DIR / f"{story.slug}.json"
    if req.save_project:
        save_story(story, out_p)

    return {
        "story": story.model_dump(mode="json"),
        "summary": _project_summary(out_p) if out_p.exists() else None,
    }


@app.post("/api/projects/{slug}/apply_edit")
def apply_editor_instruction(slug: str, req: ApplyEditRequest) -> dict[str, Any]:
    """Creatory Editor quick-fix prompt ('Describe a change for Shot N / Whole video -> Apply')."""
    p = STORIES_DIR / f"{slug}.json"
    if req.story_data:
        story = StoryConfig.model_validate(req.story_data)
    elif p.exists():
        story = load_story(p)
    else:
        raise HTTPException(status_code=404, detail="Project not found.")

    instr = (req.instruction or "").strip()
    low = instr.lower()
    targets = story.scenes if req.scope == "whole" else [story.scenes[max(0, min(len(story.scenes) - 1, req.shot_index))]]
    changes: list[str] = []

    # Style switches
    style_hints = [
        ("retro horror", "retro_horror_3d"),
        ("retro", "retro_horror_3d"),
        ("ps1", "retro_horror_3d"),
        ("stickman v3", "stickman_v3"),
        ("stick v3", "stickman_v3"),
        ("stickman v2", "stickman_v2"),
        ("stick v2", "stickman_v2"),
        ("craft", "cinematic_craft"),
        ("voxel", "cinematic_craft"),
        ("minecraft", "cinematic_craft"),
        ("amber", "amber_noir_2d"),
        ("noir", "amber_noir_2d"),
        ("blocks", "cinematic_blocks"),
    ]
    for kw, st_id in style_hints:
        if kw in low:
            story.visual_style = st_id  # type: ignore[assignment]
            changes.append(f"style → {st_id}")
            break

    # Mood hints
    mood_map = [
        ("storm", "storm"), ("rain", "storm"), ("ulan", "storm"),
        ("red alert", "red_alert"), ("alarm", "red_alert"),
        ("eerie", "eerie"), ("scary", "eerie"), ("creepy", "eerie"), ("nakakatakot", "eerie"),
        ("night", "night"), ("dark", "night"), ("gabi", "night"),
        ("sunset", "sunset"), ("golden", "sunset"), ("hapon", "sunset"),
        ("warm", "warm_indoor"),
        ("day", "day"), ("bright", "day"), ("morning", "day"), ("umaga", "day"),
    ]
    for kw, md in mood_map:
        if kw in low:
            for sc in targets:
                sc.mood = md  # type: ignore[assignment]
            changes.append(f"mood → {md}")
            break

    # Location hints
    loc_map = [
        ("classroom", "school_classroom"), ("school", "school_classroom"),
        ("alley", "dark_alley"), ("eskinita", "dark_alley"),
        ("rooftop", "rooftop"), ("roof", "rooftop"),
        ("market", "night_market"), ("palengke", "night_market"),
        ("harbor", "harbor_pier"), ("pier", "harbor_pier"), ("beach", "harbor_pier"),
        ("forest", "forest_shrine"), ("shrine", "forest_shrine"), ("gubat", "forest_shrine"),
        ("bridge", "park_bridge"), ("park", "park_bridge"),
        ("mansion", "luxury_mansion"), ("bunker", "underground_vault"), ("vault", "underground_vault"),
        ("station", "abandoned_station"), ("plaza", "town_plaza"),
        ("house", "house_interior"), ("room", "house_interior"), ("bahay", "house_interior"),
        ("street", "main_street"), ("kalye", "main_street"),
    ]
    for kw, loc in loc_map:
        if kw in low:
            for sc in targets:
                sc.location = loc  # type: ignore[assignment]
            changes.append(f"location → {loc}")
            break

    # Camera shot hints
    cam_map = [
        ("close", "closeup_reaction"), ("zoom in", "push_in"), ("push", "push_in"),
        ("wide", "wide_establishing"), ("orbit", "orbit"), ("drone", "drone_dive"),
        ("over shoulder", "over_shoulder"), ("pull", "pull_out"),
    ]
    for kw, shot in cam_map:
        if kw in low:
            for sc in targets:
                sc.camera.shot = shot  # type: ignore[assignment]
            changes.append(f"camera → {shot}")
            break

    # Expression hints
    expr_map = [
        ("shock", "shocked"), ("scare", "scared"), ("panic", "panic"),
        ("angry", "angry"), ("galit", "angry"), ("happy", "happy"),
        ("smile", "happy"), ("laugh", "laugh"), ("curious", "curious"),
    ]
    for kw, ex in expr_map:
        if kw in low:
            for sc in targets:
                for ch in sc.characters:
                    ch.expression = ex  # type: ignore[assignment]
            changes.append(f"expression → {ex}")
            break

    # Superpower & Hero Cape hints
    power_map = [
        ("lightning", "lightning"), ("kidlat", "lightning"), ("thunder", "lightning"), ("electric", "lightning"),
        ("fire", "fire"), ("apoy", "fire"), ("flame", "fire"),
        ("telekinesis", "telekinesis"), ("psychic", "telekinesis"), ("levitate", "telekinesis"),
        ("beam", "energy_beam"), ("laser", "energy_beam"), ("kamehameha", "energy_beam"), ("blast", "energy_beam"),
        ("fly", "flight"), ("flight", "flight"), ("lumipad", "flight"),
        ("ice", "ice"), ("frost", "ice"), ("yelo", "ice"),
        ("shadow", "shadow_aura"), ("void", "shadow_aura"), ("dark aura", "shadow_aura"),
        ("golden", "golden_aura"), ("saiyan", "golden_aura"), ("gold aura", "golden_aura"), ("superpower", "golden_aura"),
        ("time freeze", "time_freeze"), ("freeze time", "time_freeze"), ("chrono", "time_freeze"),
        ("shield", "shield_dome"), ("barrier", "shield_dome"), ("force field", "shield_dome"),
        ("no power", "none"), ("remove power", "none"),
    ]
    for kw, pw in power_map:
        if kw in low:
            if story.cast:
                lead = next((c for c in story.cast if c.id == "lead"), story.cast[0])
                lead.superpower = pw  # type: ignore[assignment]
                if pw != "none":
                    lead.cape = True
            for sc in targets:
                if sc.characters:
                    sc.characters[0].power_active = pw != "none"
                    sc.characters[0].power_override = None if pw == "none" else pw  # type: ignore[assignment]
            changes.append(f"superpower → {pw}")
            break

    # Epic Action hints
    act_map = [
        ("shoot beam", "cast_beam"), ("fire beam", "cast_beam"), ("laser", "cast_beam"), ("kamehameha", "cast_beam"),
        ("charge", "power_charge"), ("power up", "power_charge"),
        ("levitate", "levitate_cast"), ("float", "levitate_cast"),
        ("fly", "hero_fly"), ("flying", "hero_fly"),
        ("slam", "ground_slam"), ("smash", "ground_slam"), ("punch ground", "ground_slam"),
        ("sword", "sword_slash"), ("slash", "sword_slash"), ("katana", "sword_slash"),
        ("teleport", "teleport_blink"), ("warp", "teleport_blink"),
        ("shield", "summon_shield"), ("barrier", "summon_shield"),
    ]
    for kw, ac in act_map:
        if kw in low:
            for sc in targets:
                if sc.characters:
                    sc.characters[0].action = ac  # type: ignore[assignment]
                    sc.characters[0].power_active = True
            changes.append(f"action → {ac}")
            break

    if "cape" in low and story.cast:
        lead = next((c for c in story.cast if c.id == "lead"), story.cast[0])
        lead.cape = "no cape" not in low and "remove cape" not in low
        changes.append(f"cape → {'on' if lead.cape else 'off'}")

    # Direct narration rewrite if quoted
    qm = re.search(r'"([^"]{6,})"', instr)
    if qm and req.scope == "shot":
        targets[0].narration = qm.group(1).strip()
        changes.append("narration updated")

    save_story(story, p)
    return {
        "story": story.model_dump(mode="json"),
        "summary": _project_summary(p),
        "applied": ", ".join(changes) if changes else "Saved changes to project.",
    }


# --- Pipeline Execution & Exports ---

@app.post("/api/generate")
def start_generation(req: GenerateProjectRequest) -> dict[str, Any]:
    with _JOBS_LOCK:
        for existing in _JOBS.values():
            if existing["status"] == "running":
                raise HTTPException(
                    status_code=409,
                    detail="Another Short is currently exporting. Wait for it to finish.",
                )

    settings = load_settings()
    if req.story_data:
        story = StoryConfig.model_validate(req.story_data)
    elif req.slug:
        p = STORIES_DIR / f"{req.slug}.json"
        if not p.exists():
            raise HTTPException(status_code=404, detail=f"Project '{req.slug}' not found.")
        story = load_story(p)
    else:
        raise HTTPException(status_code=400, detail="Provide a project slug or storyboard data.")

    if req.voice:
        story.voice = req.voice
    if req.voice_speed is not None:
        story.voice_speed = req.voice_speed
    if req.trim_pauses is not None:
        story.trim_pauses = req.trim_pauses
    if req.music_db is not None:
        story.music_db = req.music_db
    if req.visual_style in VALID_STYLES:
        story.visual_style = req.visual_style  # type: ignore[assignment]
    if req.custom_voice_audio:
        story.custom_voice_audio = req.custom_voice_audio

    # Apply resolution setting (1080p vs 4K) while preserving chosen aspect format
    base_w, base_h = FORMAT_DIMS.get(story.aspect_format, (1080, 1920))
    if settings.get("resolution") == "4k":
        story.width = base_w * 2
        story.height = base_h * 2
    else:
        story.width = base_w
        story.height = base_h

    story.caption_settings = settings.get("captions")
    story.watermark_settings = settings.get("watermark")
    save_story(story, STORIES_DIR / f"{story.slug}.json")

    job_id = uuid.uuid4().hex[:10]
    started_at = time.time()
    job_record: dict[str, Any] = {
        "job_id": job_id,
        "title": story.title,
        "slug": story.slug,
        "status": "running",
        "percent": 2.0,
        "stage": "1/8 Script written",
        "message": f"Starting '{story.title}' ({len(story.scenes)} shots)...",
        "logs": [f"[{datetime.now().strftime('%H:%M:%S')}] Starting Reelzology pipeline for {story.title}"],
        "started_at": started_at,
        "elapsed_sec": 0.0,
        "result": None,
        "error": None,
    }
    with _JOBS_LOCK:
        _JOBS[job_id] = job_record

    def _worker() -> None:
        def _on_prog(pct: float, stage: str, msg: str) -> None:
            with _JOBS_LOCK:
                job_record["percent"] = pct
                job_record["stage"] = stage
                job_record["message"] = msg
                job_record["elapsed_sec"] = round(time.time() - started_at, 1)
                if not job_record["logs"] or job_record["logs"][-1].split("] ", 1)[-1] != msg:
                    stamp = datetime.now().strftime("%H:%M:%S")
                    job_record["logs"].append(f"[{stamp}] {msg}")
                    if len(job_record["logs"]) > 80:
                        job_record["logs"] = job_record["logs"][-80:]

        try:
            out_mp4 = OUTPUT_DIR / f"{story.slug}.mp4"
            res = generate_story_video(
                story=story,
                output_mp4=out_mp4,
                voice_override=story.voice,
                target_duration_override=story.target_duration,
                gemini_api_key=req.gemini_api_key or settings.get("gemini_api_key") or None,
                elevenlabs_api_key=req.elevenlabs_api_key or settings.get("elevenlabs_api_key") or None,
                elevenlabs_voice_id=req.elevenlabs_voice_id or settings.get("elevenlabs_voice_id") or None,
                caption_settings=settings.get("captions"),
                watermark_settings=settings.get("watermark"),
                on_progress=_on_prog,
            )
            res["video_url"] = f"/videos/{out_mp4.name}?t={int(time.time())}"
            res["download_url"] = f"/api/download/{out_mp4.name}"
            res["title"] = story.title
            res["slug"] = story.slug
            with _JOBS_LOCK:
                job_record["status"] = "completed"
                job_record["percent"] = 100.0
                job_record["stage"] = "Completed"
                job_record["result"] = res
                job_record["elapsed_sec"] = round(time.time() - started_at, 1)
        except Exception as exc:
            with _JOBS_LOCK:
                job_record["status"] = "failed"
                job_record["error"] = str(exc)
                job_record["stage"] = "Failed"
                job_record["message"] = f"Error: {exc}"
                job_record["elapsed_sec"] = round(time.time() - started_at, 1)

    threading.Thread(target=_worker, daemon=True).start()
    return {"job_id": job_id, "slug": story.slug, "title": story.title}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> dict[str, Any]:
    with _JOBS_LOCK:
        job = _JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        if job["status"] == "running":
            job["elapsed_sec"] = round(time.time() - job["started_at"], 1)
        return dict(job)


@app.get("/api/download/{filename}")
def download_video(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = OUTPUT_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Video file not found.")
    return FileResponse(path=str(target), media_type="video/mp4", filename=safe_name)


@app.get("/api/download-srt/{filename}")
def download_srt(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = CAPTIONS_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Captions file not found.")
    return FileResponse(path=str(target), media_type="text/plain", filename=safe_name)


def main() -> None:
    parser = argparse.ArgumentParser(description="Start Reelzology Local Server.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port (default: 8000)")
    args = parser.parse_args()
    print(f"\n  Reelzology running at http://{args.host}:{args.port}\n")
    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
