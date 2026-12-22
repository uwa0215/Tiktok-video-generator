"""Multi-Engine Natural Filipino Voiceover Cast, Tagalog Prosody Shaper, Word Karaoke Timing & Cinema BGM."""

from __future__ import annotations

import asyncio
import base64
import dataclasses
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.parse
import urllib.request
import wave
from pathlib import Path
from typing import Any, Callable, Optional

import edge_tts
import imageio_ffmpeg
import numpy as np

from src.hw_accel import TTS_CACHE_DIR, prune_cache_dir
from src.story_schema import CharacterConfig, SceneConfig, StoryConfig

SAMPLE_RATE = 44100
ProgressCallback = Optional[Callable[[float, str], None]]

# Creatory Voice Catalog: Free Built-in, All 30 Official Google Gemini TTS Voices, ElevenLabs Voices & Own Recording
_GEMINI_VOICE_SPECS: list[tuple[str, str, str, str, str]] = [
    # (voiceName, tone, gender, fallback_rate, fallback_pitch)
    ("Zephyr", "Bright", "female", "+3%", "+2Hz"),
    ("Puck", "Upbeat", "male", "+5%", "+2Hz"),
    ("Charon", "Informative", "male", "+0%", "-2Hz"),
    ("Kore", "Firm", "female", "+0%", "-1Hz"),
    ("Fenrir", "Excitable", "male", "+7%", "+2Hz"),
    ("Leda", "Youthful", "female", "+4%", "+4Hz"),
    ("Orus", "Firm", "male", "-1%", "-3Hz"),
    ("Aoede", "Breezy", "female", "+2%", "+1Hz"),
    ("Callirrhoe", "Easy-going", "female", "+0%", "+0Hz"),
    ("Autonoe", "Bright", "female", "+4%", "+3Hz"),
    ("Enceladus", "Breathy", "male", "-3%", "-2Hz"),
    ("Iapetus", "Clear", "male", "+1%", "+0Hz"),
    ("Umbriel", "Easy-going", "male", "+0%", "-1Hz"),
    ("Algieba", "Smooth", "male", "-1%", "-1Hz"),
    ("Despina", "Smooth", "female", "+0%", "+0Hz"),
    ("Erinome", "Clear", "female", "+1%", "+1Hz"),
    ("Algenib", "Gravelly", "male", "-4%", "-5Hz"),
    ("Rasalgethi", "Informative", "male", "+1%", "-1Hz"),
    ("Laomedeia", "Upbeat", "female", "+5%", "+2Hz"),
    ("Achernar", "Soft", "female", "-2%", "+1Hz"),
    ("Alnilam", "Firm", "male", "+0%", "-2Hz"),
    ("Schedar", "Even", "male", "+0%", "+0Hz"),
    ("Gacrux", "Mature", "female", "-3%", "-3Hz"),
    ("Pulcherrima", "Forward", "female", "+3%", "+1Hz"),
    ("Achird", "Friendly", "male", "+3%", "+1Hz"),
    ("Zubenelgenubi", "Casual", "male", "+2%", "+0Hz"),
    ("Vindemiatrix", "Gentle", "female", "-2%", "+0Hz"),
    ("Sadachbia", "Lively", "male", "+6%", "+2Hz"),
    ("Sadaltager", "Knowledgeable", "male", "-1%", "-2Hz"),
    ("Sulafat", "Warm", "female", "+0%", "-1Hz"),
]

_ELEVENLABS_VOICE_SPECS: list[tuple[str, str, str, str, str]] = [
    # (id, display_name, tone, gender, voice_id)
    ("el-arcel", "Arcel", "Casual Filipino Vlogger", "male", "pNInz6obpgDQGcFmaJgB"),
    ("el-brian", "Brian", "Deep Comforting Narrator", "male", "nPczCjzI2devNBz1zQrb"),
    ("el-adam", "Adam", "Deep Storyteller", "male", "pNInz6obpgDQGcFmaJgB"),
    ("el-rachel", "Rachel", "Calm Narrative", "female", "21m00Tcm4TlvDq8ikWAM"),
    ("el-bella", "Bella", "Expressive Soft", "female", "EXAVITQu4vr4xnSDxMaL"),
    ("el-antoni", "Antoni", "Well-Rounded Male", "male", "ErXwobaYiN019PkySvjV"),
    ("el-josh", "Josh", "Young Deep Narrative", "male", "TxGEqnHWrfWFTfGW9XjX"),
    ("el-george", "George", "Warm Storyteller", "male", "JBFqnCBsd6RMkjVDRZzb"),
    ("el-charlotte", "Charlotte", "Dramatic Female", "female", "XB0fDUnXU5powFXDhCwa"),
    ("el-callum", "Callum", "Intense Thriller", "male", "N2lVS1w4EtoT3dr4eOWO"),
    ("el-lily", "Lily", "Velvety Storyteller", "female", "pFZP5JQG7iQjIQuC4Bku"),
    ("el-daniel", "Daniel", "Authoritative Explainer", "male", "onwK4e9ZLuTAKqWW03F9"),
    ("el-sarah", "Sarah", "Soft Clear Female", "female", "EXAVITQu4vr4xnSDxMaL"),
    ("el-custom", "Custom ElevenLabs ID", "Your Cloned / Library Voice", "male", ""),
]


def _build_creatory_voice_profiles() -> dict[str, dict[str, Any]]:
    profiles: dict[str, dict[str, Any]] = {
        # 1. Free Built-in Creatory Voices (no API key required)
        "creatory-free-tl-male": {
            "id": "creatory-free-tl-male",
            "name": "Tagalog Male",
            "tone": "Free built-in",
            "provider": "free",
            "label": "Free built-in — Tagalog Male",
            "engine": "edge",
            "base_voice": "fil-PH-AngeloNeural",
            "rate": "+2%",
            "pitch": "+0Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 2.2,
            "gender": "male",
        },
        "creatory-free-tl-female": {
            "id": "creatory-free-tl-female",
            "name": "Tagalog Female",
            "tone": "Free built-in",
            "provider": "free",
            "label": "Free built-in — Tagalog Female",
            "engine": "edge",
            "base_voice": "fil-PH-BlessicaNeural",
            "rate": "+2%",
            "pitch": "+0Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 2.0,
            "gender": "female",
        },
        "creatory-free-en-male": {
            "id": "creatory-free-en-male",
            "name": "English Male",
            "tone": "Free built-in",
            "provider": "free",
            "label": "Free built-in — English Male",
            "engine": "edge",
            "base_voice": "en-US-BrianMultilingualNeural",
            "rate": "+2%",
            "pitch": "+0Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 2.1,
            "gender": "male",
        },
        "creatory-free-en-female": {
            "id": "creatory-free-en-female",
            "name": "English Female",
            "tone": "Free built-in",
            "provider": "free",
            "label": "Free built-in — English Female",
            "engine": "edge",
            "base_voice": "en-US-AvaMultilingualNeural",
            "rate": "+2%",
            "pitch": "+0Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 2.0,
            "gender": "female",
        },
        # 2. Own Voice Recording / Audio Upload
        "creatory-own-audio": {
            "id": "creatory-own-audio",
            "name": "Your own audio",
            "tone": "Upload or record mic",
            "provider": "own",
            "label": "Your own audio — Upload or record mic",
            "engine": "human",
            "base_voice": "human",
            "rate": "+0%",
            "pitch": "+0Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 2.0,
            "gender": "male",
        },
    }

    # 3. All 30 Official Google Gemini TTS Voices
    for v_name, tone, gender, fb_rate, fb_pitch in _GEMINI_VOICE_SPECS:
        vid = f"gemini-{v_name.lower()}"
        profiles[vid] = {
            "id": vid,
            "name": v_name,
            "tone": tone,
            "provider": "gemini",
            "label": f"Gemini — {v_name} ({tone}, {gender.title()})",
            "engine": "gemini_tts",
            "base_voice": v_name,
            "fallback_id": "creatory-free-tl-female" if gender == "female" else "creatory-free-tl-male",
            "fallback_en_id": "creatory-free-en-female" if gender == "female" else "creatory-free-en-male",
            "rate": fb_rate,
            "pitch": fb_pitch,
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 1.8 if gender == "female" else 2.2,
            "gender": gender,
        }

    # 4. Creatory ElevenLabs Voices
    for vid, v_name, tone, gender, el_id in _ELEVENLABS_VOICE_SPECS:
        profiles[vid] = {
            "id": vid,
            "name": v_name,
            "tone": tone,
            "provider": "elevenlabs",
            "label": f"ElevenLabs — {v_name} ({tone})",
            "engine": "elevenlabs",
            "base_voice": el_id,
            "fallback_id": "creatory-free-tl-female" if gender == "female" else "creatory-free-tl-male",
            "fallback_en_id": "creatory-free-en-female" if gender == "female" else "creatory-free-en-male",
            "rate": "+2%",
            "pitch": "+0Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 1.6,
            "gender": gender,
        }

    return profiles


CREATORY_VOICE_PROFILES: dict[str, dict[str, Any]] = _build_creatory_voice_profiles()
FILIPINO_VOICE_PROFILES = CREATORY_VOICE_PROFILES


