"""Hardware acceleration detection, renderer fingerprinting, and LRU disk caching for Reelzology."""

from __future__ import annotations

import hashlib
import os
import shutil
import subprocess
from functools import lru_cache
from pathlib import Path
from typing import Any

import imageio_ffmpeg

ROOT_DIR = Path(__file__).resolve().parent.parent
RENDERER_DIR = ROOT_DIR / "src" / "renderer"
CACHE_ROOT = ROOT_DIR / "output" / "_cache"
SCENE_CACHE_DIR = CACHE_ROOT / "scenes"
TTS_CACHE_DIR = CACHE_ROOT / "tts"


@lru_cache(maxsize=1)
def compute_renderer_fingerprint() -> str:
    """Hash all 3D WebGL renderer assets so cached scenes invalidate automatically on code updates."""
    h = hashlib.sha256()
    files = (
        RENDERER_DIR / "block_character.js",
        RENDERER_DIR / "block_town.js",
        RENDERER_DIR / "camera_rig.js",
        RENDERER_DIR / "scene.html",
    )
    for fp in files:
        if fp.exists():
            h.update(fp.name.encode("utf-8"))
            h.update(fp.read_bytes())
    return h.hexdigest()[:16]


def _probe_single_h264_encoder(ffmpeg_exe: str, encoder: str) -> bool:
    """Verify an FFmpeg H.264 encoder works end-to-end on this machine's GPU/driver."""
    pix_fmt = "nv12" if encoder in ("h264_qsv", "h264_nvenc", "h264_amf") else "yuv420p"
    cmd = [
        ffmpeg_exe,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=black:s=256x256:r=30:d=0.15",
        "-c:v",
        encoder,
        "-pix_fmt",
        pix_fmt,
        "-f",
        "null",
        "-",
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, timeout=8)
        return res.returncode == 0
    except Exception:
        return False


@lru_cache(maxsize=1)
def detect_best_h264_encoder() -> dict[str, Any]:
    """Detect the fastest working hardware H.264 encoder, falling back safely to libx264."""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    for enc, label in (
        ("h264_nvenc", "NVIDIA NVENC GPU"),
        ("h264_qsv", "Intel Quick Sync GPU"),
        ("h264_amf", "AMD AMF GPU"),
    ):
        if _probe_single_h264_encoder(ffmpeg_exe, enc):
            return {"encoder": enc, "hardware": True, "label": label}
    return {"encoder": "libx264", "hardware": False, "label": "CPU libx264"}


def build_h264_encode_args(purpose: str = "final", force_cpu: bool = False) -> tuple[list[str], str]:
    """Return optimal FFmpeg `-c:v ... -pix_fmt ...` arguments for scene clips or final export."""
    info = {"encoder": "libx264", "hardware": False} if force_cpu else detect_best_h264_encoder()
    enc = info["encoder"]
    if enc == "h264_nvenc":
        preset = "p2" if purpose == "scene" else "p4"
        cq = "19" if purpose == "scene" else "20"
        return [
            "-c:v", "h264_nvenc", "-preset", preset, "-rc", "vbr", "-cq", cq, "-pix_fmt", "yuv420p"
        ], enc
    if enc == "h264_qsv":
        preset = "veryfast" if purpose == "scene" else "faster"
        gq = "19" if purpose == "scene" else "20"
        return [
            "-c:v", "h264_qsv", "-preset", preset, "-global_quality", gq, "-pix_fmt", "nv12"
        ], enc
    if enc == "h264_amf":
        qual = "speed" if purpose == "scene" else "balanced"
        return [
            "-c:v", "h264_amf", "-quality", qual, "-pix_fmt", "yuv420p"
        ], enc
    preset = "ultrafast" if purpose == "scene" else "veryfast"
    crf = "18" if purpose == "scene" else "19"
    return [
        "-c:v", "libx264", "-preset", preset, "-crf", crf, "-threads", "0", "-pix_fmt", "yuv420p"
    ], "libx264"


def prune_cache_dir(cache_dir: Path, max_files: int = 80, extensions: tuple[str, ...] = (".mp4", ".wav", ".mp3", ".json")) -> None:
    """Keep cache directory bounded using mtime LRU eviction."""
    if not cache_dir.exists():
        return
    entries = [p for p in cache_dir.iterdir() if p.is_file() and p.suffix.lower() in extensions]
    if len(entries) <= max_files:
        return
    entries.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    for stale in entries[max_files:]:
        try:
            stale.unlink(missing_ok=True)
        except OSError:
            pass


def get_cache_stats() -> dict[str, Any]:
    """Return current scene & TTS cache file counts and total disk size."""
    scene_files = [p for p in SCENE_CACHE_DIR.glob("*.mp4")] if SCENE_CACHE_DIR.exists() else []
    tts_audio = (
        [p for p in TTS_CACHE_DIR.iterdir() if p.is_file() and p.suffix.lower() in (".wav", ".mp3")]
        if TTS_CACHE_DIR.exists()
        else []
    )
    total_bytes = sum(p.stat().st_size for p in scene_files)
    if TTS_CACHE_DIR.exists():
        total_bytes += sum(p.stat().st_size for p in TTS_CACHE_DIR.iterdir() if p.is_file())
    return {
        "cached_scenes": len(scene_files),
        "cached_tts_segments": len(tts_audio),
        "total_mb": round(total_bytes / (1024 * 1024), 2),
        "renderer_fingerprint": compute_renderer_fingerprint(),
    }


def clear_studio_caches() -> dict[str, Any]:
    """Remove all cached intermediate scene clips and TTS audio files safely."""
    for d in (SCENE_CACHE_DIR, TTS_CACHE_DIR):
        if d.exists():
            shutil.rmtree(d, ignore_errors=True)
        d.mkdir(parents=True, exist_ok=True)
    return get_cache_stats()
