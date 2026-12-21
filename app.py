#!/usr/bin/env python3
"""Web UI Dashboard Server for the Tagalog 3D Block-Town Story Video Generator.

Run:
    python app.py
Then open http://localhost:8000 in your browser.
"""

from __future__ import annotations

import argparse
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

from src.audio import list_filipino_voices, synthesize_voice_preview
from src.intelligence import (
    fetch_live_trends,
    get_brain_stats,
    get_video_review,
    learn_from_story,
    learn_from_user_edits,
    research_topic_online,
    teach_brain,
)
from src.pipeline import generate_story_video
from src.story_generator import generate_story_from_rule
from src.story_schema import StoryConfig, load_story, save_story
from src.video_reviewer import review_rendered_video

ROOT_DIR = Path(__file__).resolve().parent
STORIES_DIR = ROOT_DIR / "stories"
OUTPUT_DIR = ROOT_DIR / "output"
VOICEOVERS_DIR = OUTPUT_DIR / "voiceovers"
WEB_DIR = ROOT_DIR / "src" / "web"

STORIES_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)
VOICEOVERS_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Creatory Studio — Sa Bayang Ito 3D")
app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")
app.mount("/videos", StaticFiles(directory=str(OUTPUT_DIR)), name="videos")
app.mount("/voiceovers", StaticFiles(directory=str(VOICEOVERS_DIR)), name="voiceovers")
app.mount("/renderer", StaticFiles(directory=str(ROOT_DIR / "src" / "renderer")), name="renderer")


@app.exception_handler(Exception)
async def _unhandled_json_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(status_code=500, content={"detail": f"Server error: {exc}"})

# --- Video Duration Probe Cache ---
_DURATION_CACHE: dict[tuple[str, float, int], float] = {}


