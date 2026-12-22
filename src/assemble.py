"""FFmpeg video assembly: stitch scenes, apply Creatory captions (13 looks + custom font), watermark, SRT & thumbnail."""

from __future__ import annotations

import subprocess
import shutil
from pathlib import Path
from typing import Any, Callable, Optional

import imageio_ffmpeg

from src.audio import CaptionChunk
from src.hw_accel import build_h264_encode_args
from src.studio_store import CREATORY_CAPTION_LOOKS, FONTS_DIR

ProgressCallback = Optional[Callable[[float, str], None]]


def _format_ass_time(seconds: float) -> str:
    s = max(0.0, seconds)
    hours = int(s // 3600)
    minutes = int((s % 3600) // 60)
    secs = int(s % 60)
    centis = int(round((s - int(s)) * 100))
    if centis >= 100:
        secs += 1
        centis = 0
    return f"{hours}:{minutes:02d}:{secs:02d}.{centis:02d}"


def _format_srt_time(seconds: float) -> str:
    s = max(0.0, seconds)
    hours = int(s // 3600)
    minutes = int((s % 3600) // 60)
    secs = int(s % 60)
    ms = int(round((s - int(s)) * 1000))
    if ms >= 1000:
        secs += 1
        ms = 0
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def _hex_to_ass_bgr(hex_col: str, alpha_hex: str = "00") -> str:
    h = (hex_col or "#ffffff").strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        h = "ffffff"
    r, g, b = h[0:2], h[2:4], h[4:6]
    return f"&H{alpha_hex}{b}{g}{r}".upper()


def _escape_ass(text: str) -> str:
    return text.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")


def _escape_drawtext(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace(":", "\\:")
        .replace("'", "\\'")
        .replace("%", "\\%")
    )


def write_srt_captions(captions: list[CaptionChunk], srt_path: Path) -> Path:
    """Export standard .srt captions file ready for YouTube Shorts, TikTok & Facebook Reels."""
    srt_path.parent.mkdir(parents=True, exist_ok=True)
    blocks: list[str] = []
    idx = 1
    for cap in captions:
        txt = cap.text.strip()
        if not txt:
            continue
        blocks.append(f"{idx}\n{_format_srt_time(cap.start)} --> {_format_srt_time(cap.end)}\n{txt}\n")
        idx += 1
    srt_path.write_text("\n".join(blocks), encoding="utf-8")
    return srt_path


def write_ass_captions(
    captions: list[CaptionChunk],
    ass_path: Path,
    width: int = 1080,
    height: int = 1920,
    caption_settings: Optional[dict[str, Any]] = None,
    visual_style: str = "cinematic_blocks",
) -> Path:
    """Create Creatory word-timed ASS captions honoring all 13 looks, size, place, colors & custom font."""
    cfg = dict(caption_settings or {})
    look_id = str(cfg.get("look") or "style_own")
    preset = dict(CREATORY_CAPTION_LOOKS.get(look_id, CREATORY_CAPTION_LOOKS["style_own"]))

    # Style's own defaults tailored to each Creatory animation style
    style_default_colors = {
        "retro_horror_3d": ("#f8fafc", "#000000"),
        "cinematic_blocks": ("#ffffff", "#000000"),
        "stickman_v2": ("#ffffff", "#000000"),
        "stickman_v3": ("#ffffff", "#000000"),
        "cinematic_craft": ("#fde047", "#000000"),
        "amber_noir_2d": ("#fbbf24", "#09090b"),
    }
    if look_id == "style_own":
        tc, oc = style_default_colors.get(visual_style, ("#ffffff", "#000000"))
        preset["text_color"] = tc
        preset["outline_color"] = oc

    text_color = str(cfg.get("text_color") or preset["text_color"])
    outline_color = str(cfg.get("outline_color") or preset["outline_color"])
    shadow_color = str(cfg.get("shadow_color") or preset.get("shadow_color", "#000000"))
    outline_size = int(cfg.get("outline_size", preset.get("outline_size", 8)))
    glow = int(cfg.get("glow", preset.get("glow", 0)))
    shadow_mode = str(cfg.get("shadow", preset.get("shadow", "soft")))
    shadow_depth = 0 if shadow_mode == "none" else (6 if shadow_mode == "bold" else 3)

    size_pct = max(55, min(160, int(cfg.get("size_pct", 100))))
    place_pct = max(8, min(92, int(cfg.get("place_pct", 76))))
    font_name = str(cfg.get("font_name") or "").strip() or "Segoe UI Black"

    base_font_px = int(round(90 * (size_pct / 100.0) * (height / 1920.0)))
    margin_v = max(40, int(round((1.0 - place_pct / 100.0) * height)))

    primary_ass = _hex_to_ass_bgr(text_color, "00")
    outline_ass = _hex_to_ass_bgr(outline_color, "00")
    shadow_ass = _hex_to_ass_bgr(shadow_color, "64")

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: PopWord,{font_name},{base_font_px},{primary_ass},{primary_ass},{outline_ass},{shadow_ass},-1,0,0,0,100,100,0,0,1,{outline_size},{shadow_depth},2,60,60,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]

    flat_words: list[tuple[str, float, float]] = []
    for cap in captions:
        if cap.words:
            for w_txt, ws, we in cap.words:
                clean = w_txt.strip(".,!?:;'\"—-").strip()
                if clean:
                    flat_words.append((clean, ws, we))
        else:
            for w_txt in cap.text.split():
                clean = w_txt.strip(".,!?:;'\"—-").strip()
                if clean:
                    flat_words.append((clean, cap.start, cap.end))

    blur_tag = f"\\blur{min(8, glow)}" if glow > 0 else ""
    for i, (word, ws, we) in enumerate(flat_words):
        ev_start = max(0.0, ws)
        next_start = flat_words[i + 1][1] if i + 1 < len(flat_words) else we
        ev_end = (
            min(max(we, ev_start + 0.08), next_start)
            if next_start > ev_start + 0.04
            else max(we, ev_start + 0.08)
        )
        s_str = _format_ass_time(ev_start)
        e_str = _format_ass_time(ev_end)
        esc_w = _escape_ass(word)
        anim = f"{{{blur_tag}\\fscx92\\fscy92\\t(0,55,\\fscx105\\fscy105)\\t(55,110,\\fscx100\\fscy100)}}"
        lines.append(f"Dialogue: 0,{s_str},{e_str},PopWord,,0,0,0,,{anim}{esc_w}\n")

    ass_path.write_text("".join(lines), encoding="utf-8")
    return ass_path


def _ffmpeg_escape_filter_path(path: Path) -> str:
    posix = path.resolve().as_posix()
    return posix.replace(":", "\\:").replace("'", "\\'")


def extract_thumbnail(mp4_path: Path, thumb_path: Path, at_sec: float = 1.5) -> Optional[Path]:
    """Render a crisp vertical poster thumbnail from the exported Short (Creatory Step 7)."""
    thumb_path.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    proc = subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-ss",
            f"{max(0.2, at_sec):.2f}",
            "-i",
            str(mp4_path),
            "-vframes",
            "1",
            "-q:v",
            "3",
            str(thumb_path),
        ],
        capture_output=True,
        text=True,
    )
    return thumb_path if (proc.returncode == 0 and thumb_path.exists()) else None


def assemble_video(
    scene_clips: list[Path],
    master_wav: Path,
    captions: list[CaptionChunk],
    output_mp4: Path,
    work_dir: Path,
    fps: int = 30,
    width: int = 1080,
    height: int = 1920,
    caption_settings: Optional[dict[str, Any]] = None,
    watermark_settings: Optional[dict[str, Any]] = None,
    visual_style: str = "cinematic_blocks",
    on_progress: ProgressCallback = None,
) -> Path:
    """Concatenate scene clips, burn configured captions & optional watermark, and mux mastered audio."""
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()

    if on_progress:
        on_progress(0.15, "Building word-timed captions & export filtergraph...")

    concat_file = work_dir / "concat.txt"
    concat_lines = [f"file '{clip.resolve().as_posix()}'\n" for clip in scene_clips]
    concat_file.write_text("".join(concat_lines), encoding="utf-8")

    vf_parts: list[str] = []
    cap_enabled = True if caption_settings is None else bool(caption_settings.get("enabled", True))
    if cap_enabled and captions:
        ass_path = write_ass_captions(
            captions,
            work_dir / "captions.ass",
            width=width,
            height=height,
            caption_settings=caption_settings,
            visual_style=visual_style,
        )
        fonts_dir_opt = ""
        if FONTS_DIR.exists() and any(FONTS_DIR.iterdir()):
            fonts_dir_opt = f":fontsdir='{_ffmpeg_escape_filter_path(FONTS_DIR)}'"
        vf_parts.append(f"ass='{_ffmpeg_escape_filter_path(ass_path)}'{fonts_dir_opt}")

    # Optional Creatory Watermark
    wm = watermark_settings or {}
    if wm.get("enabled") and str(wm.get("text") or "").strip():
        wm_txt = _escape_drawtext(str(wm["text"]).strip())
        wm_size = max(14, min(72, int(wm.get("size", 28))))
        wm_alpha = max(0.1, min(1.0, int(wm.get("opacity", 55)) / 100.0))
        pos = str(wm.get("position") or "bottom_right")
        pos_expr = {
            "top_left": "x=44:y=44",
            "top_right": "x=w-tw-44:y=44",
            "bottom_left": "x=44:y=h-th-44",
            "bottom_right": "x=w-tw-44:y=h-th-44",
        }.get(pos, "x=w-tw-44:y=h-th-44")
        vf_parts.append(
            f"drawtext=text='{wm_txt}':fontsize={wm_size}:fontcolor=white@{wm_alpha:.2f}:borderw=2:bordercolor=black@{wm_alpha*0.7:.2f}:{pos_expr}"
        )

    vf_chain = ",".join(vf_parts)

    # Sum exact clip durations from ffprobe-free caption/scene metadata for live FFmpeg progress!
    est_total_dur = max(
        1.0,
        max((c.end for c in captions), default=0.0) if captions else float(len(scene_clips) * 8),
    )

    if on_progress:
        on_progress(0.35, f"Exporting MP4 ({width}x{height} @ {fps}fps) -> {output_mp4.name}...")
    temp_out = work_dir / f"_muxed_{output_mp4.name}"

    def _run_encode(force_cpu: bool) -> int:
        v_args, enc_name = build_h264_encode_args(purpose="final", force_cpu=force_cpu)
        print(f"  [Assemble] Encoding MP4 ({enc_name}) -> {output_mp4}", flush=True)
        cmd = [
            ffmpeg_exe,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-nostats",
            "-progress",
            "pipe:1",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_file),
            "-i",
            str(master_wav),
        ]
        if vf_chain:
            cmd.extend(["-vf", vf_chain])
        cmd.extend([
            "-r",
            str(fps),
            *v_args,
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "44100",
            "-shortest",
            "-movflags",
            "+faststart",
            str(temp_out),
        ])
        proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
        last_emit = 0.0
        if proc.stdout is not None:
            for raw_line in proc.stdout:
                line = raw_line.strip()
                if line.startswith("out_time_us="):
                    try:
                        us = int(line.split("=", 1)[1])
                        cur_s = max(0.0, us / 1_000_000.0)
                        enc_frac = max(0.0, min(0.99, cur_s / est_total_dur))
                        if on_progress and (enc_frac - last_emit >= 0.04 or enc_frac >= 0.98):
                            last_emit = enc_frac
                            on_progress(
                                0.35 + enc_frac * 0.63,
                                f"Encoding MP4 [{enc_name}] ({int(round(enc_frac * 100))}% · {cur_s:.0f}s / {est_total_dur:.0f}s)...",
                            )
                    except ValueError:
                        pass
        return proc.wait()

    ret = _run_encode(force_cpu=False)
    if ret != 0 or not temp_out.exists() or temp_out.stat().st_size < 4096:
        ret = _run_encode(force_cpu=True)
    if ret != 0:
        raise subprocess.CalledProcessError(ret, ["ffmpeg", "assemble_video"])
    try:
        temp_out.replace(output_mp4)
    except PermissionError:
        shutil.copyfile(temp_out, output_mp4)
    if on_progress:
        on_progress(1.0, f"Exported {output_mp4.name}!")
    return output_mp4
