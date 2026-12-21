"""Local JSON persistence for Creatory Studio settings, custom captions, watermark, and characters."""

from __future__ import annotations

import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

import numpy as np
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
FONTS_DIR = DATA_DIR / "fonts"
CHARS_DIR = DATA_DIR / "characters"
SETTINGS_FILE = DATA_DIR / "studio_settings.json"
CHARACTERS_FILE = DATA_DIR / "characters.json"

CREATORY_CAPTION_LOOKS: dict[str, dict[str, Any]] = {
    "style_own": {
        "id": "style_own",
        "label": "Style's own",
        "text_color": "#ffffff",
        "outline_color": "#000000",
        "outline_size": 8,
        "glow": 0,
        "glow_color": "#ffffff",
        "shadow": "soft",
        "shadow_color": "#000000",
    },
    "bold_shadow": {
        "id": "bold_shadow",
        "label": "Bold shadow",
        "text_color": "#ffffff",
        "outline_color": "#000000",
        "outline_size": 9,
        "glow": 0,
        "glow_color": "#000000",
        "shadow": "bold",
        "shadow_color": "#000000",
    },
    "soft_shadow": {
        "id": "soft_shadow",
        "label": "Soft shadow",
        "text_color": "#ffffff",
        "outline_color": "#111114",
        "outline_size": 5,
        "glow": 0,
        "glow_color": "#000000",
        "shadow": "soft",
        "shadow_color": "#000000",
    },
    "clean": {
        "id": "clean",
        "label": "Clean",
        "text_color": "#ffffff",
        "outline_color": "#000000",
        "outline_size": 2,
        "glow": 0,
        "glow_color": "#ffffff",
        "shadow": "none",
        "shadow_color": "#000000",
    },
    "comic": {
        "id": "comic",
        "label": "Comic",
        "text_color": "#ffffff",
        "outline_color": "#000000",
        "outline_size": 11,
        "glow": 0,
        "glow_color": "#000000",
        "shadow": "bold",
        "shadow_color": "#000000",
    },
    "yellow_pop": {
        "id": "yellow_pop",
        "label": "Yellow pop",
        "text_color": "#fde047",
        "outline_color": "#000000",
        "outline_size": 10,
        "glow": 0,
        "glow_color": "#fde047",
        "shadow": "bold",
        "shadow_color": "#000000",
    },
    "soft_glow": {
        "id": "soft_glow",
        "label": "Soft glow",
        "text_color": "#ffffff",
        "outline_color": "#18181b",
        "outline_size": 4,
        "glow": 6,
        "glow_color": "#ffffff",
        "shadow": "none",
        "shadow_color": "#000000",
    },
    "neon_pink": {
        "id": "neon_pink",
        "label": "Neon pink",
        "text_color": "#ff4fd8",
        "outline_color": "#1f0420",
        "outline_size": 7,
        "glow": 7,
        "glow_color": "#ff4fd8",
        "shadow": "none",
        "shadow_color": "#000000",
    },
    "ice_blue": {
        "id": "ice_blue",
        "label": "Ice blue",
        "text_color": "#7dd3fc",
        "outline_color": "#082f49",
        "outline_size": 8,
        "glow": 5,
        "glow_color": "#38bdf8",
        "shadow": "soft",
        "shadow_color": "#000000",
    },
    "fire": {
        "id": "fire",
        "label": "Fire",
        "text_color": "#fb923c",
        "outline_color": "#431407",
        "outline_size": 9,
        "glow": 5,
        "glow_color": "#f97316",
        "shadow": "bold",
        "shadow_color": "#000000",
    },
    "mint": {
        "id": "mint",
        "label": "Mint",
        "text_color": "#7ee2a8",
        "outline_color": "#052e16",
        "outline_size": 8,
        "glow": 4,
        "glow_color": "#4ade80",
        "shadow": "soft",
        "shadow_color": "#000000",
    },
    "red_alert": {
        "id": "red_alert",
        "label": "Red alert",
        "text_color": "#ff4d5e",
        "outline_color": "#260409",
        "outline_size": 9,
        "glow": 5,
        "glow_color": "#ef4444",
        "shadow": "bold",
        "shadow_color": "#000000",
    },
    "gold": {
        "id": "gold",
        "label": "Gold",
        "text_color": "#fbbf24",
        "outline_color": "#291802",
        "outline_size": 9,
        "glow": 4,
        "glow_color": "#f59e0b",
        "shadow": "bold",
        "shadow_color": "#000000",
    },
}

