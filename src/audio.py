"""Tagalog TTS voiceover, word timing, procedural BGM & SFX, and 3-minute audio mastering."""

from __future__ import annotations

import asyncio
import dataclasses
import re
import subprocess
import wave
from pathlib import Path
from typing import Callable, Optional

import edge_tts
import imageio_ffmpeg
import numpy as np

from src.story_schema import StoryConfig

SAMPLE_RATE = 44100
ProgressCallback = Optional[Callable[[float, str], None]]


@dataclasses.dataclass
class CaptionChunk:
    text: str
    start: float
    end: float
    highlight: bool = False


@dataclasses.dataclass
class AudioBuildResult:
    master_wav: Path
    scene_durations: list[float]
    captions: list[CaptionChunk]
    total_duration: float


async def _synthesize_edge_tts(
    text: str, voice: str, rate: str, mp3_path: Path
) -> list[tuple[str, float, float]]:
    """Synthesize Tagalog speech with edge-tts and collect word boundary timings."""
    last_err: Optional[Exception] = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate)
            word_timings: list[tuple[str, float, float]] = []
            with open(mp3_path, "wb") as f:
                async for chunk in communicate.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        f.write(chunk["data"])
                    elif ctype == "WordBoundary":
                        start_s = chunk["offset"] / 10_000_000.0
                        dur_s = chunk["duration"] / 10_000_000.0
                        word_timings.append((chunk["text"], start_s, start_s + dur_s))
            if mp3_path.exists() and mp3_path.stat().st_size > 100:
                return word_timings
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(0.6 * (attempt + 1))
    raise RuntimeError(f"edge-tts failed after retries: {last_err}")


async def _synthesize_all_scenes_async(
    scenes_narration: list[tuple[int, str, Path]],
    voice: str,
    rate: str,
    on_progress: ProgressCallback = None,
) -> dict[int, list[tuple[str, float, float]]]:
    """Synthesize multiple Tagalog scenes concurrently with polite concurrency limit."""
    sem = asyncio.Semaphore(4)
    results: dict[int, list[tuple[str, float, float]]] = {}
    done_count = 0
    total = len(scenes_narration)

    async def _worker(idx: int, narration: str, mp3_path: Path) -> None:
        nonlocal done_count
        async with sem:
            timings = await _synthesize_edge_tts(narration, voice, rate, mp3_path)
            results[idx] = timings
            done_count += 1
            if on_progress:
                on_progress(
                    done_count / max(1, total) * 0.78,
                    f"Synthesized Tagalog TTS ({voice}) — Scene {done_count}/{total}",
                )

    await asyncio.gather(*(_worker(i, text, mp3) for i, text, mp3 in scenes_narration))
    return results