def list_creatory_voices() -> list[dict[str, str]]:
    return [
        {
            "id": p["id"],
            "name": p.get("name", p["id"]),
            "tone": p.get("tone", ""),
            "provider": p.get("provider", "free"),
            "label": p["label"],
            "engine": p["engine"],
            "gender": p["gender"],
        }
        for p in CREATORY_VOICE_PROFILES.values()
    ]


list_filipino_voices = list_creatory_voices


def fetch_elevenlabs_library_voices(api_key: str) -> list[dict[str, str]]:
    """Fetch user's personal & library voices directly from ElevenLabs API."""
    key = (api_key or "").strip()
    if not key:
        return []
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/voices",
        headers={"xi-api-key": key, "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    out: list[dict[str, str]] = []
    for v in data.get("voices") or []:
        labels = v.get("labels") or {}
        desc = labels.get("description") or labels.get("accent") or v.get("category") or "ElevenLabs"
        out.append(
            {
                "voice_id": str(v.get("voice_id", "")),
                "name": str(v.get("name", "Unnamed")),
                "tone": str(desc),
                "gender": str(labels.get("gender", "male")).lower(),
                "preview_url": str(v.get("preview_url") or ""),
            }
        )
    return out


def _resolve_voice_profile(
    voice_id: str,
    gemini_api_key: Optional[str] = None,
    elevenlabs_api_key: Optional[str] = None,
    elevenlabs_voice_id: Optional[str] = None,
    language: str = "tl",
) -> dict[str, Any]:
    # Support dynamic ElevenLabs voice IDs passed as "el-id:<voice_id>"
    if voice_id.startswith("el-id:"):
        raw_el = voice_id.split(":", 1)[1].strip()
        prof = dict(CREATORY_VOICE_PROFILES["el-custom"])
        prof["id"] = voice_id
        prof["base_voice"] = raw_el
    else:
        default_free = "creatory-free-en-male" if language == "en" else "creatory-free-tl-male"
        prof = dict(CREATORY_VOICE_PROFILES.get(voice_id, CREATORY_VOICE_PROFILES[default_free]))

    fb_key = "fallback_en_id" if language == "en" else "fallback_id"
    if prof["engine"] == "gemini_tts":
        active_key = (gemini_api_key or os.environ.get("GEMINI_API_KEY") or "").strip()
        if not active_key:
            fb_id = prof.get(fb_key, "creatory-free-tl-male")
            fb = dict(CREATORY_VOICE_PROFILES[fb_id])
            # Preserve the selected Gemini persona's tonal speed/pitch nuance on built-in fallback
            fb["rate"] = prof.get("rate", fb["rate"])
            fb["pitch"] = prof.get("pitch", fb["pitch"])
            prof = fb
    elif prof["engine"] == "elevenlabs":
        el_key = (elevenlabs_api_key or os.environ.get("ELEVENLABS_API_KEY") or "").strip()
        if elevenlabs_voice_id and elevenlabs_voice_id.strip():
            prof["base_voice"] = elevenlabs_voice_id.strip()
        if not el_key or not prof.get("base_voice"):
            fb_id = prof.get(fb_key, "creatory-free-tl-male")
            prof = dict(CREATORY_VOICE_PROFILES[fb_id])
    return prof


def _naturalize_tagalog_for_tts(text: str) -> str:
    """Convert English numerals/loanwords & stiff punctuation into natural spoken Filipino phrasing."""
    s = text.strip()
    # Natural spoken Tagalog time & number phrases (avoids sudden American-English accent switches)
    replacements = [
        (r"\b6:00\s*PM\b", "alas-sais ng gabi"),
        (r"\b12:00\s*AM\b", "alas-dose ng hatinggabi"),
        (r"\b5:59\s*PM\b", "alas-singko singkwenta'y nuwebe ng hapon"),
        (r"\bPart\s*2\b", "Part Tu"),
        (r"\bPart\s*3\b", "Part Tri"),
        (r"\bI-comment\b", "I-koment"),
        (r"\bi-comment\b", "i-koment"),
        (r"\bcurfew\b", "kerfyu"),
        (r"\bVIP\b", "Vi-Ay-Pi"),
        (r"\b100F\b", "ika-isandaang palapag"),
        (r"\b24\b", "dalawampu't apat"),
    ]
    for pat, rep in replacements:
        s = re.sub(pat, rep, s, flags=re.IGNORECASE)

    # Turn em-dashes and double-hyphens into natural Pinoy storytelling breath pauses
    s = re.sub(r"\s*(?:—|--)\s*", ", ... ", s)
    s = re.sub(r"\.{3,}", " ... ", s)
    # Add natural conversational breath after standalone Tagalog conjunctions (never after -ng linkers!)
    s = re.sub(r"\b(Subalit|Ngunit|Samantala|Gayunpaman)\s+(?![,.])", r"\1, ", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s


def _beat_prosody_multipliers(beat: str, is_quote: bool) -> tuple[float, float]:
    """Keep native vocal formants pure (zero rubberband phase distortion)."""
    return (1.0, 1.0)


@dataclasses.dataclass
class CaptionChunk:
    text: str
    start: float
    end: float
    highlight: bool = False
    words: list[tuple[str, float, float]] = dataclasses.field(default_factory=list)


@dataclasses.dataclass
class AudioBuildResult:
    master_wav: Path
    scene_durations: list[float]
    captions: list[CaptionChunk]
    total_duration: float


def _select_character_voice_spec(
    char_cfg: Optional[CharacterConfig], narrator_prof: dict[str, Any]
) -> dict[str, Any]:
    """Return a clean, artifact-free voice profile dict tailored to a specific cast member."""
    narrator_id = narrator_prof["id"]
    if narrator_prof.get("engine") in ("elevenlabs", "gemini_tts"):
        return dict(narrator_prof)

    is_english = narrator_prof.get("base_voice", "").startswith("en-")
    if is_english:
        is_fem = char_cfg is not None and getattr(char_cfg, "gender", "male") == "female"
        if is_fem:
            return dict(CREATORY_VOICE_PROFILES["creatory-free-en-female"])
        return dict(CREATORY_VOICE_PROFILES["creatory-free-en-male"])

    if char_cfg is None:
        alt_id = "creatory-free-tl-female" if narrator_prof["gender"] == "male" else "creatory-free-tl-male"
        return dict(CREATORY_VOICE_PROFILES[alt_id])

    name_l = char_cfg.name.lower()
    cid_l = char_cfg.id.lower()

    # 1. Young Child
    if char_cfg.scale < 0.88 or any(
        k in cid_l or k in name_l
        for k in ["kid", "tala", "junjun", "toto", "baste", "pipoy", "kulit", "bata"]
    ):
        return {
            "id": "char-child",
            "engine": "edge",
            "base_voice": "fil-PH-BlessicaNeural",
            "rate": "+6%",
            "pitch": "+8Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 1.2,
            "gender": "female",
        }

    # 2. Female Adult / Elder Woman
    is_female = (
        getattr(char_cfg, "gender", "male") == "female"
        or char_cfg.hair_style in ("long", "ponytail", "bun", "twin_buns", "bob")
        or any(
            k in name_l or k in cid_l
            for k in [
                "aling", "lola", "tita", "ma'am", "lara", "bea", "trisha", "nena",
                "minda", "ising", "cheska", "yna", "mika", "nadine", "sofia", "camille",
                "gwen", "kyla", "aira", "bianca", "clarisse", "daniela", "amihan",
                "samantha", "patricia",
            ]
        )
    )
    if is_female:
        if any(k in name_l for k in ["aling", "lola", "tita", "ma'am"]):
            return {
                "id": "char-elder-female",
                "engine": "edge",
                "base_voice": "fil-PH-BlessicaNeural",
                "rate": "-2%",
                "pitch": "-4Hz",
                "rb_tempo": 1.00,
                "rb_pitch": 1.00,
                "chest_db": 2.6,
                "gender": "female",
            }
        return dict(CREATORY_VOICE_PROFILES["creatory-free-tl-female"])

    # 3. Older Male / Elder / Authority
    if any(
        k in name_l or k in cid_l
        for k in ["mang", "lolo", "don ", "kapitan", "mayor", "tito", "kuya", "elder"]
    ):
        return {
            "id": "char-elder-male",
            "engine": "edge",
            "base_voice": "fil-PH-AngeloNeural",
            "rate": "-3%",
            "pitch": "-5Hz",
            "rb_tempo": 1.00,
            "rb_pitch": 1.00,
            "chest_db": 3.4,
            "gender": "male",
        }

    # 4. Young Male Protagonist
    return {
        "id": "char-young-male",
        "engine": "edge",
        "base_voice": "fil-PH-AngeloNeural",
        "rate": "+4%",
        "pitch": "+2Hz",
        "rb_tempo": 1.00,
        "rb_pitch": 1.00,
        "chest_db": 2.2,
        "gender": "male",
    }


def _split_scene_segments(
    sc: SceneConfig,
    cast_map: dict[str, CharacterConfig],
    narrator_prof: dict[str, Any],
) -> list[tuple[str, dict[str, Any], Optional[str]]]:
    """Split scene narration into [(display_text, voice_spec, speaker_char_id_or_None), ...]."""
    text = sc.narration.strip()
    speakers = [c for c in sc.characters if c.speaking]
    if not speakers and sc.characters:
        speakers = [sc.characters[0]]

    t_mult, p_mult = _beat_prosody_multipliers(sc.beat, is_quote=False)
    beat_narrator = dict(narrator_prof)
    beat_narrator["rb_tempo"] = round(narrator_prof["rb_tempo"] * t_mult, 3)
    beat_narrator["rb_pitch"] = round(narrator_prof["rb_pitch"] * p_mult, 3)

    pattern = re.compile(r"(?<![A-Za-z])'([^']{4,})'(?![A-Za-z])|\"([^\"]{4,})\"")
    segments: list[tuple[str, dict[str, Any], Optional[str]]] = []
    last_end = 0
    quote_idx = 0

    for m in pattern.finditer(text):
        before = text[last_end : m.start()].strip()
        if before:
            segments.append((before, beat_narrator, None))
        quote_body = (m.group(1) or m.group(2) or "").strip()
        if quote_body:
            sp_state = speakers[min(quote_idx, len(speakers) - 1)] if speakers else None
            sp_cfg = cast_map.get(sp_state.id) if sp_state else None
            char_spec = _select_character_voice_spec(sp_cfg, narrator_prof)
            segments.append((quote_body, char_spec, sp_state.id if sp_state else None))
            quote_idx += 1
        last_end = m.end()

    tail = text[last_end:].strip()
    if tail:
        segments.append((tail, beat_narrator, None))

    if not segments:
        segments.append((text, beat_narrator, None))
    return segments


def _chunk_text_for_google_tl(text: str, max_chars: int = 175) -> list[str]:
    if len(text) <= max_chars:
        return [text]
    clauses = re.split(r"(?<=[.!?])\s+|(?<=[,;:])\s+", text)
    chunks: list[str] = []
    cur = ""
    for cl in clauses:
        cl = cl.strip()
        if not cl:
            continue
        if not cur:
            cur = cl
        elif len(cur) + 1 + len(cl) <= max_chars:
            cur = f"{cur} {cl}"
        else:
            chunks.append(cur)
            cur = cl
    if cur:
        chunks.append(cur)

    final_chunks: list[str] = []
    for ch in chunks:
        if len(ch) <= max_chars:
            final_chunks.append(ch)
        else:
            words = ch.split()
            buf = ""
            for w in words:
                if not buf:
                    buf = w
                elif len(buf) + 1 + len(w) <= max_chars:
                    buf = f"{buf} {w}"
                else:
                    final_chunks.append(buf)
                    buf = w
            if buf:
                final_chunks.append(buf)
    return final_chunks or [text[:max_chars]]


def _synthesize_google_tl_sync(spoken_text: str, mp3_path: Path) -> None:
    """Fetch pure native Tagalog (tl-PH) speech audio from Google TTS."""
    chunks = _chunk_text_for_google_tl(spoken_text, max_chars=175)
    parts: list[bytes] = []
    for ch in chunks:
        q = urllib.parse.quote(ch)
        url = f"https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=tl&client=tw-ob&q={q}"
        last_err: Optional[Exception] = None
        for attempt in range(3):
            try:
                req = urllib.request.Request(
                    url,
                    headers={
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                    },
                )
                with urllib.request.urlopen(req, timeout=12) as resp:
                    data = resp.read()
                if len(data) > 150:
                    parts.append(data)
                    break
            except Exception as exc:
                last_err = exc
        else:
            raise RuntimeError(f"Google tl-PH TTS failed: {last_err}")
    mp3_path.write_bytes(b"".join(parts))


def _synthesize_gemini_tts_sync(
    spoken_text: str, voice_name: str, api_key: str, wav_raw_path: Path
) -> None:
    """Synthesize ultra-natural human-like storyteller speech via Gemini 2.5 Native Audio TTS with retry."""
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key={api_key.strip()}"
    prompt = (
        "Speak like a real young human storyteller talking intimately into a close podcast microphone "
        "(natural human breaths, conversational rhythm, emotional suspense pauses, zero robotic announcer tone): "
        f"{spoken_text}"
    )
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseModalities": ["AUDIO"],
                "speechConfig": {
                    "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}
                },
            },
        }
    ).encode("utf-8")
    last_err: Optional[Exception] = None
    for attempt in range(2):
        try:
            req = urllib.request.Request(
                url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
            )
            with urllib.request.urlopen(req, timeout=28) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            b64_pcm = body["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
            raw_pcm24k = base64.b64decode(b64_pcm)
            with wave.open(str(wav_raw_path), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(24000)
                wf.writeframes(raw_pcm24k)
            return
        except Exception as exc:
            last_err = exc
            time.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"Gemini TTS failed: {last_err}")


def _synthesize_elevenlabs_sync(
    spoken_text: str, voice_id: str, api_key: str, mp3_path: Path
) -> None:
    """Synthesize ultra-natural studio/cloned human voice via ElevenLabs Multilingual v2 with retry."""
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id.strip()}"
    payload = json.dumps(
        {
            "text": spoken_text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {
                "stability": 0.42,
                "similarity_boost": 0.80,
                "style": 0.35,
                "use_speaker_boost": True,
            },
        }
    ).encode("utf-8")
    last_err: Optional[Exception] = None
    for attempt in range(2):
        try:
            req = urllib.request.Request(
                url,
                data=payload,
                headers={
                    "xi-api-key": api_key.strip(),
                    "Content-Type": "application/json",
                    "Accept": "audio/mpeg",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = resp.read()
            if len(data) < 200:
                raise RuntimeError("ElevenLabs returned empty audio.")
            mp3_path.write_bytes(data)
            return
        except Exception as exc:
            last_err = exc
            time.sleep(0.7 * (attempt + 1))
    raise RuntimeError(f"ElevenLabs TTS failed: {last_err}")


async def _synthesize_edge_tts(
    spoken_text: str, voice: str, rate: str, pitch: str, mp3_path: Path
) -> list[tuple[str, float, float]]:
    """Synthesize Tagalog speech with edge-tts and collect word boundary timings."""
    last_err: Optional[Exception] = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(
                text=spoken_text, voice=voice, rate=rate, pitch=pitch
            )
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


def _master_voice_to_pcm(
    src_audio_path: Path,
    wav_path: Path,
    spec: dict[str, Any],
    is_real_human: bool = False,
    voice_speed: float = 1.0,
    trim_pauses: bool = True,
) -> np.ndarray:
    """Apply transparent studio podcast vocal EQ, Trim & Speed, and leveling."""
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    rb_tempo = float(spec.get("rb_tempo", 1.0))
    rb_pitch = float(spec.get("rb_pitch", 1.0))
    chest_db = float(spec.get("chest_db", 2.2))

    filters: list[str] = []
    if (not is_real_human) and (abs(rb_tempo - 1.0) > 0.005 or abs(rb_pitch - 1.0) > 0.005):
        filters.append(f"rubberband=tempo={rb_tempo:.3f}:pitch={rb_pitch:.3f}:formant=preserved")
    if abs(voice_speed - 1.0) > 0.01:
        sp_clamped = max(0.75, min(1.45, float(voice_speed)))
        filters.append(f"atempo={sp_clamped:.3f}")
    if trim_pauses:
        # Creatory Trim & Speed: shorten dead silences > 0.35s cleanly
        filters.append("silenceremove=stop_periods=-1:stop_duration=0.36:stop_threshold=-42dB")
    filters.append("highpass=f=75")
    if is_real_human:
        # Clean podcast broadcast chain for real human mic recordings (warm, clear, studio presence!)
        filters.extend([
            "afftdn=nf=-26",
            f"equalizer=f=165:width_type=o:width=1.2:g={chest_db:.1f}",
            "equalizer=f=3100:width_type=o:width=1.1:g=1.8",
            "equalizer=f=7800:width_type=o:width=1.4:g=1.2",
            "acompressor=threshold=-20dB:ratio=2.8:attack=8:release=120:makeup=2",
        ])
    else:
        filters.extend([
            f"equalizer=f=168:width_type=o:width=1.15:g={chest_db:.1f}",
            "equalizer=f=3250:width_type=o:width=1.0:g=-1.2",
            "equalizer=f=7900:width_type=o:width=1.4:g=1.4",
            "acompressor=threshold=-19dB:ratio=2.2:attack=10:release=140",
        ])
    af = ",".join(filters)
    subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(src_audio_path),
            "-af",
            af,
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
    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0

    # Trim excessive leading/trailing dead air (> 35ms) so sentences & karaoke words lock tightly
    thresh = 0.012 if is_real_human else 0.008
    active = np.where(np.abs(pcm) > thresh)[0]
    if len(active) > 10:
        pad = int(0.045 * SAMPLE_RATE)
        s_idx = max(0, int(active[0]) - pad)
        e_idx = min(len(pcm), int(active[-1]) + pad)
        pcm = pcm[s_idx:e_idx]

    # Normalize per-clip speech loudness cleanly so human recordings match BGM/SFX balance!
    if is_real_human and len(pcm) > 100:
        rms = float(np.sqrt(np.mean(pcm * pcm))) + 1e-6
        gain = min(4.5, 0.16 / rms)
        pcm = np.tanh(pcm * gain) * 0.92
    return pcm


def _align_words_to_human_audio(
    text: str, pcm: np.ndarray, start_offset: float
) -> list[tuple[str, float, float]]:
    """Align narration words to real human speech bursts & pauses using RMS voice-activity energy."""
    words = [w for w in text.strip().split() if w]
    dur = len(pcm) / SAMPLE_RATE
    if not words or dur < 0.15:
        return _estimate_word_timings(text, start_offset, max(0.25, dur))

    # Build 20ms energy envelope to weight voiced speech frames over silent breath pauses
    hop = max(1, int(0.02 * SAMPLE_RATE))
    n_frames = max(1, len(pcm) // hop)
    trimmed = pcm[: n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(trimmed * trimmed, axis=1))
    med = float(np.percentile(rms, 65)) + 1e-5
    voiced = np.clip((rms - med * 0.14) / (med * 0.85), 0.06, 1.0)
    cum = np.cumsum(voiced)
    total_e = float(cum[-1]) if len(cum) else 1.0

    weights: list[float] = []
    for w in words:
        syl = float(_count_tagalog_syllables(w))
        pause_bonus = 1.45 if w[-1:] in ".!?" else (0.85 if w[-1:] in ",;:—" else 0.0)
        weights.append(syl + pause_bonus)
    total_w = sum(weights) or 1.0

    out: list[tuple[str, float, float]] = []
    w_acc = 0.0
    for w, wt in zip(words, weights):
        f0 = float(np.searchsorted(cum, (w_acc / total_w) * total_e)) * (hop / SAMPLE_RATE)
        w_acc += wt
        f1 = float(np.searchsorted(cum, (w_acc / total_w) * total_e)) * (hop / SAMPLE_RATE)
        f1 = max(f0 + 0.09, min(dur, f1))
        out.append((w, start_offset + f0, start_offset + f1))
    return out


def _slice_full_human_audio_to_scenes(
    full_pcm: np.ndarray, scenes: list[SceneConfig]
) -> list[np.ndarray]:
    """Auto-slice one continuous real human voiceover track into per-scene clips at natural pauses."""
    n_scenes = len(scenes)
    if n_scenes <= 1 or len(full_pcm) < SAMPLE_RATE:
        return [full_pcm] * max(1, n_scenes)

    weights = [
        max(3.0, sum(_count_tagalog_syllables(w) for w in sc.narration.split()))
        for sc in scenes
    ]
    total_w = sum(weights) or 1.0
    total_len = len(full_pcm)

    # 30ms smoothed RMS envelope to locate quietest breath boundary near proportional cut point
    win = max(1, int(0.03 * SAMPLE_RATE))
    n_bins = max(1, total_len // win)
    env = np.sqrt(np.mean(full_pcm[: n_bins * win].reshape(n_bins, win) ** 2, axis=1))

    cuts = [0]
    acc = 0.0
    for i in range(n_scenes - 1):
        acc += weights[i]
        target_bin = int((acc / total_w) * n_bins)
        search_rad = max(8, int(n_bins / n_scenes * 0.42))
        lo = max(cuts[-1] // win + 4, target_bin - search_rad)
        hi = min(n_bins - 4, target_bin + search_rad)
        if hi > lo:
            best_bin = lo + int(np.argmin(env[lo:hi]))
        else:
            best_bin = max(cuts[-1] // win + 2, min(n_bins - 2, target_bin))
        cuts.append(best_bin * win)
    cuts.append(total_len)

    slices: list[np.ndarray] = []
    for i in range(n_scenes):
        chunk = full_pcm[cuts[i] : cuts[i + 1]]
        if len(chunk) < int(0.25 * SAMPLE_RATE):
            chunk = np.zeros(int(0.5 * SAMPLE_RATE), dtype=np.float32)
        slices.append(chunk)
    return slices


async def _synthesize_all_segments_async(
    seg_jobs: list[tuple[str, str, dict[str, Any], Path]],
    gemini_api_key: Optional[str] = None,
    elevenlabs_api_key: Optional[str] = None,
    on_progress: ProgressCallback = None,
) -> dict[str, list[tuple[str, float, float]]]:
    sem = asyncio.Semaphore(4)
    results: dict[str, list[tuple[str, float, float]]] = {}
    done_count = 0
    total = len(seg_jobs)
    active_key = (gemini_api_key or os.environ.get("GEMINI_API_KEY") or "").strip()
    active_el_key = (elevenlabs_api_key or os.environ.get("ELEVENLABS_API_KEY") or "").strip()

    TTS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cached_hits = 0

    def _tts_cache_key(eng: str, sp: dict[str, Any], text_val: str) -> str:
        raw = f"{eng}|{sp.get('base_voice','')}|{sp.get('rate','')}|{sp.get('pitch','')}|{text_val}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]

    async def _worker(key: str, display_txt: str, spec: dict[str, Any], raw_path: Path) -> None:
        nonlocal done_count, cached_hits
        is_english = spec.get("base_voice", "").startswith("en-")
        spoken_txt = display_txt.strip() if is_english else _naturalize_tagalog_for_tts(display_txt)
        async with sem:
            engine = spec.get("engine", "edge")
            timings: list[tuple[str, float, float]] = []

            # Fast persistent cache check (reuses unchanged voice lines across edits!)
            ext = raw_path.suffix or (".wav" if engine == "gemini_tts" else ".mp3")
            eff_eng = (
                "elevenlabs" if (engine == "elevenlabs" and active_el_key)
                else "gemini_tts" if (engine == "gemini_tts" and active_key)
                else ("edge" if engine in ("elevenlabs", "gemini_tts") else engine)
            )
            eff_spec = spec if eff_eng == engine else CREATORY_VOICE_PROFILES.get(spec.get("fallback_id", "creatory-free-tl-male"), spec)
            ckey = _tts_cache_key(eff_eng, eff_spec, spoken_txt)
            c_audio = TTS_CACHE_DIR / f"{ckey}{ext}"
            c_meta = TTS_CACHE_DIR / f"{ckey}.json"

            if c_audio.exists() and c_audio.stat().st_size > 200 and raw_path.suffix == c_audio.suffix:
                shutil.copy2(c_audio, raw_path)
                if c_meta.exists():
                    try:
                        timings = [tuple(item) for item in json.loads(c_meta.read_text(encoding="utf-8"))]  # type: ignore[misc]
                    except Exception:
                        timings = []
                cached_hits += 1
            else:
                if engine == "elevenlabs" and active_el_key:
                    try:
                        await asyncio.to_thread(
                            _synthesize_elevenlabs_sync,
                            spoken_txt,
                            spec["base_voice"],
                            active_el_key,
                            raw_path,
                        )
                    except Exception:
                        fb_spec = CREATORY_VOICE_PROFILES[spec.get("fallback_id", "creatory-free-tl-male")]
                        engine = fb_spec["engine"]
                        spec = fb_spec

                if engine == "gemini_tts" and active_key and (not raw_path.exists() or raw_path.stat().st_size < 100):
                    try:
                        await asyncio.to_thread(
                            _synthesize_gemini_tts_sync,
                            spoken_txt,
                            spec["base_voice"],
                            active_key,
                            raw_path,
                        )
                    except Exception:
                        fb_spec = CREATORY_VOICE_PROFILES[spec.get("fallback_id", "creatory-free-tl-male")]
                        engine = fb_spec["engine"]
                        spec = fb_spec

                if engine == "google_tl" and (not raw_path.exists() or raw_path.stat().st_size < 100):
                    try:
                        await asyncio.to_thread(_synthesize_google_tl_sync, spoken_txt, raw_path)
                    except Exception:
                        timings = await _synthesize_edge_tts(
                            spoken_txt, "fil-PH-BlessicaNeural", "+2%", "+0Hz", raw_path
                        )
                elif engine == "edge" and (not raw_path.exists() or raw_path.stat().st_size < 100):
                    timings = await _synthesize_edge_tts(
                        spoken_txt, spec["base_voice"], spec["rate"], spec["pitch"], raw_path
                    )

                if raw_path.exists() and raw_path.stat().st_size > 200:
                    try:
                        fin_key = _tts_cache_key(spec.get("engine", "edge"), spec, spoken_txt)
                        fin_audio = TTS_CACHE_DIR / f"{fin_key}{raw_path.suffix or '.mp3'}"
                        fin_meta = TTS_CACHE_DIR / f"{fin_key}.json"
                        shutil.copy2(raw_path, fin_audio)
                        if timings:
                            fin_meta.write_text(json.dumps(timings), encoding="utf-8")
                    except Exception:
                        pass

            results[key] = timings
            done_count += 1
            if on_progress:
                cache_note = f" ({cached_hits} cached)" if cached_hits else ""
                on_progress(
                    done_count / max(1, total) * 0.78,
                    f"Synthesizing Natural Storyteller Voiceover ({done_count}/{total} segments{cache_note})",
                )

    await asyncio.gather(*(_worker(*job) for job in seg_jobs))
    prune_cache_dir(TTS_CACHE_DIR, max_files=400, extensions=(".wav", ".mp3", ".json"))
    return results


def _count_tagalog_syllables(word: str) -> int:
    clean = re.sub(r"[^A-Za-zÁÉÍÓÚáéíóúÀÈÌÒÙàèìòùÂÊÎÔÛâêîôû0-9]", "", word)
    vowels = len(re.findall(r"[aeiouAEIOUáéíóúàèìòùâêîôû]", clean))
    if clean.lower() in ("ng", "mga"):
        return 1 if clean.lower() == "ng" else 2
    return max(1, vowels)


def _estimate_word_timings(
    text: str, start_offset: float, duration: float
) -> list[tuple[str, float, float]]:
    """Syllable-timed Tagalog word alignment (Tagalog syllables carry uniform rhythmic weight)."""
    words = [w for w in text.strip().split() if w]
    if not words:
        return []
    weights: list[float] = []
    for w in words:
        syl = float(_count_tagalog_syllables(w))
        pause_bonus = 1.8 if w[-1:] in ".!?" else (1.1 if w[-1:] in ",;:—" else 0.0)
        weights.append(syl + pause_bonus)

    total_w = sum(weights) or 1.0
    cursor = start_offset
    usable_dur = max(0.22, duration)
    out: list[tuple[str, float, float]] = []
    for w, weight in zip(words, weights):
        dur = (weight / total_w) * usable_dur
        out.append((w, cursor, cursor + dur))
        cursor += dur
    return out


def synthesize_voice_preview(
    voice_id: str,
    sample_text: Optional[str] = None,
    gemini_api_key: Optional[str] = None,
    elevenlabs_api_key: Optional[str] = None,
    elevenlabs_voice_id: Optional[str] = None,
    language: str = "tl",
) -> bytes:
    """Synthesize a quick studio-mastered MP3 audition clip for any Creatory voice."""
    prof = _resolve_voice_profile(
        voice_id,
        gemini_api_key=gemini_api_key,
        elevenlabs_api_key=elevenlabs_api_key,
        elevenlabs_voice_id=elevenlabs_voice_id,
        language=language,
    )
    if prof["engine"] == "human":
        prof = dict(CREATORY_VOICE_PROFILES["creatory-free-en-male" if language == "en" else "creatory-free-tl-male"])

    is_english = language == "en" or prof.get("base_voice", "").startswith("en-")
    raw_txt = (sample_text or "").strip()
    if is_english:
        if len(raw_txt) < 6:
            raw_txt = (
                "Turn one line into an animated Short. Every voice, shot, and caption timed to the frame."
            )
        else:
            raw_txt = raw_txt[:180]
    else:
        if len(raw_txt) < 6:
            raw_txt = (
                "Sa bayang ito, bawat eksena at bawat salita ay sabay na gumagalaw sa kwento mo."
            )
        else:
            raw_txt = raw_txt[:180]

    with tempfile.TemporaryDirectory() as tmp:
        tdir = Path(tmp)
        ext = ".wav" if prof["engine"] == "gemini_tts" else ".mp3"
        raw_file = tdir / f"raw{ext}"
        master_wav = tdir / "master.wav"
        out_mp3 = tdir / "preview.mp3"

        asyncio.run(
            _synthesize_all_segments_async(
                [("preview", raw_txt, prof, raw_file)],
                gemini_api_key=gemini_api_key,
                elevenlabs_api_key=elevenlabs_api_key,
            )
        )
        _master_voice_to_pcm(raw_file, master_wav, prof)

        ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
        subprocess.run(
            [
                ffmpeg_exe,
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(master_wav),
                "-c:a",
                "libmp3lame",
                "-b:a",
                "160k",
                str(out_mp3),
            ],
            check=True,
        )
        return out_mp3.read_bytes()


def _build_caption_chunks(
    timed_words: list[tuple[str, float, float]],
    is_emphasis_beat: bool,
) -> list[CaptionChunk]:
    """Group word-timed Tagalog narration into 2-3 word karaoke chunks."""
    if not timed_words:
        return []

    chunks: list[CaptionChunk] = []
    buf: list[tuple[str, float, float]] = []

    def flush() -> None:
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
                "delikado",
                "katotohanan",
                "salamin",
            ]
        )
        chunks.append(
            CaptionChunk(
                text=chunk_text,
                start=buf[0][1],
                end=max(buf[-1][2], buf[0][1] + 0.32),
                highlight=highlight,
                words=list(buf),
            )
        )
        buf.clear()

    for item in timed_words:
        buf.append(item)
        ends_clause = item[0][-1:] in ",.!?:;'\""
        if len(buf) >= 3 or (ends_clause and len(buf) >= 2):
            flush()
    flush()
    return chunks


# --- Cinematic Dark-Piano, Warm Cello Strings & Hall Reverb Soundtrack ---

def _apply_hall_reverb(signal: np.ndarray, wet: float = 0.28) -> np.ndarray:
    """Multi-tap feedback hall reverb + gentle warmth low-pass for lush cinema score."""
    n = len(signal)
    wet_buf = np.zeros(n, dtype=np.float32)
    taps = [(int(0.031 * SAMPLE_RATE), 0.42), (int(0.047 * SAMPLE_RATE), 0.34), (int(0.071 * SAMPLE_RATE), 0.26), (int(0.113 * SAMPLE_RATE), 0.18)]
    for delay, gain in taps:
        if delay < n:
            wet_buf[delay:] += signal[:-delay] * gain
    # Second reflection pass
    d2 = int(0.089 * SAMPLE_RATE)
    if d2 < n:
        wet_buf[d2:] += wet_buf[:-d2] * 0.32
    # Warmth low-pass filter on reverb tail
    kernel = np.ones(12, dtype=np.float32) / 12.0
    wet_smooth = np.convolve(wet_buf, kernel, mode="same")
    return signal * (1.0 - wet) + wet_smooth * wet


def _piano_note(freq: float, dur_sec: float, velocity: float = 0.7) -> np.ndarray:
    """Synthesize a warm acoustic felt-piano note with string harmonics and hammer transient."""
    n = int(dur_sec * SAMPLE_RATE)
    t = np.arange(n, dtype=np.float32) / SAMPLE_RATE
    attack = np.minimum(1.0, t / 0.008)
    tone = np.zeros(n, dtype=np.float32)
    harmonics = [(1, 1.0, 2.1), (2, 0.42, 3.2), (3, 0.18, 4.5), (4, 0.08, 6.0), (5, 0.035, 8.0)]
    for h_num, amp, decay in harmonics:
        inharm_f = freq * h_num * np.sqrt(1.0 + 0.00035 * (h_num ** 2))
        if inharm_f < SAMPLE_RATE * 0.42:
            tone += amp * np.sin(2.0 * np.pi * inharm_f * t) * np.exp(-t * decay)
    # Soft felt-hammer thump
    hammer = 0.08 * np.sin(2.0 * np.pi * 140.0 * t) * np.exp(-t * 65.0)
    return (tone + hammer) * attack * velocity


def _generate_bgm(mood: str, total_duration: float) -> np.ndarray:
    n = int(total_duration * SAMPLE_RATE) + SAMPLE_RATE
    t = np.arange(n, dtype=np.float32) / SAMPLE_RATE
    out = np.zeros(n, dtype=np.float32)

    # Rich 4-chord cinema progressions: [(bass_hz, [arpeggio_notes_hz]), ...]
    if mood == "quirky":
        prog = [
            (130.81, [261.63, 329.63, 392.00, 523.25]),
            (98.00, [246.94, 293.66, 392.00, 493.88]),
            (110.00, [220.00, 261.63, 329.63, 440.00]),
            (87.31, [261.63, 349.23, 440.00, 523.25]),
        ]
        bar_sec = 2.4
    elif mood == "tense":
        prog = [
            (73.42, [293.66, 349.23, 440.00, 466.16]),
            (58.27, [233.08, 293.66, 349.23, 440.00]),
            (65.41, [261.63, 311.13, 392.00, 466.16]),
            (55.00, [220.00, 277.18, 329.63, 415.30]),
        ]
        bar_sec = 2.2
    elif mood == "eerie":
        prog = [
            (55.00, [220.00, 261.63, 329.63, 311.13]),
            (43.65, [174.61, 220.00, 261.63, 329.63]),
            (73.42, [220.00, 293.66, 349.23, 440.00]),
            (41.20, [164.81, 207.65, 246.94, 329.63]),
        ]
        bar_sec = 2.8
    else:  # mysterious
        prog = [
            (65.41, [261.63, 311.13, 392.00, 523.25]),
            (51.91, [207.65, 261.63, 311.13, 415.30]),
            (58.27, [233.08, 293.66, 349.23, 466.16]),
            (49.00, [196.00, 246.94, 293.66, 392.00]),
        ]
        bar_sec = 2.6

    bar_samples = int(bar_sec * SAMPLE_RATE)
    num_bars = (n // bar_samples) + 1

    for b in range(num_bars):
        bass_f, arp = prog[b % len(prog)]
        b0 = b * bar_samples
        if b0 >= n:
            break
        b1 = min(n, b0 + bar_samples)
        bt = np.arange(b1 - b0, dtype=np.float32) / SAMPLE_RATE

        # Warm bowed cello + sub-bass swell
        swell = np.sin(np.pi * np.minimum(1.0, bt / bar_sec)) ** 0.75
        cello = (
            0.20 * np.sin(2.0 * np.pi * bass_f * bt)
            + 0.14 * np.sin(2.0 * np.pi * (bass_f * 2.002) * bt)
            + 0.08 * np.sin(2.0 * np.pi * (bass_f * 3.0) * bt)
        ) * swell
        out[b0:b1] += cello

        # Expressive dark-piano arpeggio notes across the bar
        sub_steps = 4
        step_s = bar_sec / sub_steps
        for k in range(sub_steps):
            note_f = arp[(k + (b % 2)) % len(arp)]
            if (b // 8) % 2 == 1 and k == 3:
                note_f *= 1.5
            ns0 = b0 + int(k * step_s * SAMPLE_RATE)
            if ns0 >= n:
                break
            vel = 0.24 if k == 0 else 0.17
            p_wave = _piano_note(note_f, step_s * 1.65, velocity=vel)
            ns1 = min(n, ns0 + len(p_wave))
            out[ns0:ns1] += p_wave[: ns1 - ns0]

        # Subtle suspense clock-tick pulse on tense/eerie moods
        if mood in ("tense", "eerie"):
            for tick_i in range(4):
                ts0 = b0 + int(tick_i * (bar_sec / 4.0) * SAMPLE_RATE)
                ts1 = min(n, ts0 + int(0.03 * SAMPLE_RATE))
                if ts1 > ts0:
                    tt = np.arange(ts1 - ts0, dtype=np.float32) / SAMPLE_RATE
                    tick_f = 1350.0 if tick_i % 2 == 0 else 1050.0
                    out[ts0:ts1] += 0.05 * np.sin(2.0 * np.pi * tick_f * tt) * np.exp(-tt * 140.0)

    out = _apply_hall_reverb(out, wet=0.34)
    fade = min(int(1.2 * SAMPLE_RATE), n // 4)
    out[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
    out[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return out


def _generate_sfx(kind: str) -> np.ndarray:
    rng = np.random.default_rng(abs(hash(kind)) % 100000)

    if kind == "whoosh":
        dur = 0.44
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        noise = rng.normal(0, 1, t.shape).astype(np.float32)
        filtered = np.convolve(noise, np.ones(24, dtype=np.float32) / 24.0, mode="same")
        env = np.maximum(0.0, np.sin(np.pi * t / dur)) ** 1.8
        return filtered * env * 0.42

    if kind == "vine_boom":
        # Deep cinematic sub-bass impact ("Braam / Sub-drop")
        dur = 1.35
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        freq = 84.0 * np.exp(-t * 2.4) + 31.0
        phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
        env = np.exp(-t * 2.7) * np.minimum(1.0, t * 180.0)
        return np.tanh(np.sin(phase) * 1.9) * env * 0.78

    if kind == "heartbeat":
        dur = 1.35
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        out = np.zeros_like(t)
        for beat_t, amp in [(0.05, 0.72), (0.31, 0.52), (0.78, 0.72), (1.04, 0.52)]:
            dt = np.maximum(0.0, t - beat_t)
            mask = t >= beat_t
            pulse = np.sin(2.0 * np.pi * 52.0 * dt) * np.exp(-dt * 18.0) * amp
            out[mask] += pulse[mask]
        return out

    if kind == "siren_beep":
        dur = 0.8
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        beep = (np.sin(2.0 * np.pi * 740.0 * t) + 0.3 * np.sin(2.0 * np.pi * 1480.0 * t)) * (
            np.sin(2.0 * np.pi * 4.5 * t) > 0
        )
        return beep * np.exp(-t * 1.5) * 0.34

    if kind == "gasp_sting":
        dur = 1.05
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        chord = (
            np.sin(2.0 * np.pi * 523.25 * t)
            + np.sin(2.0 * np.pi * 554.37 * t)
            + np.sin(2.0 * np.pi * 739.99 * t)
        ) / 3.0
        env = np.exp(-t * 3.2) * np.minimum(1.0, t * 90.0)
        return _apply_hall_reverb(chord * env * 0.48, wet=0.45)

    if kind == "thunder":
        dur = 1.8
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        noise = rng.normal(0, 1, t.shape).astype(np.float32)
        crack = np.convolve(noise, np.ones(8, dtype=np.float32) / 8.0, mode="same") * np.exp(-t * 14.0)
        rumble = np.convolve(noise, np.ones(55, dtype=np.float32) / 55.0, mode="same") * np.exp(-t * 1.6)
        return (crack * 0.55 + rumble * 1.05) * np.minimum(1.0, t * 60.0)

    if kind == "chime":
        return _apply_hall_reverb(_piano_note(783.99, 1.1, velocity=0.45), wet=0.4)

    if kind == "riser":
        dur = 1.65
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        freq = 110.0 + (t / dur) ** 2.2 * 440.0
        phase = 2.0 * np.pi * np.cumsum(freq) / SAMPLE_RATE
        env = (t / dur) ** 1.5 * np.minimum(1.0, (dur - t) * 25.0)
        return np.sin(phase) * env * 0.36

    if kind == "clock_toll":
        dur = 1.8
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        bell = (
            np.sin(2.0 * np.pi * 196.0 * t) * np.exp(-t * 1.6)
            + 0.5 * np.sin(2.0 * np.pi * 392.0 * t) * np.exp(-t * 2.4)
            + 0.25 * np.sin(2.0 * np.pi * 587.33 * t) * np.exp(-t * 3.5)
        )
        return _apply_hall_reverb(bell * 0.44, wet=0.4)

    if kind == "footsteps":
        dur = 1.25
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        out = np.zeros_like(t)
        for st in [0.1, 0.44, 0.78, 1.08]:
            dt = np.maximum(0.0, t - st)
            mask = (t >= st) & (t < st + 0.09)
            gravel = rng.normal(0, 0.18, t.shape).astype(np.float32) * np.exp(-dt * 55.0)
            thud = np.sin(2.0 * np.pi * 95.0 * dt) * np.exp(-dt * 42.0) * 0.32
            out[mask] += thud[mask] + gravel[mask]
        return out

    if kind == "vault_open":
        # Heavy metallic hydraulic unlock + low rumbling door slide!
        dur = 2.1
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        clank = np.sin(2.0 * np.pi * 160.0 * t) * np.exp(-t * 14.0) * 0.65
        noise = rng.normal(0, 1, t.shape).astype(np.float32)
        hiss = np.convolve(noise, np.ones(18, dtype=np.float32) / 18.0, mode="same") * np.exp(-np.maximum(0.0, t - 0.35) * 1.4) * (t > 0.3) * 0.45
        rumble = np.sin(2.0 * np.pi * 54.0 * t) * np.maximum(0.0, np.sin(np.pi * np.minimum(1.0, t / dur))) * 0.45
        return _apply_hall_reverb(clank + hiss + rumble, wet=0.35)

    if kind == "typing_clicks":
        # Crisp sci-fi terminal keyboard typing burst!
        dur = 1.2
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        out = np.zeros_like(t)
        for k, st in enumerate([0.08, 0.22, 0.36, 0.52, 0.66, 0.82, 0.98]):
            dt = np.maximum(0.0, t - st)
            mask = (t >= st) & (t < st + 0.04)
            freq = 1450.0 + (k % 3) * 260.0
            out[mask] += np.sin(2.0 * np.pi * freq * dt[mask]) * np.exp(-dt[mask] * 140.0) * 0.38
        return out

    if kind == "red_klaxon":
        # Dramatic Red-Alert Bunker Lockdown alarm siren!
        dur = 1.85
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        sweep = 480.0 + 210.0 * np.sin(2.0 * np.pi * 1.6 * t)
        phase = 2.0 * np.pi * np.cumsum(sweep) / SAMPLE_RATE
        alarm = np.tanh(np.sin(phase) * 1.6) * (0.5 + 0.5 * (np.sin(2.0 * np.pi * 1.6 * t) > -0.2))
        env = np.minimum(1.0, t * 20.0) * np.minimum(1.0, (dur - t) * 12.0)
        return _apply_hall_reverb(alarm * env * 0.42, wet=0.32)

    if kind == "countdown_beep":
        # Tense 3-pulse countdown beeps (10... 9... 8...)!
        dur = 2.4
        t = np.linspace(0, dur, int(dur * SAMPLE_RATE), dtype=np.float32)
        out = np.zeros_like(t)
        for st, f in [(0.1, 880.0), (0.85, 920.0), (1.6, 988.0)]:
            dt = np.maximum(0.0, t - st)
            mask = (t >= st) & (t < st + 0.22)
            out[mask] += np.sin(2.0 * np.pi * f * dt[mask]) * np.exp(-dt[mask] * 12.0) * 0.48
        return _apply_hall_reverb(out, wet=0.28)

    return np.zeros(int(0.2 * SAMPLE_RATE), dtype=np.float32)


def _generate_scene_ambience(location: str, mood: str, dur_sec: float, seed_idx: int = 0) -> np.ndarray:
    """Synthesize subtle real-world environmental ambience per scene (rain, night kuliglig, ocean, bunker hum)."""
    n = max(1, int(round(dur_sec * SAMPLE_RATE)))
    t = np.arange(n, dtype=np.float32) / SAMPLE_RATE
    rng = np.random.default_rng(1000 + seed_idx * 37)
    amb = np.zeros(n, dtype=np.float32)
    is_indoor = location in (
        "house_interior",
        "control_room",
        "underground_vault",
        "school_classroom",
        "luxury_mansion",
        "vault_corridor",
        "monitor_command",
        "abandoned_station",
    )

    if location in ("harbor_pier", "underwater_dome"):
        # Gentle ocean / deep-underwater wave hum
        white = rng.normal(0, 1, n).astype(np.float32)
        wave_env = 0.024 + 0.018 * (0.5 + 0.5 * np.sin(2.0 * np.pi * 0.19 * t + seed_idx))
        amb += np.convolve(white, np.ones(110, dtype=np.float32) / 110.0, mode="same") * wave_env
    elif mood == "storm" and not is_indoor:
        # Realistic pattering rain + wind bed
        white = rng.normal(0, 1, n).astype(np.float32)
        rain_bed = np.convolve(white, np.ones(14, dtype=np.float32) / 14.0, mode="same") * 0.045
        wind = np.convolve(white, np.ones(120, dtype=np.float32) / 120.0, mode="same") * (
            0.035 + 0.015 * np.sin(2.0 * np.pi * 0.22 * t)
        )
        amb += rain_bed + wind
    elif is_indoor:
        if location in ("control_room", "underground_vault", "vault_corridor", "monitor_command"):
            # Subtle subterranean electrical / command server hum
            amb += (0.020 * np.sin(2.0 * np.pi * 60.0 * t) + 0.012 * np.sin(2.0 * np.pi * 120.0 * t))
        else:
            # Warm wooden house room tone + faint wall-clock tick every second
            for sec_i in range(int(dur_sec)):
                i0 = int((sec_i + 0.2) * SAMPLE_RATE)
                i1 = min(n, i0 + int(0.018 * SAMPLE_RATE))
                if i1 > i0:
                    dt = np.arange(i1 - i0, dtype=np.float32) / SAMPLE_RATE
                    f_tick = 1650.0 if sec_i % 2 == 0 else 1320.0
                    amb[i0:i1] += 0.022 * np.sin(2.0 * np.pi * f_tick * dt) * np.exp(-dt * 190.0)
    elif mood in ("night", "eerie", "red_alert"):
        # Authentic Philippine night crickets (kuliglig) + night air
        white = rng.normal(0, 1, n).astype(np.float32)
        breeze = np.convolve(white, np.ones(140, dtype=np.float32) / 140.0, mode="same") * 0.024
        chirp_gate = np.maximum(0.0, np.sin(2.0 * np.pi * 0.65 * t + seed_idx)) ** 4.0
        pulse = np.maximum(0.0, np.sin(2.0 * np.pi * 19.0 * t))
        kuliglig = (
            0.016
            * (np.sin(2.0 * np.pi * 4180.0 * t) + 0.5 * np.sin(2.0 * np.pi * 4235.0 * t))
            * pulse
            * chirp_gate
        )
        amb += breeze + kuliglig
    else:
        # Daytime / golden-hour barrio breeze + occasional distant bird chirp
        white = rng.normal(0, 1, n).astype(np.float32)
        amb += np.convolve(white, np.ones(150, dtype=np.float32) / 150.0, mode="same") * 0.02
        for bt in [1.1, 4.3, 7.2]:
            i0 = int(bt * SAMPLE_RATE)
            i1 = min(n, i0 + int(0.16 * SAMPLE_RATE))
            if i1 > i0:
                dt = np.arange(i1 - i0, dtype=np.float32) / SAMPLE_RATE
                freq_sweep = 2500.0 + 750.0 * np.sin(2.0 * np.pi * 9.0 * dt)
                phase = 2.0 * np.pi * np.cumsum(freq_sweep) / SAMPLE_RATE
                env = np.sin(np.pi * dt / 0.16) ** 1.4
                amb[i0:i1] += 0.018 * np.sin(phase) * env

    fade = min(int(0.15 * SAMPLE_RATE), n // 4)
    if fade > 2:
        amb[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
        amb[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return amb


def build_story_audio(
    story: StoryConfig,
    work_dir: Path,
    voice_override: Optional[str] = None,
    target_duration_override: Optional[float] = None,
    gemini_api_key: Optional[str] = None,
    elevenlabs_api_key: Optional[str] = None,
    elevenlabs_voice_id: Optional[str] = None,
    on_progress: ProgressCallback = None,
) -> AudioBuildResult:
    """Build real human voiceover (recorded/uploaded) OR studio storyteller voice, sync captions & master cinema audio."""
    work_dir.mkdir(parents=True, exist_ok=True)
    narrator_voice_id = voice_override or story.voice
    story_lang = getattr(story, "language", "tl") or "tl"
    voice_speed = float(getattr(story, "voice_speed", 1.0) or 1.0)
    trim_pauses = bool(getattr(story, "trim_pauses", True))
    music_db = float(getattr(story, "music_db", 0.0) or 0.0)
    narrator_prof = _resolve_voice_profile(
        narrator_voice_id,
        gemini_api_key=gemini_api_key,
        elevenlabs_api_key=elevenlabs_api_key,
        elevenlabs_voice_id=elevenlabs_voice_id,
        language=story_lang,
    )
    target_dur = (
        target_duration_override
        if target_duration_override is not None
        else story.target_duration
    )
    cast_map = {c.id: c for c in story.cast}

    # Check for Real Human Voiceover attachments (1 full track OR per-scene recordings!)
    full_human_path: Optional[Path] = None
    if story.custom_voice_audio:
        cand = Path(story.custom_voice_audio)
        if cand.exists() and cand.stat().st_size > 200:
            full_human_path = cand

    scene_human_paths: dict[int, Path] = {}
    for idx, sc in enumerate(story.scenes):
        if sc.voice_audio_path:
            cand = Path(sc.voice_audio_path)
            if cand.exists() and cand.stat().st_size > 200:
                scene_human_paths[idx] = cand

    if narrator_prof["engine"] == "human" and not full_human_path and not scene_human_paths:
        raise RuntimeError(
            "Real Human Voice mode is selected, pero wala pang naka-record o naka-upload na voiceover audio! "
            "I-click ang '⏺️ Record Mic' o '📁 Upload Audio' (o pumili ng ibang voice)."
        )

    fallback_tts_prof = (
        CREATORY_VOICE_PROFILES["creatory-free-en-male"]
        if story_lang == "en"
        else CREATORY_VOICE_PROFILES["creatory-free-tl-male"]
    )
    effective_tts_prof = fallback_tts_prof if narrator_prof["engine"] == "human" else narrator_prof

    # Pre-slice full-story real human track across scenes if attached!
    full_human_slices: Optional[list[np.ndarray]] = None
    if full_human_path is not None:
        if on_progress:
            on_progress(0.25, f"Mastering voiceover ({full_human_path.name}) & timing words...")
        print(f"  [Own Audio] Mastering voiceover -> {full_human_path.name}", flush=True)
        full_wav = work_dir / "human_full_master.wav"
        full_pcm = _master_voice_to_pcm(
            full_human_path,
            full_wav,
            narrator_prof,
            is_real_human=True,
            voice_speed=voice_speed,
            trim_pauses=trim_pauses,
        )
        full_human_slices = _slice_full_human_audio_to_scenes(full_pcm, story.scenes)

    # 1. Plan TTS only for scenes that do NOT have a real human recording/slice
    scene_seg_plans: list[list[tuple[str, str, dict[str, Any], Path, Optional[str]]]] = []
    flat_jobs: list[tuple[str, str, dict[str, Any], Path]] = []

    for idx, sc in enumerate(story.scenes):
        if idx in scene_human_paths or full_human_slices is not None:
            scene_seg_plans.append([])
            continue
        segs = _split_scene_segments(sc, cast_map, effective_tts_prof)
        plan = []
        for s_i, (seg_txt, spec, sp_char_id) in enumerate(segs):
            key = f"{idx:02d}_{s_i:02d}"
            ext = ".wav" if spec.get("engine") == "gemini_tts" else ".mp3"
            raw_path = work_dir / f"seg_{key}{ext}"
            plan.append((key, seg_txt, spec, raw_path, sp_char_id))
            flat_jobs.append((key, seg_txt, spec, raw_path))
        scene_seg_plans.append(plan)

    timings_map: dict[str, list[tuple[str, float, float]]] = {}
    if flat_jobs:
        print(
            f"  [TTS] Synthesizing {len(flat_jobs)} Natural Storyteller segments ({effective_tts_prof['id']}) across {len(story.scenes)} scenes...",
            flush=True,
        )
        try:
            timings_map = asyncio.run(
                _synthesize_all_segments_async(
                    flat_jobs,
                    gemini_api_key=gemini_api_key,
                    elevenlabs_api_key=elevenlabs_api_key,
                    on_progress=on_progress,
                )
            )
        except Exception as exc:
            raise RuntimeError(
                f"Voice synthesis failed: {exc}. Check internet access or attach a real human voice recording."
            ) from exc

    # 2. Master per-scene PCMs (Real Human recordings OR TTS) & compute word/speech timings!
    vo_clips: list[np.ndarray] = []
    scene_rel_words: list[list[tuple[str, float, float]]] = []
    scene_char_spans: list[dict[str, tuple[float, float]]] = []
    scene_durations: list[float] = []
    vo_delays: list[float] = []

    base_delay = 0.16 if (full_human_slices is not None or scene_human_paths) else 0.22
    base_tail = 0.28 if (full_human_slices is not None or scene_human_paths) else 0.42
    pause_samples = int(0.18 * SAMPLE_RATE)
    pause_pcm = np.zeros(pause_samples, dtype=np.float32)

    for idx, (sc, plan) in enumerate(zip(story.scenes, scene_seg_plans)):
        char_spans: dict[str, tuple[float, float]] = {}

        if idx in scene_human_paths:
            h_wav = work_dir / f"human_scene_{idx:02d}_master.wav"
            full_scene_pcm = _master_voice_to_pcm(scene_human_paths[idx], h_wav, narrator_prof, is_real_human=True)
            rel_words = _align_words_to_human_audio(sc.narration, full_scene_pcm, 0.0)
            vo_dur = len(full_scene_pcm) / SAMPLE_RATE
            if any(c.speaking for c in sc.characters):
                sp_id = next(c.id for c in sc.characters if c.speaking)
                char_spans[sp_id] = (0.0, vo_dur)
            min_dur = max(3.2, vo_dur + base_delay + base_tail)
        elif full_human_slices is not None:
            full_scene_pcm = full_human_slices[idx]
            rel_words = _align_words_to_human_audio(sc.narration, full_scene_pcm, 0.0)
            vo_dur = len(full_scene_pcm) / SAMPLE_RATE
            if any(c.speaking for c in sc.characters):
                sp_id = next(c.id for c in sc.characters if c.speaking)
                char_spans[sp_id] = (0.0, vo_dur)
            min_dur = max(2.4, vo_dur + 0.06)
        else:
            parts_pcm: list[np.ndarray] = []
            rel_words = []
            local_cursor = 0.0

            for s_i, (key, seg_txt, spec, raw_path, sp_char_id) in enumerate(plan):
                wav_path = work_dir / f"seg_{key}_master.wav"
                seg_pcm = _master_voice_to_pcm(
                    raw_path,
                    wav_path,
                    spec,
                    voice_speed=voice_speed,
                    trim_pauses=trim_pauses,
                )
                seg_dur = len(seg_pcm) / SAMPLE_RATE

                if s_i > 0:
                    parts_pcm.append(pause_pcm)
                    local_cursor += 0.18

                raw_wt = timings_map.get(key, [])
                display_words = [w for w in seg_txt.strip().split() if w]
                if raw_wt and len(raw_wt) == len(display_words) and raw_wt[-1][2] > 0.1:
                    scale_t = seg_dur / raw_wt[-1][2]
                    for d_word, (_wt, ws, we) in zip(display_words, raw_wt):
                        rel_words.append((d_word, local_cursor + ws * scale_t, local_cursor + we * scale_t))
                else:
                    rel_words.extend(_estimate_word_timings(seg_txt, local_cursor, seg_dur))

                if sp_char_id:
                    q_start = local_cursor
                    q_end = local_cursor + seg_dur
                    prev = char_spans.get(sp_char_id)
                    char_spans[sp_char_id] = (
                        (min(prev[0], q_start), max(prev[1], q_end)) if prev else (q_start, q_end)
                    )

                parts_pcm.append(seg_pcm)
                local_cursor += seg_dur

            full_scene_pcm = np.concatenate(parts_pcm) if parts_pcm else np.zeros(4410, dtype=np.float32)
            vo_dur = len(full_scene_pcm) / SAMPLE_RATE
            min_dur = max(sc.duration, vo_dur + base_delay + base_tail)

        vo_clips.append(full_scene_pcm)
        scene_rel_words.append(rel_words)
        scene_char_spans.append(char_spans)
        scene_durations.append(round(min_dur, 3))
        vo_delays.append(0.02 if full_human_slices is not None else base_delay)

    # 3. Calibrate target duration smoothly (skip artificial padding when synced to a real continuous human track!)
    raw_total = sum(scene_durations)
    if full_human_slices is None and not scene_human_paths and target_dur and target_dur > raw_total and len(scene_durations) > 0:
        shortfall = target_dur - raw_total
        extra_total = min(shortfall, len(scene_durations) * 2.2)
        per_scene_extra = extra_total / len(scene_durations)
        for i in range(len(scene_durations)):
            vo_delays[i] = round(base_delay + per_scene_extra * 0.35, 3)
            scene_durations[i] = round(scene_durations[i] + per_scene_extra, 3)

    # 4. Populate exact per-character `speech_window` ratios onto StoryConfig characters!
    for idx, (sc, c_spans, dur, v_delay) in enumerate(
        zip(story.scenes, scene_char_spans, scene_durations, vo_delays)
    ):
        fallback_span = next(iter(c_spans.values()), None)
        for ch_state in sc.characters:
            if ch_state.speaking and dur > 0.1:
                sp = c_spans.get(ch_state.id, fallback_span)
                if sp is not None:
                    r0 = max(0.0, min(0.98, (v_delay + sp[0]) / dur))
                    r1 = max(r0 + 0.04, min(1.0, (v_delay + sp[1]) / dur))
                    ch_state.speech_window = (round(r0, 3), round(r1, 3))

    total_duration = sum(scene_durations)
    total_samples = int(round(total_duration * SAMPLE_RATE))

    if on_progress:
        on_progress(0.86, f"Mastering multi-voice drama mix, ambience & cinema score ({total_duration:.1f}s)...")

    voice_track = np.zeros(total_samples, dtype=np.float32)
    sfx_track = np.zeros(total_samples, dtype=np.float32)
    amb_track = np.zeros(total_samples, dtype=np.float32)
    captions: list[CaptionChunk] = []

    cursor_sec = 0.0
    for idx, (sc, pcm, rel_words, dur, v_delay) in enumerate(
        zip(story.scenes, vo_clips, scene_rel_words, scene_durations, vo_delays)
    ):
        sc_start = int(round(cursor_sec * SAMPLE_RATE))
        sc_end = min(total_samples, int(round((cursor_sec + dur) * SAMPLE_RATE)))
        if sc_end > sc_start:
            amb_wave = _generate_scene_ambience(sc.location, sc.mood, dur, seed_idx=idx)
            amb_len = min(sc_end - sc_start, len(amb_wave))
            amb_track[sc_start : sc_start + amb_len] += amb_wave[:amb_len]

        start_idx = int(round((cursor_sec + v_delay) * SAMPLE_RATE))
        end_idx = min(total_samples, start_idx + len(pcm))
        if end_idx > start_idx:
            voice_track[start_idx:end_idx] += pcm[: end_idx - start_idx]

        abs_words = [
            (w, cursor_sec + v_delay + ws, cursor_sec + v_delay + we)
            for w, ws, we in rel_words
        ]
        if sc.caption_override:
            abs_words = _estimate_word_timings(
                sc.caption_override, cursor_sec + v_delay, len(pcm) / SAMPLE_RATE
            )

        captions.extend(
            _build_caption_chunks(
                abs_words, is_emphasis_beat=(sc.beat in ("hook", "escalation", "climax"))
            )
        )

        for sfx_i, sfx_kind in enumerate(sc.sfx):
            sfx_wave = _generate_sfx(sfx_kind)
            sfx_offset = cursor_sec + (0.04 if sfx_i == 0 else 0.55 * sfx_i)
            s0 = int(round(sfx_offset * SAMPLE_RATE))
            s1 = min(total_samples, s0 + len(sfx_wave))
            if s1 > s0:
                sfx_track[s0:s1] += sfx_wave[: s1 - s0]

        cursor_sec += dur

    vo_peak = float(np.max(np.abs(voice_track))) if len(voice_track) else 1.0
    if vo_peak > 1e-4:
        voice_track = voice_track * (0.88 / vo_peak)

    bgm_track = _generate_bgm(story.bgm_mood, total_duration)[:total_samples]
    music_gain = float(10.0 ** (music_db / 20.0))
    vo_env = np.convolve(
        np.abs(voice_track), np.ones(6615, dtype=np.float32) / 6615.0, mode="same"
    )
    duck = np.where(vo_env > 0.02, 0.21, 0.42).astype(np.float32) * music_gain
    bgm_ducked = bgm_track * duck

    mixed = np.nan_to_num(
        voice_track + bgm_ducked + amb_track + sfx_track * 0.46,
        nan=0.0,
        posinf=1.0,
        neginf=-1.0,
    )
    # Mix toward YouTube/Shorts -14 LUFS loudness target
    rms_mix = float(np.sqrt(np.mean(mixed * mixed))) + 1e-6
    target_rms = 0.20  # ~ -14 dBFS/LUFS equivalent program loudness
    lufs_gain = max(0.65, min(1.85, target_rms / rms_mix))
    mixed = np.tanh(mixed * lufs_gain) * 0.94

    master_wav = work_dir / "master_audio.wav"
    pcm16 = np.clip(mixed * 32767.0, -32768, 32767).astype(np.int16)
    stereo = np.column_stack((pcm16, pcm16)).ravel()
    with wave.open(str(master_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(stereo.tobytes())

    if on_progress:
        on_progress(1.0, f"Master audio ready ({total_duration:.1f}s, {len(captions)} karaoke chunks).")

    return AudioBuildResult(
        master_wav=master_wav,
        scene_durations=scene_durations,
        captions=captions,
        total_duration=total_duration,
    )
