"""Automatic Post-Render Video Quality Reviewer & Self-Learning Feedback Loop.

Reviews EVERY generated MP4 video automatically right after FFmpeg finishes:
1. Technical & Audio Check (resolution, duration, non-silent voiceover levels)
2. Frame-by-Frame Visual Audit (samples keyframes across the video via FFmpeg + Pillow/NumPy
   to detect camera-clip / blank solid-wall frames, dark/frozen frames, visual variety & vividness)
3. Story, Opening & Research Compliance Audit:
   - Verifies Scene 1 opens with "Sa bayang ito..."
   - Detects raw prompt command leaks ("Create me a...") or non-human cast names ("Ngayong", "Squad Update")
   - Scores animation expressiveness, camera variety, location variety & live web-research accuracy
4. Feeds every review back into the SQLite Self-Learning Brain (`data/story_brain.sqlite`)
   so animation choreography, framing, and story quality continuously improve over time!
"""

from __future__ import annotations

import json
import re
import subprocess
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

import imageio_ffmpeg
import numpy as np
from PIL import Image

from src.intelligence import learn_from_video_review
from src.story_schema import StoryConfig, load_story

BAD_CAST_NAMES = {
    "ngayong", "isang", "squad", "squad update", "round", "create", "parody", "parady",
    "today", "trending", "issue", "video", "story", "news", "update", "report", "match",
}