def _probe_video_duration(mp4_path: Path) -> float:
    stat = mp4_path.stat()
    key = (mp4_path.name, stat.st_mtime, stat.st_size)
    if key in _DURATION_CACHE:
        return _DURATION_CACHE[key]

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.run(
        [ffmpeg_exe, "-hide_banner", "-i", str(mp4_path)],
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
    total = int(round(sec))
    return f"{total // 60}:{total % 60:02d}"


# --- Background Generation Job Manager ---
_JOBS: dict[str, dict[str, Any]] = {}
_JOBS_LOCK = threading.Lock()


class PreviewStoryboardRequest(BaseModel):
    rule: str
    voice: str = "pinoy-kwentista-male"
    language: str = "tl"
    duration: float = 180.0
    bgm_mood: Optional[str] = None
    house_style: Optional[str] = None
    visual_style: str = "cinematic_blocks"
    gemini_api_key: Optional[str] = None
    enable_web_research: bool = True
    save_to_stories: bool = False


class GenerateVideoRequest(BaseModel):
    mode: str = "rule"  # "rule" | "preset" | "custom_json"
    rule: Optional[str] = None
    story_slug: Optional[str] = None
    story_data: Optional[dict[str, Any]] = None
    original_story_data: Optional[dict[str, Any]] = None
    voice: str = "pinoy-kwentista-male"
    language: str = "tl"
    custom_voice_audio: Optional[str] = None
    duration: float = 180.0
    bgm_mood: Optional[str] = None
    house_style: Optional[str] = None
    visual_style: Optional[str] = None
    gemini_api_key: Optional[str] = None
    elevenlabs_api_key: Optional[str] = None
    elevenlabs_voice_id: Optional[str] = None
    enable_web_research: bool = True
    save_to_stories: bool = True


class ResearchTopicRequest(BaseModel):
    topic: str
    language: str = "tl"
    force_refresh: bool = False


class TeachBrainRequest(BaseModel):
    keyword: str
    species: Optional[str] = None
    outfit: Optional[str] = None
    shirt_color: Optional[str] = None
    hair_style: Optional[str] = None
    accessory: Optional[str] = None
    biome: Optional[str] = None
    location: Optional[str] = None
    mood: Optional[str] = None
    note: Optional[str] = None


class BrainFeedbackRequest(BaseModel):
    original_story: Optional[dict[str, Any]] = None
    edited_story: dict[str, Any]


class VoicePreviewRequest(BaseModel):
    voice: str = "pinoy-kwentista-male"
    text: Optional[str] = None
    gemini_api_key: Optional[str] = None
    elevenlabs_api_key: Optional[str] = None
    elevenlabs_voice_id: Optional[str] = None


@app.get("/", response_class=HTMLResponse)
def index() -> HTMLResponse:
    html_path = WEB_DIR / "index.html"
    return HTMLResponse(html_path.read_text(encoding="utf-8"))


@app.get("/api/voices")
def get_voices() -> list[dict[str, str]]:
    return list_filipino_voices()


@app.post("/api/voice/preview")
def preview_voice(req: VoicePreviewRequest) -> Response:
    mp3_bytes = synthesize_voice_preview(
        voice_id=req.voice,
        sample_text=req.text,
        gemini_api_key=req.gemini_api_key,
        elevenlabs_api_key=req.elevenlabs_api_key,
        elevenlabs_voice_id=req.elevenlabs_voice_id,
    )
    return Response(content=mp3_bytes, media_type="audio/mpeg")


@app.post("/api/voice/upload")
async def upload_human_voice(
    file: UploadFile = File(...),
    label: str = Form("human_vo"),
) -> dict[str, Any]:
    """Save a real human microphone recording or uploaded audio file and normalize to clean MP3 for playback & rendering."""
    raw_bytes = await file.read()
    if not raw_bytes or len(raw_bytes) < 256:
        raise HTTPException(status_code=400, detail="Audio file is empty or too short.")

    safe_label = re.sub(r"[^a-zA-Z0-9_-]+", "_", label).strip("_")[:32] or "human_vo"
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

    dur = _probe_video_duration(clean_mp3)
    return {
        "audio_path": str(clean_mp3),
        "audio_url": f"/voiceovers/{clean_mp3.name}?t={int(time.time())}",
        "filename": clean_mp3.name,
        "duration_sec": dur,
        "duration_formatted": _fmt_mmss(dur),
    }


@app.get("/api/stories")
def list_stories() -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for p in sorted(STORIES_DIR.glob("*.json")):
        try:
            st = load_story(p)
            items.append(
                {
                    "filename": p.name,
                    "slug": st.slug,
                    "title": st.title,
                    "rule": st.rule,
                    "voice": st.voice,
                    "bgm_mood": st.bgm_mood,
                    "visual_style": st.visual_style,
                    "target_duration": st.target_duration,
                    "scenes_count": len(st.scenes),
                }
            )
        except Exception:
            continue
    return items


@app.get("/api/stories/{slug}")
def get_story(slug: str) -> dict[str, Any]:
    direct = STORIES_DIR / f"{slug}.json"
    if direct.exists():
        return load_story(direct).model_dump(mode="json")
    for p in STORIES_DIR.glob("*.json"):
        st = load_story(p)
        if st.slug == slug:
            return st.model_dump(mode="json")
    raise HTTPException(status_code=404, detail=f"Story '{slug}' not found.")


@app.get("/api/trends")
def get_live_trends(geo: str = "PH", refresh: bool = False, limit: int = 10) -> dict[str, Any]:
    """Fetch today's live online trends (Google Trends + Live News) for timely viral stories."""
    items = fetch_live_trends(geo=geo, force_refresh=refresh, limit=max(3, min(15, limit)))
    return {"geo": geo.upper(), "trends": items, "brain": get_brain_stats()}


@app.post("/api/research")
def research_topic(req: ResearchTopicRequest) -> dict[str, Any]:
    """Research any story topic live online and return factual + visual appearance/background grounding."""
    if not req.topic or len(req.topic.strip()) < 3:
        raise HTTPException(status_code=400, detail="Enter a story topic or premise to research online.")
    dossier = research_topic_online(
        raw_prompt=req.topic.strip(),
        language=req.language,
        force_refresh=req.force_refresh,
    )
    return {"dossier": dossier, "brain": get_brain_stats()}


@app.get("/api/brain/stats")
def brain_stats() -> dict[str, Any]:
    return get_brain_stats()


@app.post("/api/brain/teach")
def brain_teach(req: TeachBrainRequest) -> dict[str, Any]:
    if not req.keyword or len(req.keyword.strip()) < 2:
        raise HTTPException(status_code=400, detail="Enter a topic/keyword to teach the AI Brain.")
    res = teach_brain(
        keyword=req.keyword,
        species=req.species,
        outfit=req.outfit,
        shirt_color=req.shirt_color,
        hair_style=req.hair_style,
        accessory=req.accessory,
        biome=req.biome,
        location=req.location,
        mood=req.mood,
        note=req.note,
    )
    return {"learned": res, "brain": get_brain_stats()}


@app.post("/api/brain/feedback")
def brain_feedback(req: BrainFeedbackRequest) -> dict[str, Any]:
    """Learn automatically from user edits to character appearance, world biome, or scene locations."""
    res = learn_from_user_edits(req.original_story, req.edited_story)
    return {"learned": res, "brain": get_brain_stats()}


@app.post("/api/storyboard/preview")
def preview_storyboard(req: PreviewStoryboardRequest) -> dict[str, Any]:
    if not req.rule or len(req.rule.strip()) < 4:
        raise HTTPException(status_code=400, detail="Maglagay ng malinaw na patakaran ng bayan (rule).")

    story = generate_story_from_rule(
        rule=req.rule,
        voice=req.voice,
        language=req.language,
        target_duration=req.duration,
        bgm_override=req.bgm_mood if req.bgm_mood != "auto" else None,
        house_style_override=req.house_style if req.house_style != "auto" else None,
        visual_style=req.visual_style or "cinematic_blocks",
        gemini_api_key=req.gemini_api_key,
        enable_web_research=req.enable_web_research,
    )
    if req.save_to_stories:
        save_story(story, STORIES_DIR / f"{story.slug}.json")
    return story.model_dump(mode="json")


@app.post("/api/generate")
def start_generation(req: GenerateVideoRequest) -> dict[str, Any]:
    # Ensure only one heavy WebGL+FFmpeg render runs at a time
    with _JOBS_LOCK:
        for existing in _JOBS.values():
            if existing["status"] == "running":
                raise HTTPException(
                    status_code=409,
                    detail="May kasalukuyang video pang nire-render. Hintayin itong matapos.",
                )

    if req.mode == "custom_json" and req.story_data:
        story = StoryConfig.model_validate(req.story_data)
        story.voice = req.voice or story.voice
        story.target_duration = req.duration
        if req.visual_style in ("cinematic_blocks", "stickman_v3", "cinematic_craft", "amber_noir_2d"):
            story.visual_style = req.visual_style  # type: ignore[assignment]
        if req.custom_voice_audio:
            story.custom_voice_audio = req.custom_voice_audio
        # Self-learn automatically from every user edit before rendering!
        try:
            learn_from_user_edits(req.original_story_data, story.model_dump(mode="json"))
        except Exception:
            pass
        if req.save_to_stories:
            save_story(story, STORIES_DIR / f"{story.slug}.json")
    elif req.mode == "preset" and req.story_slug:
        data = get_story(req.story_slug)
        story = StoryConfig.model_validate(data)
        story.voice = req.voice or story.voice
        story.target_duration = req.duration
        if req.visual_style in ("cinematic_blocks", "stickman_v3", "cinematic_craft", "amber_noir_2d"):
            story.visual_style = req.visual_style  # type: ignore[assignment]
        if req.custom_voice_audio:
            story.custom_voice_audio = req.custom_voice_audio
    elif req.rule and len(req.rule.strip()) >= 4:
        story = generate_story_from_rule(
            rule=req.rule,
            voice=req.voice,
            language=req.language,
            target_duration=req.duration,
            bgm_override=req.bgm_mood if req.bgm_mood != "auto" else None,
            house_style_override=req.house_style if req.house_style != "auto" else None,
            visual_style=req.visual_style or "cinematic_blocks",
            gemini_api_key=req.gemini_api_key,
            enable_web_research=req.enable_web_research,
        )
        if req.custom_voice_audio:
            story.custom_voice_audio = req.custom_voice_audio
        if req.save_to_stories:
            save_story(story, STORIES_DIR / f"{story.slug}.json")
    else:
        raise HTTPException(status_code=400, detail="Pumili ng story o maglagay ng Tagalog rule.")

    job_id = uuid.uuid4().hex[:10]
    started_at = time.time()
    job_record: dict[str, Any] = {
        "job_id": job_id,
        "title": story.title,
        "slug": story.slug,
        "status": "running",
        "percent": 1.0,
        "stage": "1/4 Storyboard",
        "message": f"Queued '{story.title}' ({len(story.scenes)} scenes)...",
        "logs": [f"[{datetime.now().strftime('%H:%M:%S')}] Started job for {story.title}"],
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
                gemini_api_key=req.gemini_api_key,
                elevenlabs_api_key=req.elevenlabs_api_key,
                elevenlabs_voice_id=req.elevenlabs_voice_id,
                on_progress=_on_prog,
            )
            res["video_url"] = f"/videos/{out_mp4.name}?t={int(time.time())}"
            res["download_url"] = f"/api/download/{out_mp4.name}"
            res["title"] = story.title
            res["rule"] = story.rule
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


@app.get("/api/jobs")
def list_jobs() -> list[dict[str, Any]]:
    with _JOBS_LOCK:
        for j in _JOBS.values():
            if j["status"] == "running":
                j["elapsed_sec"] = round(time.time() - j["started_at"], 1)
        return sorted(_JOBS.values(), key=lambda x: x["started_at"], reverse=True)[:10]


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> dict[str, Any]:
    with _JOBS_LOCK:
        job = _JOBS.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        if job["status"] == "running":
            job["elapsed_sec"] = round(time.time() - job["started_at"], 1)
        return dict(job)


@app.get("/api/videos")
def list_videos() -> list[dict[str, Any]]:
    vids: list[dict[str, Any]] = []
    for p in sorted(OUTPUT_DIR.glob("*.mp4"), key=lambda f: f.stat().st_mtime, reverse=True):
        stat = p.stat()
        dur = _probe_video_duration(p)
        rev = get_video_review(p.name)
        vids.append(
            {
                "filename": p.name,
                "slug": p.stem,
                "video_url": f"/videos/{p.name}?t={int(stat.st_mtime)}",
                "download_url": f"/api/download/{p.name}",
                "size_mb": round(stat.st_size / (1024 * 1024), 2),
                "duration_sec": dur,
                "duration_formatted": _fmt_mmss(dur),
                "created_at": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M"),
                "review_score": rev["score"] if rev else None,
                "review_grade": rev["grade"] if rev else None,
            }
        )
    return vids


@app.get("/api/videos/{filename}/review")
def get_or_run_video_review(filename: str, refresh: bool = False) -> dict[str, Any]:
    """Return cached or freshly computed automatic quality review for any rendered MP4 and feed lessons to Brain."""
    safe_name = Path(filename).name
    target = OUTPUT_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Video file not found.")
    if not refresh:
        cached = get_video_review(safe_name)
        if cached:
            return {"review": cached, "brain": get_brain_stats()}
    report = review_rendered_video(target, stories_dir=STORIES_DIR, record_to_brain=True)
    return {"review": report, "brain": get_brain_stats()}


@app.get("/api/download/{filename}")
def download_video(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = OUTPUT_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Video file not found.")
    return FileResponse(
        path=str(target),
        media_type="video/mp4",
        filename=safe_name,
    )


@app.delete("/api/videos/{filename}")
def delete_video(filename: str) -> dict[str, Any]:
    safe_name = Path(filename).name
    target = OUTPUT_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Video file not found.")
    target.unlink()
    return {"deleted": safe_name}


def main() -> None:
    parser = argparse.ArgumentParser(description="Start the Tagalog Story Video Studio Web Dashboard.")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port (default: 8000)")
    args = parser.parse_args()
    print(f"\n  Sa Bayang Ito — Web Studio running at http://{args.host}:{args.port}\n")
    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
