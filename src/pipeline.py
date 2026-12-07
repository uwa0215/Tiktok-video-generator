"""Shared end-to-end video generation pipeline used by both CLI and Web Dashboard."""

from __future__ import annotations

import shutil
import time
from pathlib import Path
from typing import Callable, Optional

from src.assemble import assemble_video
from src.audio import build_story_audio
from src.renderer.render_scenes import render_story_scenes
from src.story_schema import StoryConfig
from src.video_reviewer import review_rendered_video

PipelineProgress = Optional[Callable[[float, str, str], None]]
# Callback signature: (overall_percent_0_to_100, stage_label, detail_message)


def generate_story_video(
    story: StoryConfig,
    output_mp4: Optional[Path] = None,
    voice_override: Optional[str] = None,
    target_duration_override: Optional[float] = None,
    gemini_api_key: Optional[str] = None,
    elevenlabs_api_key: Optional[str] = None,
    elevenlabs_voice_id: Optional[str] = None,
    keep_temp: bool = False,
    on_progress: PipelineProgress = None,
) -> dict:
    """Execute the full 4-stage pipeline for a validated StoryConfig and return metadata."""
    t0 = time.perf_counter()
    final_mp4 = output_mp4 if output_mp4 else Path("output") / f"{story.slug}.mp4"
    work_dir = final_mp4.parent / f"_tmp_{story.slug}_{int(time.time())}"
    work_dir.mkdir(parents=True, exist_ok=True)

    def emit(pct: float, stage: str, msg: str) -> None:
        if on_progress:
            on_progress(round(max(0.0, min(100.0, pct)), 1), stage, msg)

    try:
        emit(2.0, "1/4 Storyboard", f"Validated '{story.title}' ({len(story.scenes)} scenes)")

        # Stage 2: Audio & Voiceover (2% -> 22%)
        emit(4.0, "2/4 Natural Voiceover & Audio", "Preparing natural voiceover, SFX & cinema score...")
        audio_res = build_story_audio(
            story=story,
            work_dir=work_dir,
            voice_override=voice_override,
            target_duration_override=target_duration_override,
            gemini_api_key=gemini_api_key,
            elevenlabs_api_key=elevenlabs_api_key,
            elevenlabs_voice_id=elevenlabs_voice_id,
            on_progress=lambda frac, m: emit(4.0 + frac * 18.0, "2/4 Natural Voiceover & Audio", m),
        )

        # Stage 3: 3D Block-Town Render (22% -> 88%)
        emit(22.0, "3/4 3D Block-Town Render", f"Launching Three.js 3D town ({len(story.scenes)} scenes)...")
        scene_clips = render_story_scenes(
            story=story,
            scene_durations=audio_res.scene_durations,
            work_dir=work_dir,
            on_progress=lambda frac, m: emit(22.0 + frac * 66.0, "3/4 3D Block-Town Render", m),
        )

        # Stage 4: FFmpeg Assembly (88% -> 96%)
        emit(88.0, "4/5 FFmpeg Video Mastering", "Stitching scenes & burning captions...")
        assemble_video(
            scene_clips=scene_clips,
            master_wav=audio_res.master_wav,
            captions=audio_res.captions,
            output_mp4=final_mp4,
            work_dir=work_dir,
            fps=story.fps,
            width=story.width,
            height=story.height,
            on_progress=lambda frac, m: emit(88.0 + frac * 8.0, "4/5 FFmpeg Video Mastering", m),
        )

        # Stage 5: Automatic Post-Render Quality Review & Continuous Self-Learning (96% -> 100%)
        emit(96.5, "5/5 Auto Video Review & Brain Learning", "Reviewing frames, audio, opening & teaching AI Brain...")
        review_report = None
        try:
            review_report = review_rendered_video(
                mp4_path=final_mp4,
                story=story,
                record_to_brain=True,
            )
            print(
                f"  [AutoReview] {final_mp4.name} -> Score {review_report['score']}/100 ({review_report['grade']}), "
                f"issues={len(review_report['issues'])}, frames={review_report['visual_audit']['frames_checked']}",
                flush=True,
            )
        except Exception as exc:
            print(f"  [AutoReview] Review skipped ({exc})", flush=True)

        elapsed = time.perf_counter() - t0
        size_mb = final_mp4.stat().st_size / (1024 * 1024)
        score_note = f" • Quality {review_report['score']}/100 ({review_report['grade']})" if review_report else ""
        emit(
            100.0,
            "Completed",
            f"Ready! {final_mp4.name} ({audio_res.total_duration:.1f}s, {size_mb:.2f} MB in {elapsed:.1f}s){score_note}",
        )
        return {
            "output_path": str(final_mp4),
            "filename": final_mp4.name,
            "duration": round(audio_res.total_duration, 2),
            "size_mb": round(size_mb, 2),
            "elapsed_sec": round(elapsed, 1),
            "scenes_count": len(story.scenes),
            "review": review_report,
        }
    finally:
        if not keep_temp and work_dir.exists():
            shutil.rmtree(work_dir, ignore_errors=True)