def _mp3_to_pcm(mp3_path: Path, wav_path: Path) -> np.ndarray:
    """Decode MP3 to mono float32 PCM at 44100Hz using bundled FFmpeg."""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(mp3_path),
            "-ac",
            "1",
            "-ar",
            str(SAMPLE_RATE),
            "-c:a",
            "pcm_s16le",
            str(wav_path),
        ],
        check=True,
    )
    with wave.open(str(wav_path), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return samples


def _build_caption_chunks(
    text: str,
    word_timings: list[tuple[str, float, float]],
    scene_offset: float,
    vo_delay: float,
    vo_duration: float,
    is_emphasis_beat: bool,
) -> list[CaptionChunk]:
    """Group Tagalog narration into punchy 2-4 word timed caption chunks."""
    words = [w for w in text.strip().split() if w]
    if not words:
        return []

    timed_words: list[tuple[str, float, float]] = []
    if len(word_timings) >= max(2, len(words) // 2):
        for w, s, e in word_timings:
            timed_words.append((w, scene_offset + vo_delay + s, scene_offset + vo_delay + e))
    else:
        weights = [
            max(2, len(re.sub(r"[^\w]", "", w))) + (3 if w[-1:] in ".,!?" else 0)
            for w in words
        ]
        total_w = sum(weights) or 1
        cursor = scene_offset + vo_delay
        for w, weight in zip(words, weights):
            dur = (weight / total_w) * max(0.4, vo_duration)
            timed_words.append((w, cursor, cursor + dur))
            cursor += dur

    chunks: list[CaptionChunk] = []
    buf: list[tuple[str, float, float]] = []

    def flush():
        if not buf:
            return
        chunk_text = " ".join(item[0] for item in buf)
        lower_t = chunk_text.lower()
        highlight = is_emphasis_beat or any(
            k in lower_t
            for k in [
                "bawal",
                "bayang ito",
                "part 2",
                "biglang",
                "alas-sais",
                "red",
                "patakaran",
                "sikreto",
                "hatinggabi",
                "delikado",
                "katotohanan",
            ]
        )
        chunks.append(
            CaptionChunk(
                text=chunk_text,
                start=buf[0][1],
                end=max(buf[-1][2], buf[0][1] + 0.35),
                highlight=highlight,
            )
        )
        buf.clear()

    for item in timed_words:
        buf.append(item)
        ends_clause = item[0][-1:] in ",.!?:;"
        if len(buf) >= 3 or (ends_clause and len(buf) >= 2):
            flush()
    flush()

    return chunks


# --- Procedural BGM & SFX Synthesis (Royalty-Free, Zero External Assets) ---

def _generate_bgm(mood: str, total_duration: float) -> np.ndarray:
    n = int(total_duration * SAMPLE_RATE) + SAMPLE_RATE
    t = np.arange(n, dtype=np.float32) / SAMPLE_RATE
    out = np.zeros(n, dtype=np.float32)

    if mood == "quirky":
        notes = [261.63, 329.63, 392.00, 440.00, 392.00, 329.63, 293.66, 349.23]
        step = 0.34
        pad_freqs = [130.81, 196.00]
    elif mood == "tense":
        notes = [146.83, 146.83, 155.56, 146.83, 130.81, 146.83, 174.61, 164.81]
        step = 0.28
        pad_freqs = [73.42, 110.00]
    elif mood == "eerie":
        notes = [220.00, 233.08, 293.66, 220.00, 196.00, 233.08, 207.65, 174.61]
        step = 0.55
        pad_freqs = [65.41, 98.00, 138.59]
    else:  # mysterious
        notes = [220.00, 261.63, 329.63, 392.00, 329.63, 261.63, 246.94, 293.66]
        step = 0.42
        pad_freqs = [110.00, 164.81]

    for f in pad_freqs:
        out += 0.14 * np.sin(2.0 * np.pi * f * t) * (0.75 + 0.25 * np.sin(2.0 * np.pi * 0.22 * t))

    step_samples = int(step * SAMPLE_RATE)
    num_steps = n // step_samples
    for i in range(num_steps):
        # Subtle octave variation across acts to keep 3-minute BGM dynamic!
        octave_mul = 1.5 if (i // 32) % 3 == 2 else 1.0
        f = notes[i % len(notes)] * octave_mul
        s0 = i * step_samples
        s1 = min(n, s0 + step_samples)
        lt = np.arange(s1 - s0, dtype=np.float32) / SAMPLE_RATE
        env = np.exp(-lt * 6.5) * np.minimum(1.0, lt * 120.0)
        tone = 0.22 * (np.sin(2.0 * np.pi * f * lt) + 0.35 * np.sin(4.0 * np.pi * f * lt))
        out[s0:s1] += tone * env

    fade = min(int(1.0 * SAMPLE_RATE), n // 4)
    out[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
    out[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return out


def _generate_sfx(kind: str) -> np.ndarray:
    rng = np.random.default_rng(abs(hash(kind)) % 100000)

    if kind == "whoosh":
        dur = 0.48
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        noise = rng.normal(0, 1, t.shape).astype(np.float32)
        kernel = np.ones(18, dtype=np.float32) / 18.0
        filtered = np.convolve(noise, kernel, mode="same")
        env = np.maximum(0.0, np.sin(np.pi * t / dur)) ** 1.6
        return filtered * env * 0.55

    if kind == "vine_boom":
        dur = 1.15
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        freq = 92.0 * np.exp(-t * 2.2) + 34.0
        phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
        env = np.exp(-t * 3.1) * np.minimum(1.0, t * 200.0)
        return np.tanh(np.sin(phase) * 2.2) * env * 0.85

    if kind == "heartbeat":
        dur = 1.3
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        out = np.zeros_like(t)
        for beat_t, amp in [(0.05, 0.75), (0.30, 0.55), (0.75, 0.75), (1.00, 0.55)]:
            dt = np.maximum(0.0, t - beat_t)
            mask = t >= beat_t
            pulse = np.sin(2.0 * np.pi * 55.0 * dt) * np.exp(-dt * 18.0) * amp
            out[mask] += pulse[mask]
        return out

    if kind == "siren_beep":
        dur = 0.75
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        beep = np.sin(2.0 * np.pi * 880.0 * t) * (np.sin(2.0 * np.pi * 5.0 * t) > 0)
        env = np.exp(-t * 1.4)
        return beep * env * 0.42

    if kind == "gasp_sting":
        dur = 0.9
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        chord = (
            np.sin(2.0 * np.pi * 587.33 * t)
            + np.sin(2.0 * np.pi * 622.25 * t)
            + np.sin(2.0 * np.pi * 830.61 * t)
        ) / 3.0
        env = np.exp(-t * 3.8) * np.minimum(1.0, t * 140.0)
        return chord * env * 0.55

    if kind == "thunder":
        dur = 1.6
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        noise = rng.normal(0, 1, t.shape).astype(np.float32)
        kernel = np.ones(45, dtype=np.float32) / 45.0
        rumble = np.convolve(noise, kernel, mode="same")
        env = np.exp(-t * 1.8) * np.minimum(1.0, t * 40.0)
        return rumble * env * 1.1

    if kind == "chime":
        dur = 0.85
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        tone = np.sin(2.0 * np.pi * 1046.5 * t) + 0.5 * np.sin(2.0 * np.pi * 1567.98 * t)
        return tone * np.exp(-t * 4.5) * 0.38

    if kind == "riser":
        dur = 1.6
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        freq = 120.0 + (t / dur) ** 2 * 520.0
        phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
        env = (t / dur) ** 1.4 * np.minimum(1.0, (dur - t) * 25.0)
        return np.sin(phase) * env * 0.42

    if kind == "clock_toll":
        dur = 1.5
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        bell = (
            np.sin(2.0 * np.pi * 220.0 * t)
            + 0.55 * np.sin(2.0 * np.pi * 440.0 * t)
            + 0.25 * np.sin(2.0 * np.pi * 659.25 * t)
        )
        return bell * np.exp(-t * 2.1) * 0.45

    if kind == "footsteps":
        dur = 1.2
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        out = np.zeros_like(t)
        for st in [0.1, 0.42, 0.74, 1.04]:
            dt = np.maximum(0.0, t - st)
            mask = (t >= st) & (t < st + 0.08)
            thud = np.sin(2.0 * np.pi * 110.0 * dt) * np.exp(-dt * 45.0) * 0.35
            out[mask] += thud[mask]
        return out

    return np.zeros(int(0.2 * SAMPLE_RATE), dtype=np.float32)


def build_story_audio(
    story: StoryConfig,
    work_dir: Path,
    voice_override: Optional[str] = None,
    target_duration_override: Optional[float] = None,
    on_progress: ProgressCallback = None,
) -> AudioBuildResult:
    """Generate Tagalog TTS concurrently, calibrate ~3-min scene pacing, and master audio."""
    work_dir.mkdir(parents=True, exist_ok=True)
    voice = voice_override or story.voice
    target_dur = (
        target_duration_override
        if target_duration_override is not None
        else story.target_duration
    )

    jobs: list[tuple[int, str, Path]] = []
    for idx, sc in enumerate(story.scenes):
        mp3_path = work_dir / f"scene_{idx:02d}_vo.mp3"
        jobs.append((idx, sc.narration, mp3_path))

    print(f"  [TTS] Synthesizing {len(jobs)} Tagalog scenes concurrently with {voice}...")
    try:
        timings_map = asyncio.run(
            _synthesize_all_scenes_async(jobs, voice, story.voice_rate, on_progress=on_progress)
        )
    except Exception as exc:
        raise RuntimeError(
            f"Tagalog TTS failed with voice '{voice}': {exc}. "
            "Check internet access for edge-tts or see README.md for offline TTS fallbacks."
        ) from exc

    vo_clips: list[np.ndarray] = []
    word_timings_list: list[list[tuple[str, float, float]]] = []
    scene_durations: list[float] = []
    vo_delays: list[float] = []

    base_delay = 0.22
    base_tail = 0.42

    for idx, sc in enumerate(story.scenes):
        mp3_path = work_dir / f"scene_{idx:02d}_vo.mp3"
        wav_path = work_dir / f"scene_{idx:02d}_vo.wav"
        pcm = _mp3_to_pcm(mp3_path, wav_path)
        vo_dur = len(pcm) / SAMPLE_RATE
        min_dur = max(sc.duration, vo_dur + base_delay + base_tail)
        vo_clips.append(pcm)
        word_timings_list.append(timings_map.get(idx, []))
        scene_durations.append(round(min_dur, 3))
        vo_delays.append(base_delay)

    # Calibrate dramatic pacing so 3-minute stories hit target_duration smoothly
    raw_total = sum(scene_durations)
    if target_dur and target_dur > raw_total and len(scene_durations) > 0:
        shortfall = target_dur - raw_total
        # Cap extra breathing pause to at most 2.2s per scene so pacing stays lively
        max_extra = len(scene_durations) * 2.2
        extra_total = min(shortfall, max_extra)
        per_scene_extra = extra_total / len(scene_durations)
        for i in range(len(scene_durations)):
            # Split extra visual beat between intro establish (35%) and outro hold (65%)
            vo_delays[i] = round(base_delay + per_scene_extra * 0.35, 3)
            scene_durations[i] = round(scene_durations[i] + per_scene_extra, 3)

    total_duration = sum(scene_durations)
    total_samples = int(round(total_duration * SAMPLE_RATE))

    if on_progress:
        on_progress(0.86, f"Mixing Tagalog voiceover, {story.bgm_mood} BGM & SFX ({total_duration:.1f}s)...")

    voice_track = np.zeros(total_samples, dtype=np.float32)
    sfx_track = np.zeros(total_samples, dtype=np.float32)
    captions: list[CaptionChunk] = []

    cursor_sec = 0.0
    for idx, (sc, pcm, timings, dur, v_delay) in enumerate(
        zip(story.scenes, vo_clips, word_timings_list, scene_durations, vo_delays)
    ):
        start_idx = int(round((cursor_sec + v_delay) * SAMPLE_RATE))
        end_idx = min(total_samples, start_idx + len(pcm))
        if end_idx > start_idx:
            voice_track[start_idx:end_idx] += pcm[: end_idx - start_idx]

        caption_text = sc.caption_override or sc.narration
        scene_captions = _build_caption_chunks(
            text=caption_text,
            word_timings=timings if not sc.caption_override else [],
            scene_offset=cursor_sec,
            vo_delay=v_delay,
            vo_duration=len(pcm) / SAMPLE_RATE,
            is_emphasis_beat=(sc.beat in ("hook", "escalation", "climax")),
        )
        captions.extend(scene_captions)

        for sfx_i, sfx_kind in enumerate(sc.sfx):
            sfx_wave = _generate_sfx(sfx_kind)
            sfx_offset = cursor_sec + (0.05 if sfx_i == 0 else 0.55 * sfx_i)
            s0 = int(round(sfx_offset * SAMPLE_RATE))
            s1 = min(total_samples, s0 + len(sfx_wave))
            if s1 > s0:
                sfx_track[s0:s1] += sfx_wave[: s1 - s0]

        cursor_sec += dur

    vo_peak = float(np.max(np.abs(voice_track))) if len(voice_track) else 1.0
    if vo_peak > 1e-4:
        voice_track = voice_track * (0.88 / vo_peak)

    bgm_track = _generate_bgm(story.bgm_mood, total_duration)[:total_samples]
    vo_env = np.convolve(np.abs(voice_track), np.ones(4410, dtype=np.float32) / 4410.0, mode="same")
    duck = np.where(vo_env > 0.025, 0.15, 0.30).astype(np.float32)
    bgm_ducked = bgm_track * duck

    mixed = np.nan_to_num(
        voice_track + bgm_ducked + sfx_track * 0.48, nan=0.0, posinf=1.0, neginf=-1.0
    )
    mixed = np.tanh(mixed * 1.05) * 0.94

    master_wav = work_dir / "master_audio.wav"
    pcm16 = np.clip(mixed * 32767.0, -32768, 32767).astype(np.int16)
    stereo = np.column_stack((pcm16, pcm16)).ravel()
    with wave.open(str(master_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(stereo.tobytes())

    if on_progress:
        on_progress(1.0, f"Master audio ready ({total_duration:.1f}s, {len(captions)} captions).")

    return AudioBuildResult(
        master_wav=master_wav,
        scene_durations=scene_durations,
        captions=captions,
        total_duration=total_duration,
    )