CREATORY_STYLES_CATALOG: list[dict[str, Any]] = [
    {
        "id": "retro_horror_3d",
        "name": "Retro Horror 3D",
        "badge": "NEW",
        "description": "Scary stories that look like an old console horror game: big pixels, cold rooms and one warm glow that is wrong.",
        "languages": "English or Tagalog",
        "genre": "Scary stories and twists",
        "thumb_main": "/static/assets/styles/retro_horror_3d_main.jpg",
        "thumb_alt": "/static/assets/styles/retro_horror_3d_alt.jpg",
    },
    {
        "id": "cinematic_blocks",
        "name": "Cinematic Blocks",
        "badge": "",
        "description": "Toy-like block characters with drawn faces in rich 3D towns.",
        "languages": "English or Tagalog",
        "genre": "Fantasy and 'in this world' stories",
        "thumb_main": "/static/assets/styles/cinematic_blocks_main.jpg",
        "thumb_alt": "/static/assets/styles/cinematic_blocks_alt.jpg",
    },
    {
        "id": "stickman_v2",
        "name": "Stick animation V2",
        "badge": "",
        "description": "Flat 2D stick people with drawn faces in a full 3D world, natural colours.",
        "languages": "English or Tagalog",
        "genre": "Explainers and everyday stories",
        "thumb_main": "/static/assets/styles/stickman_v2_main.jpg",
        "thumb_alt": "/static/assets/styles/stickman_v2_alt.jpg",
    },
    {
        "id": "stickman_v3",
        "name": "Stick animation V3",
        "badge": "NEW",
        "description": "2D ink people with dot faces acting big in packed, bright 3D worlds, with lettered signs.",
        "languages": "English or Tagalog",
        "genre": "Everyday stories and explainers",
        "thumb_main": "/static/assets/styles/stickman_v3_main.jpg",
        "thumb_alt": "/static/assets/styles/stickman_v3_alt.jpg",
    },
    {
        "id": "cinematic_craft",
        "name": "Cinematic Craft",
        "badge": "",
        "description": "Block worlds with pixel textures, block people and cinematic light.",
        "languages": "English or Tagalog",
        "genre": "Facts, history and 'in this world' stories",
        "thumb_main": "/static/assets/styles/cinematic_craft_main.jpg",
        "thumb_alt": "/static/assets/styles/cinematic_craft_alt.jpg",
    },
    {
        "id": "amber_noir_2d",
        "name": "Amber Noir 2D",
        "badge": "",
        "description": "Hand-drawn people who turn like 3D models in a painted world: night to day, lens blur and a new cut every shot.",
        "languages": "English or Tagalog",
        "genre": "Mysteries, twists and quiet stories",
        "thumb_main": "/static/assets/styles/amber_noir_2d_main.jpg",
        "thumb_alt": "/static/assets/styles/amber_noir_2d_alt.jpg",
    },
]

DEFAULT_SETTINGS: dict[str, Any] = {
    "default_style": "cinematic_blocks",
    "default_language": "tl",
    "default_voice": "creatory-free-tl-male",
    "default_format": "9:16",
    "resolution": "1080p",
    "gemini_api_key": "",
    "elevenlabs_api_key": "",
    "elevenlabs_voice_id": "",
    "captions": {
        "enabled": True,
        "look": "style_own",
        "font_name": "",
        "font_file": "",
        "size_pct": 100,
        "place_pct": 76,
        "text_color": "#ffffff",
        "outline_color": "#000000",
        "outline_size": 8,
        "glow": 0,
        "glow_color": "#ffffff",
        "shadow": "soft",
        "shadow_color": "#000000",
    },
    "watermark": {
        "enabled": False,
        "text": "",
        "position": "bottom_right",
        "opacity": 55,
        "size": 28,
    },
}


def _deep_merge(base: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for k, v in patch.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def load_settings() -> dict[str, Any]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    CHARS_DIR.mkdir(parents=True, exist_ok=True)
    if SETTINGS_FILE.exists():
        try:
            saved = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            return _deep_merge(DEFAULT_SETTINGS, saved)
        except Exception:
            pass
    return json.loads(json.dumps(DEFAULT_SETTINGS))


def save_settings(patch: dict[str, Any]) -> dict[str, Any]:
    cur = load_settings()
    merged = _deep_merge(cur, patch)
    SETTINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(merged, indent=2, ensure_ascii=False), encoding="utf-8")
    return merged


