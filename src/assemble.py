"""FFmpeg video assembly: stitch rendered scenes, burn Word-by-Word Karaoke ASS captions, mux audio."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Callable, Optional

import imageio_ffmpeg

from src.audio import CaptionChunk

ProgressCallback = Optional[Callable[[float, str], None]]

DANGER_WORDS = {
    "BAWAL",
    "DELIKADO",
    "PATAY",
    "HALIMAW",
    "DUGO",
    "RED",
    "TAKBO",
    "HUWAG",
    "ALA-SAIS",
    "ALAS-SAIS",
    "HATINGGABI",
    "PATAKARAN",
    "LIHIM",
}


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
    """Create word-by-word active-highlight TikTok karaoke ASS subtitles."""
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Karaoke,Arial Black,78,&H00FFFFFF,&H0000E5FF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,1,9,4,2,70,70,410,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]

    for cap in captions:
        if not cap.words:
            s_str = _format_ass_time(cap.start)
            e_str = _format_ass_time(cap.end)
            txt = _escape_ass(cap.text.upper())
            lines.append(f"Dialogue: 0,{s_str},{e_str},Karaoke,,0,0,0,,{txt}\n")
            continue

        # Build contiguous word-by-word active spotlight events across the chunk
        n_words = len(cap.words)
        upper_words = [_escape_ass(w[0].upper()) for w in cap.words]

        for i in range(n_words):
            ev_start = cap.start if i == 0 else cap.words[i][1]
            ev_end = cap.end if i == n_words - 1 else cap.words[i + 1][1]
            if ev_end <= ev_start + 0.02:
                ev_end = ev_start + 0.06

            s_str = _format_ass_time(ev_start)
            e_str = _format_ass_time(ev_end)

            parts: list[str] = []
            for j, uw in enumerate(upper_words):
                clean_uw = uw.strip(".,!?:;'\"—-")
                if j == i:
                    # Active spoken word: bright gold (&H0000E5FF&) or urgent coral-red (&H004444FF&) + subtle 107% pop
                    active_col = "&H004444FF&" if clean_uw in DANGER_WORDS else "&H0000E5FF&"
                    parts.append(
                        f"{{\\c{active_col}\\fscx107\\fscy107}}{uw}{{\\c&H00FFFFFF&\\fscx100\\fscy100}}"
                    )
                else:
                    parts.append(uw)

            chunk_pop = r"{\fscx94\fscy94\t(0,65,\fscx100\fscy100)}" if i == 0 else ""
            styled_line = " ".join(parts)
            lines.append(
                f"Dialogue: 0,{s_str},{e_str},Karaoke,,0,0,0,,{chunk_pop}{styled_line}\n"
            )

    ass_path.write_text("".join(lines), encoding="utf-8")
    return ass_path


def _ffmpeg_escape_filter_path(path: Path) -> str:
    posix = path.resolve().as_posix()
    return posix.replace(":", "\\:").replace("'", "\\'")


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
    """Concatenate scene clips, burn word-by-word karaoke ASS captions, and mux mastered audio."""
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()

    if on_progress:
        on_progress(0.15, "Building word-by-word karaoke Tagalog captions...")

    concat_file = work_dir / "concat.txt"
    concat_lines = [f"file '{clip.resolve().as_posix()}'\n" for clip in scene_clips]
    concat_file.write_text("".join(concat_lines), encoding="utf-8")

    ass_path = write_ass_captions(captions, work_dir / "captions.ass", width=width, height=height)
    ass_filter = f"ass='{_ffmpeg_escape_filter_path(ass_path)}'"

    if on_progress:
        on_progress(0.35, f"Encoding final H.264 MP4 with karaoke captions -> {output_mp4.name}...")
    print(f"  [Assemble] Encoding final 9:16 MP4 -> {output_mp4}", flush=True)

    temp_out = work_dir / f"_muxed_{output_mp4.name}"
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
        str(temp_out),
    ]
    subprocess.run(cmd, check=True)
    try:
        temp_out.replace(output_mp4)
    except PermissionError:
        shutil.copyfile(temp_out, output_mp4)
    if on_progress:
        on_progress(1.0, f"Exported {output_mp4.name}!")
    return output_mp4
