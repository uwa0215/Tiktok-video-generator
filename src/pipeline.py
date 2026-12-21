"""Shared 8-step Creatory Studio video generation pipeline."""

from __future__ import annotations

import shutil
import time
from pathlib import Path
from typing import Any, Callable, Optional

from src.assemble import assemble_video, extract_thumbnail, write_srt_captions
from src.audio import build_story_audio
from src.renderer.render_scenes import render_story_scenes
from src.story_schema import StoryConfig
from src.studio_store import load_settings
from src.video_reviewer import review_rendered_video

PipelineProgress = Optional[Callable[[float, str, str], None]]


def generate_story_video(
    story: StoryConfig,
    output_mp4: Optional[Path] = None,
    voice_override: Optional[str] = None,
    target_duration_override: Optional[float] = None,
    gemini_api_key: Optional[str] = None,
    elevenlabs_api_key: Optional[str] = None,
    elevenlabs_voice_id: Optional[str] = None,
    caption_settings: Optional[dict[str, Any]] = None,
    watermark_settings: Optional[dict[str, Any]] = None,
    keep_temp: bool = False,
    on_progress: PipelineProgress = None,
) -> dict[str, Any]:
    """Execute the full Creatory 8-step pipeline and export MP4 + .srt captions + thumbnail."""
    t0 = time.perf_counter()
    final_mp4 = output_mp4 if output_mp4 else Path("output") / f"{story.slug}.mp4"
    out_root = final_mp4.parent
    thumbs_dir = out_root / "thumbnails"
    caps_dir = out_root / "captions"
    work_dir = out_root / f"_tmp_{story.slug}_{int(time.time())}"
    work_dir.mkdir(parents=True, exist_ok=True)

    settings = load_settings()
    eff_captions = caption_settings if caption_settings is not None else (story.caption_settings or settings.get("captions"))
    eff_watermark = watermark_settings if watermark_settings is not None else (story.watermark_settings or settings.get("watermark"))

    def emit(pct: float, stage: str, msg: str) -> None:
        if on_progress:
            on_progress(round(max(0.0, min(100.0, pct)), 1), stage, msg)

    try:
        emit(4.0, "1/8 Script written", f"Script ready: '{story.title}' ({len(story.scenes)} shots)")

        # Steps 2 & 3: Voiceover + Trim & Speed (4% -> 24%)
        emit(8.0, "2/8 Voiceover added", "Generating voiceover & word-level timing...")
        audio_res = build_story_audio(
            story=story,
            work_dir=work_dir,
            voice_override=voice_override,
            target_duration_override=target_duration_override,
            gemini_api_key=gemini_api_key or settings.get("gemini_api_key") or None,
            elevenlabs_api_key=elevenlabs_api_key or settings.get("elevenlabs_api_key") or None,
            elevenlabs_voice_id=elevenlabs_voice_id or settings.get("elevenlabs_voice_id") or None,
            on_progress=lambda frac, m: emit(
                8.0 + frac * 16.0,
                "3/8 Trim & speed" if frac > 0.72 else "2/8 Voiceover added",
                m,
            ),
        )

        # Export .srt captions file alongside MP4
        srt_path = caps_dir / f"{story.slug}.srt"
        write_srt_captions(audio_res.captions, srt_path)

        # Steps 4 & 5: Storyboard + Video built (24% -> 84%)
        emit(25.0, "4/8 Storyboard", f"Shot plan locked ({len(story.scenes)} shots • {story.visual_style})")
        scene_clips = render_story_scenes(
            story=story,
            scene_durations=audio_res.scene_durations,
            work_dir=work_dir,
            on_progress=lambda frac, m: emit(26.0 + frac * 58.0, "5/8 Video built", m),
        )

        # Steps 6 & 8: Sound design mixed + Video exported (84% -> 95%)
        emit(85.0, "6/8 Sound design mixed", "Mixing music, sound effects & voice to -14 LUFS...")
        assemble_video(
            scene_clips=scene_clips,
            master_wav=audio_res.master_wav,
            captions=audio_res.captions,
            output_mp4=final_mp4,
            work_dir=work_dir,
            fps=story.fps,
            width=story.width,
            height=story.height,
            caption_settings=eff_captions,
            watermark_settings=eff_watermark,
            visual_style=story.visual_style,
            on_progress=lambda frac, m: emit(86.0 + frac * 9.0, "8/8 Video exported", m),
        )

        # Step 7: Thumbnail made (95% -> 98%)
        emit(96.0, "7/8 Thumbnail made", "Rendering poster thumbnail...")
        thumb_path = thumbs_dir / f"{story.slug}.jpg"
        extract_thumbnail(final_mp4, thumb_path, at_sec=min(2.0, max(0.4, audio_res.total_duration * 0.15)))

        # Silent internal frame self-check (Creatory auto self-check without cluttering UI)
        try:
            review_rendered_video(mp4_path=final_mp4, story=story, record_to_brain=False)
        except Exception:
            pass

        elapsed = time.perf_counter() - t0
        size_mb = final_mp4.stat().st_size / (1024 * 1024)
        emit(
            100.0,
            "Completed",
            f"Exported {final_mp4.name} ({audio_res.total_duration:.1f}s, {size_mb:.2f} MB in {elapsed:.1f}s)",
        )
        return {
            "output_path": str(final_mp4),
            "filename": final_mp4.name,
            "srt_url": f"/captions/{srt_path.name}",
            "thumbnail_url": f"/thumbnails/{thumb_path.name}?t={int(time.time())}" if thumb_path.exists() else None,
            "duration": round(audio_res.total_duration, 2),
            "size_mb": round(size_mb, 2),
            "elapsed_sec": round(elapsed, 1),
            "scenes_count": len(story.scenes),
            "words_timed": sum(len(c.words) for c in audio_res.captions),
        }
    finally:
        if not keep_temp and work_dir.exists():
            shutil.rmtree(work_dir, ignore_errors=True)