def load_characters() -> list[dict[str, Any]]:
    CHARS_DIR.mkdir(parents=True, exist_ok=True)
    if CHARACTERS_FILE.exists():
        try:
            data = json.loads(CHARACTERS_FILE.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return data
        except Exception:
            pass
    return []


def save_characters(chars: list[dict[str, Any]]) -> list[dict[str, Any]]:
    CHARS_DIR.mkdir(parents=True, exist_ok=True)
    CHARACTERS_FILE.write_text(json.dumps(chars, indent=2, ensure_ascii=False), encoding="utf-8")
    return chars


def _rgb_to_hex(rgb: np.ndarray) -> str:
    r, g, b = [int(max(0, min(255, round(float(c))))) for c in rgb[:3]]
    return f"#{r:02x}{g:02x}{b:02x}"


def create_character_from_image(
    name: str,
    style: str,
    notes: str,
    image_bytes: bytes,
    filename: str,
    superpower: str = "none",
    cape: bool = False,
) -> dict[str, Any]:
    """Build a custom Creatory lead character from a dropped picture by sampling hair/shirt/pants colors."""
    CHARS_DIR.mkdir(parents=True, exist_ok=True)
    cid = f"char_{uuid.uuid4().hex[:8]}"
    ext = Path(filename or "ref.png").suffix.lower()
    if ext not in (".png", ".jpg", ".jpeg", ".webp"):
        ext = ".png"
    img_path = CHARS_DIR / f"{cid}{ext}"
    img_path.write_bytes(image_bytes)

    hair_color = "#1d1d1f"
    shirt_color = "#3b82f6"
    pants_color = "#1e293b"
    accent_color = "#f8fafc"
    skin_color = "#f1c27d"
    try:
        im = Image.open(img_path).convert("RGB").resize((96, 128))
        arr = np.asarray(im, dtype=np.float32)
        # Top center band -> hair; mid band -> shirt; lower band -> pants
        top_band = arr[6:28, 28:68].reshape(-1, 3)
        mid_band = arr[52:86, 24:72].reshape(-1, 3)
        bot_band = arr[92:120, 26:70].reshape(-1, 3)
        hair_color = _rgb_to_hex(np.median(top_band, axis=0))
        shirt_color = _rgb_to_hex(np.median(mid_band, axis=0))
        pants_color = _rgb_to_hex(np.median(bot_band, axis=0))
    except Exception:
        pass

    notes_l = (notes or "").lower()
    gender = "female" if any(k in notes_l or k in name.lower() for k in ("tita", "lola", "ate", "mama", "she", "her", "dress", "girl", "woman")) else "male"
    outfit = "superhero" if ("superhero" in notes_l or "hero" in notes_l or superpower not in ("none", "")) else ("mage" if ("mage" in notes_l or "wizard" in notes_l) else ("dress" if "dress" in notes_l else ("hoodie" if "hoodie" in notes_l else ("suit" if "suit" in notes_l else ("apron" if "apron" in notes_l else ("jacket" if "jacket" in notes_l else "casual"))))))
    hair_style = "crown" if "crown" in notes_l else ("beanie" if "beanie" in notes_l else ("bun" if ("bun" in notes_l or "lola" in name.lower()) else ("long" if ("long" in notes_l or gender == "female") else ("cap" if "cap" in notes_l or "hat" in notes_l else "short"))))
    accessory = "satchel" if "satchel" in notes_l else ("scarf" if "scarf" in notes_l else ("backpack" if "backpack" in notes_l or "bag" in notes_l else "none"))
    glasses = "glass" in notes_l or "salamin" in notes_l
    has_cape = cape or ("cape" in notes_l) or (superpower not in ("none", ""))

    record = {
        "id": cid,
        "name": name.strip() or "Custom Lead",
        "style": style or "cinematic_blocks",
        "notes": notes.strip(),
        "image_url": f"/characters-media/{img_path.name}",
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "config": {
            "id": "lead",
            "name": name.strip() or "Custom Lead",
            "species": "human",
            "gender": gender,
            "shirt_color": shirt_color,
            "pants_color": pants_color,
            "accent_color": accent_color,
            "skin_color": "#fcfcfd" if style in ("stickman_v2", "stickman_v3") else skin_color,
            "hair_color": hair_color,
            "hair_style": hair_style,
            "outfit": outfit,
            "accessory": accessory,
            "superpower": superpower if superpower else "none",
            "cape": has_cape,
            "facial_hair": "none",
            "glasses": glasses,
            "is_zombie": False,
            "scale": 1.0,
        },
    }
    chars = load_characters()
    chars.insert(0, record)
    save_characters(chars)
    return record


def delete_character(char_id: str) -> bool:
    chars = load_characters()
    kept = [c for c in chars if c.get("id") != char_id]
    if len(kept) == len(chars):
        return False
    save_characters(kept)
    return True