def _probe_video_and_audio(mp4_path: Path) -> dict[str, Any]:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    info: dict[str, Any] = {
        "width": 0,
        "height": 0,
        "duration_sec": 0.0,
        "has_audio": False,
        "mean_volume_db": -91.0,
        "max_volume_db": -91.0,
    }
    # 1. Probe streams + duration
    p1 = subprocess.run(
        [ffmpeg_exe, "-hide_banner", "-i", str(mp4_path)],
        capture_output=True,
        text=True,
    )
    err = p1.stderr or ""
    m_dur = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", err)
    if m_dur:
        info["duration_sec"] = round(
            int(m_dur.group(1)) * 3600 + int(m_dur.group(2)) * 60 + float(m_dur.group(3)), 2
        )
    m_res = re.search(r"Video:.*?,\s*(\d{3,4})x(\d{3,4})\b", err)
    if m_res:
        info["width"] = int(m_res.group(1))
        info["height"] = int(m_res.group(2))
    info["has_audio"] = "Audio:" in err

    # 2. Fast audio loudness check (first 45s is plenty to detect silent/clipped audio quickly)
    if info["has_audio"]:
        p2 = subprocess.run(
            [
                ffmpeg_exe,
                "-hide_banner",
                "-t",
                "45",
                "-i",
                str(mp4_path),
                "-af",
                "volumedetect",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
        )
        v_err = p2.stderr or ""
        m_mean = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", v_err)
        m_max = re.search(r"max_volume:\s*([-\d.]+)\s*dB", v_err)
        if m_mean:
            info["mean_volume_db"] = float(m_mean.group(1))
        if m_max:
            info["max_volume_db"] = float(m_max.group(1))
    return info


def _analyze_sampled_frames(mp4_path: Path, duration_sec: float, n_samples: int = 8) -> dict[str, Any]:
    """Sample evenly spaced frames across the rendered MP4 and audit visual quality."""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    if duration_sec <= 1.0:
        return {
            "frames_checked": 0,
            "blank_or_clip_timestamps": [],
            "dark_timestamps": [],
            "avg_contrast": 0.0,
            "avg_vividness": 0.0,
            "scene_variety": 0.0,
        }

    timestamps = [
        round(max(0.8, min(duration_sec - 0.6, duration_sec * (i + 0.5) / n_samples)), 1)
        for i in range(n_samples)
    ]
    blank_ts: list[float] = []
    dark_ts: list[float] = []
    contrasts: list[float] = []
    vividness_list: list[float] = []
    thumbs: list[np.ndarray] = []

    with tempfile.TemporaryDirectory(prefix="vid_review_") as tmp_dir:
        tmp = Path(tmp_dir)
        for idx, ts in enumerate(timestamps):
            out_img = tmp / f"f_{idx:02d}.jpg"
            subprocess.run(
                [
                    ffmpeg_exe,
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-ss",
                    str(ts),
                    "-i",
                    str(mp4_path),
                    "-frames:v",
                    "1",
                    "-vf",
                    "scale=270:480",
                    str(out_img),
                ],
                capture_output=True,
            )
            if not out_img.exists():
                continue
            arr = np.asarray(Image.open(out_img).convert("RGB"), dtype=np.float32)
            # Crop out bottom caption band (y 62%-78%) so we measure actual 3D scene pixels, not just yellow text!
            top_half = arr[: int(arr.shape[0] * 0.6), :, :]
            rgb_std = float(np.std(top_half))
            luma_mean = float(np.mean(top_half))
            sat = float(np.mean(np.max(top_half, axis=2) - np.min(top_half, axis=2)))
            contrasts.append(rgb_std)
            vividness_list.append(sat)

            # Detect camera clipped into a solid character head / flat wall (very low variance!)
            if rgb_std < 18.5:
                blank_ts.append(ts)
            if luma_mean < 16.0:
                dark_ts.append(ts)

            small = np.asarray(Image.open(out_img).convert("RGB").resize((48, 84)), dtype=np.float32)
            thumbs.append(small)

    # Measure visual scene-to-scene variety across sampled frames
    diffs: list[float] = []
    for i in range(len(thumbs) - 1):
        diffs.append(float(np.mean(np.abs(thumbs[i + 1] - thumbs[i]))))

    return {
        "frames_checked": len(contrasts),
        "blank_or_clip_timestamps": blank_ts,
        "dark_timestamps": dark_ts,
        "avg_contrast": round(float(np.mean(contrasts)), 1) if contrasts else 0.0,
        "avg_vividness": round(float(np.mean(vividness_list)), 1) if vividness_list else 0.0,
        "scene_variety": round(float(np.mean(diffs)), 1) if diffs else 0.0,
    }


def _audit_temporal_glitches(mp4_path: Path) -> dict[str, Any]:
    """Fast 10fps full-video temporal scan to catch 1-frame flickers, strobe camera oscillations, & <0.7s orphan cuts!"""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    w, h, fps = 90, 160, 10
    try:
        proc = subprocess.run(
            [
                ffmpeg_exe, "-hide_banner", "-loglevel", "error",
                "-i", str(mp4_path),
                "-vf", f"fps={fps},scale={w}:{h}",
                "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
            ],
            capture_output=True,
            check=True,
        )
    except Exception:
        return {"flicker_timestamps": [], "strobe_windows": [], "orphan_cut_timestamps": [], "frames_scanned": 0}

    raw = proc.stdout
    n = len(raw) // (w * h * 3)
    if n < 5:
        return {"flicker_timestamps": [], "strobe_windows": [], "orphan_cut_timestamps": [], "frames_scanned": n}

    frames = np.frombuffer(raw[: n * w * h * 3], dtype=np.uint8).reshape((n, h, w, 3)).astype(np.float32)
    # Upper 65% of frame (3D visuals) + pure top 13% sky/ceiling strip (NEVER hit by waving arms in closeups!)
    # so normal foreground cheering NEVER causes false alerts, while real camera teleports/strobes are caught 100%!
    scene_frames = frames[:, : int(h * 0.65), :, :]
    bg_sky = frames[:, : int(h * 0.13), :, :]

    diffs = np.mean(np.abs(scene_frames[1:] - scene_frames[:-1]), axis=(1, 2, 3))
    bg_diffs = np.mean(np.abs(bg_sky[1:] - bg_sky[:-1]), axis=(1, 2, 3))

    flickers: list[float] = []
    for i in range(1, n - 1):
        d_prev = float(np.mean(np.abs(scene_frames[i] - scene_frames[i - 1])))
        d_next = float(np.mean(np.abs(scene_frames[i] - scene_frames[i + 1])))
        d_skip = float(np.mean(np.abs(scene_frames[i + 1] - scene_frames[i - 1])))
        bg_prev = float(bg_diffs[i - 1])
        bg_next = float(bg_diffs[i])
        if d_prev > 16.0 and d_next > 16.0 and d_skip < d_prev * 0.65 and bg_prev > 11.0 and bg_next > 11.0:
            flickers.append(round(i / fps, 2))

    # Hard cuts (diff > 28 and sky/ceiling also jumped) — flag any cut pair < 0.75s apart!
    hard_ts: list[float] = []
    in_trans = False
    for i, d in enumerate(diffs):
        if d > 28.0 and bg_diffs[i] > 10.0:
            if not in_trans:
                hard_ts.append(round((i + 1) / fps, 2))
                in_trans = True
        elif d < 14.0:
            in_trans = False
    orphan_cuts: list[float] = []
    for k in range(1, len(hard_ts)):
        if hard_ts[k] - hard_ts[k - 1] < 0.75:
            orphan_cuts.append(hard_ts[k])

    # Strobe oscillation: >= 5 background-jumping spikes within any 1.2s sliding window!
    strobe_windows: list[float] = []
    win = int(fps * 1.2)
    i = 0
    while i < len(diffs) - win:
        high_idxs = [j for j in range(win) if diffs[i + j] > 17.0 and bg_diffs[i + j] > 12.0]
        if len(high_idxs) >= 5 and (high_idxs[-1] - high_idxs[0]) >= 6:
            strobe_windows.append(round(i / fps, 1))
            i += win
        else:
            i += 2

    return {
        "frames_scanned": n,
        "flicker_timestamps": flickers[:10],
        "strobe_windows": strobe_windows[:10],
        "orphan_cut_timestamps": orphan_cuts[:10],
    }


def _audit_storyboard(story: Optional[StoryConfig]) -> dict[str, Any]:
    if story is None:
        return {
            "has_story_json": False,
            "starts_with_sa_bayang_ito": None,
            "prompt_leak_detected": False,
            "bad_cast_names": [],
            "unique_locations": 0,
            "unique_shots": 0,
            "expressive_action_pct": 0.0,
            "research_sources_count": 0,
            "issues": [],
            "strengths": [],
        }

    issues: list[str] = []
    strengths: list[str] = []

    first_narr = (story.scenes[0].narration if story.scenes else "").strip()
    starts_sbi = first_narr.lower().startswith("sa bayang ito")
    if story.language == "tl":
        if starts_sbi:
            strengths.append('Opens cleanly with "Sa bayang ito..."')
        else:
            issues.append('Opening narration does not start with "Sa bayang ito..."')

    all_narr = " ".join(sc.narration for sc in story.scenes).lower()
    prompt_leak = bool(
        re.search(r"\b(create me a|make me a|write me a|parady story|generate a story)\b", all_narr)
    )
    if prompt_leak:
        issues.append("Raw user instruction leaked into spoken narration")

    bad_names = [
        c.name for c in story.cast if c.name.strip().lower() in BAD_CAST_NAMES or any(ch.isdigit() for ch in c.name)
    ]
    if bad_names:
        issues.append(f"Non-human cast name(s) detected: {', '.join(bad_names)}")

    unique_locs = len({sc.location for sc in story.scenes})
    unique_shots = len({sc.camera.shot for sc in story.scenes})
    if unique_locs >= 4:
        strengths.append(f"Rich world variety ({unique_locs} distinct 3D environments)")
    elif len(story.scenes) >= 6 and unique_locs < 3:
        issues.append(f"Low environment variety (only {unique_locs} 3D locations)")

    if unique_shots >= 4:
        strengths.append(f"Dynamic camera choreography ({unique_shots} cinema shot types)")
    elif len(story.scenes) >= 6 and unique_shots < 3:
        issues.append(f"Repetitive camera shots (only {unique_shots} shot types)")

    total_actors = 0
    expressive_actors = 0
    for sc in story.scenes:
        for ch in sc.characters:
            total_actors += 1
            if ch.action not in ("idle", "freeze"):
                expressive_actors += 1
    expr_pct = round(100.0 * expressive_actors / max(1, total_actors), 1)
    if expr_pct >= 75.0:
        strengths.append(f"High animation energy ({expr_pct}% expressive actions)")
    elif expr_pct < 55.0:
        issues.append(f"Too many static idle poses ({expr_pct}% expressive actions)")

    rb = story.research_brief or {}
    src_n = len(rb.get("sources") or [])
    if src_n >= 1:
        strengths.append(f"Web-researched accuracy ({src_n} live sources grounded)")
    else:
        issues.append("No live online research sources attached for topic grounding")

    return {
        "has_story_json": True,
        "starts_with_sa_bayang_ito": starts_sbi,
        "prompt_leak_detected": prompt_leak,
        "bad_cast_names": bad_names,
        "unique_locations": unique_locs,
        "unique_shots": unique_shots,
        "expressive_action_pct": expr_pct,
        "research_sources_count": src_n,
        "issues": issues,
        "strengths": strengths,
    }


def review_rendered_video(
    mp4_path: str | Path,
    story: Optional[StoryConfig] = None,
    stories_dir: Optional[Path] = None,
    record_to_brain: bool = True,
) -> dict[str, Any]:
    """Run full automatic visual, audio, animation, and story quality review on any generated MP4."""
    mp4 = Path(mp4_path)
    if not mp4.exists():
        raise FileNotFoundError(f"Rendered video not found: {mp4}")

    if story is None and stories_dir is not None:
        cand = stories_dir / f"{mp4.stem}.json"
        if cand.exists():
            try:
                story = load_story(cand)
            except Exception:
                story = None

    tech = _probe_video_and_audio(mp4)
    frames = _analyze_sampled_frames(mp4, tech["duration_sec"], n_samples=8)
    temporal = _audit_temporal_glitches(mp4)
    frames["temporal_glitch_audit"] = temporal
    sb = _audit_storyboard(story)

    score = 100
    issues: list[str] = list(sb["issues"])
    strengths: list[str] = list(sb["strengths"])
    recommendations: list[str] = []

    # Technical scoring
    if tech["width"] != 1080 or tech["height"] != 1920:
        score -= 10
        issues.append(f"Non-standard resolution ({tech['width']}x{tech['height']}, expected 1080x1920)")
    if not tech["has_audio"] or tech["max_volume_db"] < -35.0:
        score -= 25
        issues.append("Audio track is missing or silent")
    else:
        strengths.append(f"Clear broadcast voiceover audio (avg {tech['mean_volume_db']} dB)")

    # Visual frame scoring
    clip_ts = frames["blank_or_clip_timestamps"]
    if clip_ts:
        score -= min(28, 14 * len(clip_ts))
        issues.append(f"Camera clip / solid wall frame detected at {clip_ts}s")
        recommendations.append("Keep camera collision clearance active and widen indoor shots")
    else:
        strengths.append(f"Zero blank or camera-clipped frames across {frames['frames_checked']} sampled scenes")

    if frames["dark_timestamps"]:
        score -= min(12, 6 * len(frames["dark_timestamps"]))
        issues.append(f"Overly dark frame(s) at {frames['dark_timestamps']}s")
        recommendations.append("Use brighter ambient lighting or warm_indoor/day mood for clarity")

    if frames["frames_checked"] >= 4 and frames["scene_variety"] < 14.0:
        score -= 10
        issues.append(f"Low visual variety between scenes (diff={frames['scene_variety']})")
        recommendations.append("Rotate between distinct 3D locations and camera angles each scene")
    elif frames["scene_variety"] >= 20.0:
        strengths.append(f"Strong visual pacing & scene variety (delta={frames['scene_variety']})")

    # Temporal smoothness & anti-glitch scoring (catches camera strobe, 1-frame flickers & orphan flash-cuts!)
    flick_ts = temporal.get("flicker_timestamps") or []
    strobe_ts = temporal.get("strobe_windows") or []
    orphan_ts = temporal.get("orphan_cut_timestamps") or []
    if strobe_ts:
        score -= min(24, 12 * len(strobe_ts))
        issues.append(f"Camera strobe/oscillation glitch detected around {strobe_ts}s")
        recommendations.append("Keep camera yaw locked to static character rotation_y without threshold flips")
    if flick_ts:
        score -= min(18, 6 * len(flick_ts))
        issues.append(f"1-frame visual flicker/pop detected at {flick_ts[:5]}s")
        recommendations.append("Use smooth continuous camera collision clearance and steady focus points")
    if orphan_ts:
        score -= min(16, 8 * len(orphan_ts))
        issues.append(f"Rapid orphan flash-cut (<0.75s) detected at {orphan_ts[:5]}s")
        recommendations.append("Enforce >=2.2s minimum duration per sub-cut without snapping back to wide shot")
    if not strobe_ts and not flick_ts and not orphan_ts and temporal.get("frames_scanned", 0) >= 20:
        strengths.append(f"Silky-smooth playback: zero flickers, zero strobe glitches, zero orphan cuts across {temporal['frames_scanned']} frames")

    # Story & animation scoring
    if sb["has_story_json"]:
        if story and story.language == "tl" and not sb["starts_with_sa_bayang_ito"]:
            score -= 12
            recommendations.append('Always open Scene 1 narration with "Sa bayang ito..."')
        if sb["prompt_leak_detected"]:
            score -= 18
            recommendations.append("Clean instruction phrases before generating spoken narration")
        if sb["bad_cast_names"]:
            score -= 12
            recommendations.append("Filter non-human headline words out of cast extraction")
        if sb["expressive_action_pct"] < 55.0:
            score -= 8
            recommendations.append("Use expressive multi-phase actions (talk, walk, point_cheer, facepalm, film_phone)")
        if sb["research_sources_count"] == 0:
            score -= 6
            recommendations.append("Run live online research with acronym expansion for accurate appearance & sets")

    score = max(15, min(100, int(round(score))))
    grade = (
        "A+" if score >= 94 else
        "A" if score >= 88 else
        "B+" if score >= 82 else
        "B" if score >= 75 else
        "C" if score >= 65 else
        "D"
    )

    review_report: dict[str, Any] = {
        "filename": mp4.name,
        "slug": mp4.stem,
        "score": score,
        "grade": grade,
        "reviewed_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "technical": tech,
        "visual_audit": frames,
        "story_audit": {k: v for k, v in sb.items() if k not in ("issues", "strengths")},
        "strengths": strengths,
        "issues": issues,
        "recommendations": recommendations,
    }

    if record_to_brain:
        try:
            story_dict = story.model_dump(mode="json") if story is not None else None
            learned = learn_from_video_review(review_report, story_dict)
            review_report["brain_learned"] = learned
        except Exception:
            pass

    return review_report
