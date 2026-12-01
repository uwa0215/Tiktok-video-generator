"""FFmpeg video assembly: stitch rendered scenes, burn timed Tagalog ASS captions, mux audio."""

from __future__ import annotations

import subprocess
from pathlib import Path
from typing import Callable, Optional

import imageio_ffmpeg

from src.audio import CaptionChunk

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


def _escape_ass(text: str) -> str:
    return text.replace("\\", "\\\\").replace("{", "\\{").replace("}", "\\}")


def write_ass_captions(
    captions: list[CaptionChunk], ass_path: Path, width: int = 1080, height: int = 1920
) -> Path:
    """Create a bold, high-contrast kinetic ASS subtitle file for vertical video."""
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial Black,78,&H00FFFFFF,&H0000FFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,9,4,2,70,70,410,1
Style: Highlight,Arial Black,82,&H0000E5FF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,10,4,2,70,70,410,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for cap in captions:
        style = "Highlight" if cap.highlight else "Default"
        start_str = _format_ass_time(cap.start)
        end_str = _format_ass_time(cap.end)
        pop = r"{\fscx90\fscy90\t(0,75,\fscx104\fscy104)\t(75,140,\fscx100\fscy100)}"
        txt = _escape_ass(cap.text.upper())
        lines.append(f"Dialogue: 0,{start_str},{end_str},{style},,0,0,0,,{pop}{txt}\n")

    ass_path.write_text("".join(lines), encoding="utf-8")
    return ass_path


def _ffmpeg_escape_filter_path(path: Path) -> str:
    """Escape a Windows path for FFmpeg's libass filter argument."""
    posix = path.resolve().as_posix()
    posix = posix.replace(":", "\\:").replace("'", "\\'")
    return posix


def assemble_video(
    scene_clips: list[Path],
    master_wav: Path,
    captions: list[CaptionChunk],
    output_mp4: Path,
    work_dir: Path,
    fps: int = 30,
    width: int = 1080,
    height: int = 1920,
    on_progress: ProgressCallback = None,
) -> Path:
    """Concatenate scene clips, burn ASS captions, and mux mastered audio into final MP4."""
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()

    if on_progress:
        on_progress(0.15, "Preparing timed Tagalog captions & scene manifest...")

    concat_file = work_dir / "concat.txt"
    concat_lines = [f"file '{clip.resolve().as_posix()}'\n" for clip in scene_clips]
    concat_file.write_text("".join(concat_lines), encoding="utf-8")

    ass_path = write_ass_captions(captions, work_dir / "captions.ass", width=width, height=height)
    ass_filter = f"ass='{_ffmpeg_escape_filter_path(ass_path)}'"

    if on_progress:
        on_progress(0.35, f"Burning Tagalog captions & encoding final H.264 MP4 -> {output_mp4.name}...")
    print(f"  [Assemble] Encoding final 9:16 MP4 -> {output_mp4}")

    cmd = [
        ffmpeg_exe,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        str(concat_file),
        "-i",
        str(master_wav),
        "-vf",
        f"{ass_filter},fps={fps},scale={width}:{height}",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "19",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "44100",
        "-shortest",
        "-movflags",
        "+faststart",
        str(output_mp4),
    ]
    subprocess.run(cmd, check=True)
    if on_progress:
        on_progress(1.0, f"Exported {output_mp4.name}!")
    return output_mp4
