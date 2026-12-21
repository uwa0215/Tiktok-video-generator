"""Generate gripping, movie-like 3-minute (20-scene, 6-Act) Tagalog 'Sa Bayang Ito...' storyboards.

Every generated story automatically creates:
- A brand-new protagonist (varied gender, profession, 3D outfit, hairstyle, accessory)
- A fresh cast of Filipino characters avoiding recently used names/looks
- A unique town, biome, palette, and 12-environment location itinerary
- Premise-specific emotional stakes, two-speaker dialogue, loopholes, and cliffhangers
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import re
import urllib.request
from pathlib import Path
from typing import Any, Literal, Optional, get_args

from src.intelligence import (
    VALID_ACCESSORIES,
    VALID_BIOMES,
    VALID_HAIRSTYLES,
    VALID_HOUSE_STYLES,
    VALID_LOCATIONS,
    VALID_OUTFITS,
    VALID_SPECIES,
    build_local_visual_dossier,
    get_animation_quality_guidance,
    learn_from_story,
    research_topic_online,
)
from src.story_schema import (
    ActionType,
    CameraConfig,
    CharacterConfig,
    SceneCharacterState,
    SceneConfig,
    SceneProp,
    StoryConfig,
    TownConfig,
    save_story,
)

VALID_ACTIONS: set[str] = set(get_args(ActionType))

TOWN_NAMES = [
    "San Lorenzo",
    "Villa Esperanza",
    "Sta. Catalina",
    "Monte Verde",
    "Puerto Azul",
    "San Isidro",
    "Bagong Silang",
    "Sta. Monica",
    "Maligaya",
    "San Rafael",
    "Bayan ng Mariposa",
    "San Gabriel",
    "Sta. Elena",
    "Calamba Norte",
]

REGIONAL_PALETTES = [
    ["#e76f51", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#52b788"],
    ["#38bdf8", "#fb7185", "#fde047", "#34d399", "#a78bfa", "#fb923c"],
    ["#d97706", "#b45309", "#0f766e", "#be123c", "#4338ca", "#15803d"],
    ["#ef4444", "#3b82f6", "#eab308", "#10b981", "#8b5cf6", "#f97316"],
    ["#ec4899", "#06b6d4", "#84cc16", "#f59e0b", "#6366f1", "#14b8a6"],
    ["#0284c7", "#0d9488", "#f59e0b", "#e11d48", "#7c3aed", "#65a30d"],
]

# Diverse Protagonist Roster (balanced Female & Male leads with distinct Roblox-Cinema silhouettes!)
PROTAGONIST_ROSTER: list[dict[str, Any]] = [
    {"name": "Rafael", "gender": "male", "honorific": "Kuya", "hair_style": "spiky", "outfit": "jacket", "accessory": "backpack_scarf", "glasses": False, "facial_hair": "none"},
    {"name": "Bianca", "gender": "female", "honorific": "Ate", "hair_style": "twin_buns", "outfit": "uniform", "accessory": "backpack", "glasses": False, "facial_hair": "none"},
    {"name": "Mateo", "gender": "male", "honorific": "Kuya", "hair_style": "cap", "outfit": "hoodie", "accessory": "backpack_scarf", "glasses": False, "facial_hair": "none"},
    {"name": "Clarisse", "gender": "female", "honorific": "Ate", "hair_style": "bob", "outfit": "apron", "accessory": "none", "glasses": True, "facial_hair": "none"},
    {"name": "Amihan", "gender": "female", "honorific": "Ate", "hair_style": "ponytail", "outfit": "jacket", "accessory": "backpack_scarf", "glasses": False, "facial_hair": "none"},
    {"name": "Enzo", "gender": "male", "honorific": "Kuya", "hair_style": "side_part", "outfit": "suit", "accessory": "none", "glasses": True, "facial_hair": "none"},
    {"name": "Daniela", "gender": "female", "honorific": "Ate", "hair_style": "beret", "outfit": "hoodie", "accessory": "backpack", "glasses": False, "facial_hair": "none"},
    {"name": "Gabby", "gender": "male", "honorific": "Kuya", "hair_style": "bandana", "outfit": "vest", "accessory": "scarf", "glasses": False, "facial_hair": "none"},
    {"name": "Patricia", "gender": "female", "honorific": "Ate", "hair_style": "long", "outfit": "dress", "accessory": "scarf", "glasses": True, "facial_hair": "none"},
    {"name": "Marco", "gender": "male", "honorific": "Kuya", "hair_style": "short", "outfit": "jacket", "accessory": "badge", "glasses": False, "facial_hair": "none"},
    {"name": "Samantha", "gender": "female", "honorific": "Ate", "hair_style": "bandana", "outfit": "hoodie", "accessory": "backpack_scarf", "glasses": False, "facial_hair": "none"},
    {"name": "Cedric", "gender": "male", "honorific": "Kuya", "hair_style": "curly", "outfit": "labcoat", "accessory": "none", "glasses": True, "facial_hair": "none"},
]

FRIEND_ROSTER: list[dict[str, Any]] = [
    {"name": "Cheska", "gender": "female", "hair_style": "long", "outfit": "dress", "accessory": "none", "glasses": False},
    {"name": "Nico", "gender": "male", "hair_style": "cap", "outfit": "hoodie", "accessory": "backpack", "glasses": False},
    {"name": "Yna", "gender": "female", "hair_style": "ponytail", "outfit": "jacket", "accessory": "scarf", "glasses": False},
    {"name": "Carlo", "gender": "male", "hair_style": "spiky", "outfit": "casual", "accessory": "none", "glasses": True},
    {"name": "Mika", "gender": "female", "hair_style": "bob", "outfit": "uniform", "accessory": "backpack", "glasses": True},
    {"name": "Dino", "gender": "male", "hair_style": "bandana", "outfit": "jacket", "accessory": "none", "glasses": False},
    {"name": "Sofia", "gender": "female", "hair_style": "beret", "outfit": "dress", "accessory": "scarf", "glasses": False},
    {"name": "Rico", "gender": "male", "hair_style": "curly", "outfit": "vest", "accessory": "none", "glasses": False},
    {"name": "Camille", "gender": "female", "hair_style": "twin_buns", "outfit": "hoodie", "accessory": "none", "glasses": False},
    {"name": "Liam", "gender": "male", "hair_style": "side_part", "outfit": "uniform", "accessory": "none", "glasses": False},
]

ELDER_ROSTER: list[dict[str, Any]] = [
    {"name": "Mang Kardo", "gender": "male", "hair_style": "straw_hat", "outfit": "vest", "accessory": "none", "facial_hair": "mustache", "glasses": False},
    {"name": "Lola Ising", "gender": "female", "hair_style": "bun", "outfit": "dress", "accessory": "scarf", "facial_hair": "none", "glasses": True},
    {"name": "Kapitan Berto", "gender": "male", "hair_style": "cap", "outfit": "uniform", "accessory": "badge", "facial_hair": "mustache", "glasses": False},
    {"name": "Aling Minda", "gender": "female", "hair_style": "bun", "outfit": "apron", "accessory": "none", "facial_hair": "none", "glasses": False},
    {"name": "Lolo Efren", "gender": "male", "hair_style": "short", "outfit": "vest", "accessory": "none", "facial_hair": "beard", "glasses": True},
    {"name": "Ma'am Rosita", "gender": "female", "hair_style": "bob", "outfit": "uniform", "accessory": "scarf", "facial_hair": "none", "glasses": True},
    {"name": "Tito Nestor", "gender": "male", "hair_style": "side_part", "outfit": "jacket", "accessory": "none", "facial_hair": "mustache", "glasses": True},
    {"name": "Tita Lourdes", "gender": "female", "hair_style": "beret", "outfit": "dress", "accessory": "none", "facial_hair": "none", "glasses": False},
]

KID_ROSTER: list[dict[str, Any]] = [
    {"name": "Popoy", "gender": "male", "hair_style": "cap", "outfit": "casual", "accessory": "backpack"},
    {"name": "Nene", "gender": "female", "hair_style": "twin_buns", "outfit": "dress", "accessory": "none"},
    {"name": "Toto", "gender": "male", "hair_style": "short", "outfit": "hoodie", "accessory": "none"},
    {"name": "Mimi", "gender": "female", "hair_style": "ponytail", "outfit": "uniform", "accessory": "backpack"},
    {"name": "Baste", "gender": "male", "hair_style": "curly", "outfit": "casual", "accessory": "scarf"},
    {"name": "Kikay", "gender": "female", "hair_style": "bob", "outfit": "dress", "accessory": "none"},
    {"name": "Lino", "gender": "male", "hair_style": "spiky", "outfit": "uniform", "accessory": "backpack"},
    {"name": "Pipoy", "gender": "male", "hair_style": "bandana", "outfit": "hoodie", "accessory": "none"},
]

# 5 Distinct Regional World Setting Packages (each uses a totally different set of 3D locations!)
WORLD_SETTINGS: list[dict[str, Any]] = [
    {
        "id": "coastal_harbor",
        "biome": "coastal_bay",
        "house_style": "quiet_barrio",
        "cold_open_loc": "harbor_pier",
        "hub_loc": "night_market",
        "stake_loc": "harbor_pier",
        "indoor_loc": "house_interior",
        "clue_loc": "rooftop",
        "kid_loc": "park_bridge",
        "rush_loc": "night_market",
        "sneak_loc": "dark_alley",
        "danger_loc": "harbor_pier",
        "chase_loc": "main_street",
        "loophole_loc": "dark_alley",
        "climax_loc": "harbor_pier",
    },
    {
        "id": "mountain_shrine",
        "biome": "forest_barrio",
        "house_style": "quiet_barrio",
        "cold_open_loc": "forest_shrine",
        "hub_loc": "town_plaza",
        "stake_loc": "forest_shrine",
        "indoor_loc": "house_interior",
        "clue_loc": "school_classroom",
        "kid_loc": "park_bridge",
        "rush_loc": "main_street",
        "sneak_loc": "forest_shrine",
        "danger_loc": "forest_shrine",
        "chase_loc": "dark_alley",
        "loophole_loc": "forest_shrine",
        "climax_loc": "rooftop",
    },
    {
        "id": "heritage_market",
        "biome": "heritage_pueblo",
        "house_style": "dense_street",
        "cold_open_loc": "night_market",
        "hub_loc": "night_market",
        "stake_loc": "school_classroom",
        "indoor_loc": "house_interior",
        "clue_loc": "rooftop",
        "kid_loc": "town_plaza",
        "rush_loc": "night_market",
        "sneak_loc": "dark_alley",
        "danger_loc": "night_market",
        "chase_loc": "main_street",
        "loophole_loc": "dark_alley",
        "climax_loc": "rooftop",
    },
    {
        "id": "metro_academy",
        "biome": "metro_city",
        "house_style": "tiered_wealth",
        "cold_open_loc": "dark_alley",
        "hub_loc": "town_plaza",
        "stake_loc": "school_classroom",
        "indoor_loc": "school_classroom",
        "clue_loc": "rooftop",
        "kid_loc": "park_bridge",
        "rush_loc": "main_street",
        "sneak_loc": "dark_alley",
        "danger_loc": "town_plaza",
        "chase_loc": "main_street",
        "loophole_loc": "dark_alley",
        "climax_loc": "rooftop",
    },
    {
        "id": "valley_river",
        "biome": "mountain_valley",
        "house_style": "colorful_suburb",
        "cold_open_loc": "park_bridge",
        "hub_loc": "town_plaza",
        "stake_loc": "park_bridge",
        "indoor_loc": "house_interior",
        "clue_loc": "forest_shrine",
        "kid_loc": "harbor_pier",
        "rush_loc": "main_street",
        "sneak_loc": "forest_shrine",
        "danger_loc": "park_bridge",
        "chase_loc": "night_market",
        "loophole_loc": "dark_alley",
        "climax_loc": "forest_shrine",
    },
]

SHIRT_COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#db2777", "#0891b2", "#4f46e5", "#ea580c", "#0d9488", "#e11d48", "#15803d"]
ACCENT_COLORS = ["#f8fafc", "#facc15", "#f43f5e", "#38bdf8", "#fb923c", "#1e293b", "#10b981", "#c084fc"]
PANTS_COLORS = ["#1e293b", "#1d3557", "#374151", "#27272a", "#312e81", "#3f3f46", "#451a03"]
SKIN_TONES = ["#f5d0a9", "#f1c27d", "#e8b88a", "#e0ac69", "#d4a373", "#c68642"]
HAIR_COLORS = ["#18181b", "#27140d", "#3d2314", "#1f2937", "#451a03", "#573219"]


def slugify_tagalog(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9\s]+", "", text.lower()).strip()
    words = [w for w in cleaned.split() if len(w) > 1][:5]
    return "_".join(words) or "bagong_bayan"


def _seed_from_text(text: str) -> int:
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    return int(digest[:8], 16) % 99999


def _scan_existing_stories_usage(exclude_slug: Optional[str] = None) -> tuple[set[str], set[str], set[str]]:
    """Inspect stories/*.json so new stories pick fresh protagonists, towns, and biomes."""
    used_leads: set[str] = set()
    used_towns: set[str] = set()
    used_biomes: set[str] = set()
    stories_dir = Path("stories")
    if not stories_dir.exists():
        return used_leads, used_towns, used_biomes
    for p in stories_dir.glob("*.json"):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if exclude_slug and data.get("slug") == exclude_slug:
                continue
            cast = data.get("cast") or []
            if cast:
                used_leads.add(str(cast[0].get("name", "")).strip().lower())
            title = str(data.get("title", ""))
            m = re.search(r"\(([^)]+)\)", title)
            if m:
                used_towns.add(m.group(1).strip().lower())
            biome = str((data.get("town") or {}).get("biome", "")).strip().lower()
            if biome:
                used_biomes.add(biome)
        except Exception:
            continue
    return used_leads, used_towns, used_biomes


def _recent_story_visual_signature(
    exclude_slug: Optional[str] = None,
    limit: int = 3,
) -> tuple[list[str], list[str], list[str]]:
    """Return (recent_biomes, recent_palette_heads, recent_first_locations) from the newest saved stories."""
    recent_biomes: list[str] = []
    recent_palettes: list[str] = []
    recent_locs: list[str] = []
    stories_dir = Path("stories")
    if not stories_dir.exists():
        return recent_biomes, recent_palettes, recent_locs
    files = sorted(stories_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    for p in files:
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if exclude_slug and data.get("slug") == exclude_slug:
                continue
            town = data.get("town") or {}
            b = str(town.get("biome", "")).strip().lower()
            if b:
                recent_biomes.append(b)
            pal = town.get("palette") or []
            if pal and isinstance(pal[0], str):
                recent_palettes.append(pal[0].strip().lower())
            scs = data.get("scenes") or []
            if scs:
                loc0 = str(scs[0].get("location", "")).strip().lower()
                if loc0:
                    recent_locs.append(loc0)
            if len(recent_biomes) >= limit:
                break
        except Exception:
            continue
    return recent_biomes, recent_palettes, recent_locs


def _recent_story_visual_signature(
    exclude_slug: Optional[str] = None,
    limit: int = 3,
) -> tuple[list[str], list[str], list[str]]:
    """Return (recent_biomes, recent_palette_heads, recent_first_locations) from the newest saved stories."""
    recent_biomes: list[str] = []
    recent_palettes: list[str] = []
    recent_locs: list[str] = []
    stories_dir = Path("stories")
    if not stories_dir.exists():
        return recent_biomes, recent_palettes, recent_locs
    files = sorted(stories_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    for p in files:
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if exclude_slug and data.get("slug") == exclude_slug:
                continue
            town = data.get("town") or {}
            b = str(town.get("biome", "")).strip().lower()
            if b:
                recent_biomes.append(b)
            pal = town.get("palette") or []
            if pal and isinstance(pal[0], str):
                recent_palettes.append(pal[0].strip().lower())
            scs = data.get("scenes") or []
            if scs:
                loc0 = str(scs[0].get("location", "")).strip().lower()
                if loc0:
                    recent_locs.append(loc0)
            if len(recent_biomes) >= limit:
                break
        except Exception:
            continue
    return recent_biomes, recent_palettes, recent_locs


def _pick_fresh(pool: list[Any], used_keys: set[str], key_fn, rng: random.Random) -> Any:
    fresh = [item for item in pool if key_fn(item).lower() not in used_keys]
    candidates = fresh if fresh else pool
    return rng.choice(candidates)


def _has_word(text: str, words: list[str]) -> bool:
    """Whole-word boundary regex check so e.g. 'credentials' NEVER triggers 'red'."""
    pat = r"\b(?:" + "|".join(re.escape(w) for w in words) + r")\b"
    return bool(re.search(pat, text, flags=re.IGNORECASE))


def _detect_text_language(text: str, requested_lang: str = "tl") -> str:
    """Detect whether a pasted custom story is predominantly English or Tagalog."""
    en_hits = len(
        re.findall(
            r"\b(?:the|and|his|her|when|from|into|every|with|that|they|wherever|cannot|finally|during|telling|realizing|takes|over|world|life|sister|brother|uncle|office|line|strangers|recognize|video|share)\b",
            text,
            flags=re.IGNORECASE,
        )
    )
    tl_hits = len(
        re.findall(
            r"\b(?:ang|mga|sa|ng|ay|kapag|tuwing|lahat|bawal|isang|nang|dahil|habang|biglang|kanyang|silang|niya|nito|bayan|tao)\b",
            text,
            flags=re.IGNORECASE,
        )
    )
    if en_hits >= 4 and en_hits > tl_hits * 1.35:
        return "en"
    if tl_hits >= 4 and tl_hits > en_hits * 1.35:
        return "tl"
    return "en" if requested_lang == "en" else "tl"


def _is_full_custom_story(raw_text: str) -> bool:
    """Detect when the user pasted a multi-paragraph custom story/script rather than a 1-2 line topic idea."""
    txt = raw_text.strip()
    words = txt.split()
    if len(words) >= 34:
        return True
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n\s*\n+", txt) if len(s.strip().split()) >= 5]
    return len(sents) >= 3


def _is_topic_or_parody_prompt(raw_text: str) -> bool:
    """Detect prompt-style requests (e.g. 'Create me a parody story about PBB issue', 'kwento tungkol sa...')."""
    rl = raw_text.lower().strip()
    return bool(
        re.search(
            r"\b(?:create\s+(?:me\s+)?a|make\s+(?:me\s+)?a|write\s+(?:me\s+)?a|generate\s+a|parody|parady|"
            r"story\s+about|kwento\s+tungkol|gumawa\s+ng\s+kwento|pbb\s+issue|trending\s+na|usap-usapan)\b",
            rl,
        )
    )


def _clean_topic_subject(raw_text: str) -> tuple[str, bool]:
    """Strip meta-instruction prefixes & trailing TikTok filler cleanly so zero broken command text leaks into narration."""
    txt = raw_text.strip()
    is_parody = bool(re.search(r"\b(?:parody|parady|funny|comedy|meme|joke|nakakatawa|kalokohan)\b", txt, flags=re.IGNORECASE))
    cleaned = re.sub(
        r"^(?:please\s+)?(?:create|make|write|generate|give)\s+(?:me\s+)?(?:a\s+)?(?:funny\s+|hilarious\s+)?(?:parody|parady|comedy|viral|trending|short)?\s*(?:story|video|kwento)?\s*(?:related\s+to|about|of|on|for|tungkol\s+sa)?\s*(?:the\s+|a\s+|an\s+)?",
        "",
        txt,
        flags=re.IGNORECASE,
    ).strip()
    cleaned = re.sub(
        r"^(?:sa\s+bayang\s+ito[,\s]+)?(?:ngayong\s+araw[,\s]+)?(?:usap-usapan\s+(?:sa\s+buong\s+bayan|ng\s+lahat)\s+ang\s+(?:trending\s+na\s+)?|gumising\s+ang\s+(?:buong\s+bayan|lahat)\s+dahil\s+sa\s+viral\s+na\s+balitang\s+|everyone\s+(?:can't|cant)\s+stop\s+talking\s+about\s+(?:today's\s+viral\s+trend\s+)?)",
        "",
        cleaned,
        flags=re.IGNORECASE,
    ).strip()
    cleaned = re.split(r"\.\s+(?:isang\s+ordinaryong|one\s+ordinary)", cleaned, maxsplit=1, flags=re.IGNORECASE)[0].strip()
    # Strip trailing TikTok / trend chatter ("the trending in tiktok right now", "viral on tiktok today")
    cleaned = re.sub(
        r"\b(?:the\s+)?(?:trending|viral)\s+(?:in|on)\s+(?:tiktok|social\s+media|youtube|facebook)(?:\s+right\s+now|\s+today|\s+ngayon)?\s*$",
        "",
        cleaned,
        flags=re.IGNORECASE,
    ).strip()
    cleaned = re.sub(r"\b(?:today|right now|ngayon|right\s+now)\s*$", "", cleaned, flags=re.IGNORECASE).strip(" .!?,—-")
    if not cleaned or len(cleaned) < 2:
        cleaned = txt[:60]
    cleaned = re.sub(r"\bpbb\b", "Pinoy Big Brother", cleaned, flags=re.IGNORECASE)
    return cleaned, is_parody


def _detect_story_superpower(text_lower: str) -> tuple[str, str]:
    """Detect hero & rival superpowers from Tagalog/English story keywords."""
    rules = [
        (["lightning", "kidlat", "thunder", "kulog", "electric", "kuryente", "volt", "thor", "storm"], ("lightning", "shadow_aura")),
        (["fire", "apoy", "flame", "magma", "pyro", "burn", "sunog", "inferno", "lava"], ("fire", "ice")),
        (["ice", "yelo", "frost", "snow", "niyebe", "freeze", "frozen", "glacier"], ("ice", "fire")),
        (["telekinesis", "psychic", "mind", "isip", "levitate", "lutang", "gravity", "gravidad"], ("telekinesis", "lightning")),
        (["laser", "beam", "blast", "kamehameha", "energy", "enerhiya", "plasma", "cannon"], ("energy_beam", "shield_dome")),
        (["fly", "flight", "lumipad", "lipad", "superman", "wings", "pakpak", "sky"], ("flight", "lightning")),
        (["time", "oras", "clock", "relo", "chrono", "rewind", "pause"], ("time_freeze", "shadow_aura")),
        (["shield", "barrier", "kalasag", "forcefield", "protect"], ("shield_dome", "energy_beam")),
        (["shadow", "anino", "void", "darkness", "dilim", "curse", "sumpa", "demon", "demonyo"], ("shadow_aura", "golden_aura")),
        (["saviour", "savior", "tagapagligtas", "protector", "defender", "champion", "legend", "warrior", "fighter", "superpower", "super power", "superhero", "super hero", "kapangyarihan", "mahika", "magic", "wizard", "mage", "anime", "saiyan", "chosen", "god", "diyos", "hero", "bayani", "espada", "sword", "portal", "mutant", "power", "monster", "giant", "dragon", "bisaya"], ("lightning", "shadow_aura")),
    ]
    for kws, pair in rules:
        if any(k in text_lower for k in kws):
            return pair
    return ("none", "none")


_POWER_DEFAULT_COLORS: dict[str, str] = {
    "lightning": "#38bdf8",
    "fire": "#f97316",
    "ice": "#67e8f9",
    "telekinesis": "#c084fc",
    "energy_beam": "#22d3ee",
    "flight": "#60a5fa",
    "time_freeze": "#f59e0b",
    "shield_dome": "#34d399",
    "shadow_aura": "#a855f7",
    "golden_aura": "#facc15",
}


def _extract_prompt_lead_and_place(rule_text: str, visual_notes: str = "") -> tuple[Optional[str], Optional[str]]:
    """Extract an explicit protagonist name (e.g. 'Kerwin Noja') and place/homeland (e.g. 'Bisaya') from user prompt."""
    stop_leads = {
        "in this", "sa bayang", "the town", "one day", "this town", "a boy", "a girl", "a man",
        "a woman", "make a", "create a", "write a", "generate a", "the boy", "the girl", "the man",
        "the hero", "every day", "every night", "when the", "what if", "there was", "once upon",
        "sa bayan", "ang bayan", "isang araw", "isang gabi", "sa isang", "bawal ang", "huwag kang",
    }
    stop_single = {
        "The", "This", "That", "When", "Where", "What", "Who", "How", "Why", "One", "Two", "Three",
        "Make", "Create", "Write", "Generate", "Story", "Short", "Video", "Super", "Hero", "Superhero",
        "Saviour", "Savior", "Boy", "Girl", "Man", "Woman", "Kid", "Child", "Town", "City", "World",
        "Bawal", "Huwag", "Isang", "Lahat", "Kapag", "Tuwing", "Ang", "Mga", "Sa", "Ng", "Si",
    }
    lead_name: Optional[str] = None
    for src in (rule_text.strip(), visual_notes.strip()):
        if not src or lead_name:
            break
        # Match "Kerwin Noja ..." or "Si Kerwin Noja ..." (allow mixed-case surname like "Kerwin noja")
        m = re.match(
            r"^(?:si\s+|meet\s+)?([A-Z][a-z]{2,}(?:\s+[A-Za-z][a-z]{2,})?)\b",
            src,
        )
        if m:
            raw_cand = m.group(1).strip()
            parts = raw_cand.split()
            # Drop trailing non-name glue words like "the", "has", "is", "who", "was", "with", "and", "ang", "na"
            glue = {"the", "has", "have", "had", "is", "was", "are", "who", "with", "and", "or", "in", "of", "from", "ang", "na", "sa", "ng", "ay", "at", "can", "will", "gets"}
            while len(parts) > 1 and parts[-1].lower() in glue:
                parts.pop()
            cand = " ".join(p.capitalize() for p in parts)
            if cand.lower() not in stop_leads and parts[0].capitalize() not in stop_single:
                lead_name = cand

    place_name: Optional[str] = None
    place_stop = {"the", "a", "an", "my", "our", "his", "her", "this", "that", "all", "time", "light", "dark", "darkness", "fire", "ice", "lightning", "power", "life", "death", "world", "universe", "earth", "destiny", "shadows", "chaos", "hope"}
    pm = re.search(
        r"\b(?:of|from|in|ng|sa)\s+(?:the\s+)?([A-Z][A-Za-z]{2,}(?:\s+[A-Z][A-Za-z]{2,})?)\b",
        rule_text.strip(),
    )
    if pm:
        raw_place = pm.group(1).strip()
        p_parts = raw_place.split()
        if p_parts and p_parts[0].lower() not in place_stop:
            place_name = " ".join(p.capitalize() if p.isupper() else p for p in p_parts)
    return lead_name, place_name


_COLOR_HEX_MAP: dict[str, tuple[str, str, str]] = {
    "red": ("#dc2626", "pula", "red"),
    "pulang": ("#dc2626", "pula", "red"),
    "crimson": ("#dc2626", "pula", "crimson"),
    "blue": ("#2563eb", "asul", "blue"),
    "asul": ("#2563eb", "asul", "blue"),
    "yellow": ("#facc15", "dilaw", "yellow"),
    "dilaw": ("#facc15", "dilaw", "yellow"),
    "gold": ("#eab308", "ginto", "golden"),
    "golden": ("#eab308", "ginto", "golden"),
    "green": ("#16a34a", "berde", "green"),
    "berde": ("#16a34a", "berde", "green"),
    "berdeng": ("#16a34a", "berde", "green"),
    "purple": ("#9333ea", "ube", "purple"),
    "violet": ("#9333ea", "ube", "violet"),
    "orange": ("#f97316", "kahel", "orange"),
    "pink": ("#ec4899", "rosas", "pink"),
    "black": ("#111827", "itim", "black"),
    "itim": ("#111827", "itim", "black"),
    "white": ("#f8fafc", "puti", "white"),
    "puting": ("#f8fafc", "puti", "white"),
    "cyan": ("#06b6d4", "asul-berde", "cyan"),
    "teal": ("#0d9488", "asul-berde", "teal"),
    "silver": ("#cbd5e1", "pilak", "silver"),
    "gray": ("#64748b", "abo", "gray"),
    "grey": ("#64748b", "abo", "gray"),
    "brown": ("#78350f", "kayumanggi", "brown"),
}


def _parse_what_you_want(
    topic: str,
    what_you_want: str = "",
    story_kind: str = "mystery",
    language: str = "tl",
) -> dict[str, Any]:
    """Deeply parse the user's 'What you want' field into structured story + 3D character directives."""
    w = (what_you_want or "").strip()
    combined = f"{topic} {w}".strip()
    low_w = w.lower()
    low_all = combined.lower()

    out: dict[str, Any] = {
        "has_notes": bool(w),
        "raw": w,
        "hair_color": None,
        "hair_phrase_tl": "",
        "hair_phrase_en": "",
        "shirt_color": None,
        "accent_color": None,
        "outfit": None,
        "outfit_phrase_tl": "",
        "outfit_phrase_en": "",
        "prop_item": None,
        "custom_power_desc": "",
        "power_visual_type": "none",
        "power_color_hint": None,
        "enemy_name": "",
        "enemy_desc": "",
        "enemy_species": "human",
        "enemy_scale": 1.14,
        "enemy_power": "shadow_aura",
        "friend_name": "",
        "twist_text": "",
        "ending_text": "",
        "feel_tone": story_kind or "mystery",
        "extra_beats": [],
    }

    # 1. Hair color + natural phrase
    for kws, hx, tl_c, en_c in [
        (["red hair", "pulang buhok", "crimson hair", "ginger hair", "fiery hair"], "#dc2626", "pulang buhok", "red hair"),
        (["blue hair", "asul na buhok", "cyan hair"], "#2563eb", "asul na buhok", "blue hair"),
        (["blonde", "yellow hair", "gold hair", "golden hair", "dilaw na buhok"], "#facc15", "dilaw na buhok", "golden hair"),
        (["white hair", "silver hair", "puting buhok", "gray hair", "grey hair"], "#f8fafc", "puting buhok", "white hair"),
        (["green hair", "berdeng buhok"], "#16a34a", "berdeng buhok", "green hair"),
        (["purple hair", "violet hair", "ubeng buhok"], "#9333ea", "ubeng buhok", "purple hair"),
        (["pink hair", "rosas na buhok"], "#ec4899", "rosas na buhok", "pink hair"),
        (["orange hair"], "#f97316", "kahel na buhok", "orange hair"),
        (["black hair", "itim na buhok"], "#111827", "itim na buhok", "black hair"),
    ]:
        if any(k in low_all for k in kws):
            out["hair_color"] = hx
            out["hair_phrase_tl"] = tl_c
            out["hair_phrase_en"] = en_c
            break

    # 2. Explicit clothing color + garment (e.g. "yellow basketball jersey", "red hoodie", "black suit")
    color_pat = "|".join(re.escape(k) for k in _COLOR_HEX_MAP.keys())
    garment_m = re.search(
        rf"\b({color_pat})\s+(?:na\s+)?((?:basketball|soccer|football|school|superhero|leather|magic|sports|varsity)\s+)?(jersey|shirt|t-shirt|jacket|hoodie|suit|robe|armor|dress|uniform|vest|coat|labcoat)\b",
        low_all,
    )
    garment_to_outfit = {
        "jersey": "jersey",
        "shirt": "casual",
        "t-shirt": "casual",
        "jacket": "jacket",
        "hoodie": "hoodie",
        "suit": "suit",
        "robe": "mage",
        "armor": "superhero",
        "dress": "dress",
        "uniform": "uniform",
        "vest": "vest",
        "coat": "jacket",
        "labcoat": "labcoat",
    }
    if garment_m:
        col_key = garment_m.group(1).strip()
        qual = (garment_m.group(2) or "").strip()
        garm = garment_m.group(3).strip()
        hx, tl_c, en_c = _COLOR_HEX_MAP[col_key]
        out["shirt_color"] = hx
        out["outfit"] = garment_to_outfit.get(garm, "casual")
        # High-contrast trim color for jerseys/outfits
        out["accent_color"] = "#1d4ed8" if hx in ("#facc15", "#eab308", "#f8fafc", "#f97316") else "#facc15"
        garm_full = f"{qual} {garm}".strip()
        out["outfit_phrase_tl"] = f"{tl_c} na {garm_full}"
        out["outfit_phrase_en"] = f"{en_c} {garm_full}"
    elif "basketball jersey" in low_all or "jersey" in low_all:
        out["outfit"] = "jersey"
        out["outfit_phrase_tl"] = "basketball jersey"
        out["outfit_phrase_en"] = "basketball jersey"

    # 3. Custom Superpower / Weapon / Ability extraction (e.g. "his super power is using basketball")
    pow_patterns = [
        r"(?:his|her|their|the)?\s*super\s*powers?\s+(?:is|are)\s+(?:using\s+|controlling\s+|throwing\s+|shooting\s+|with\s+)?([^.,;\n!?]{2,65})",
        r"(?:his|her|their)?\s*powers?\s+(?:is|are|of)\s+(?:using\s+|controlling\s+)?([^.,;\n!?]{2,65})",
        r"kapangyarihan(?:\s+niya)?\s+(?:ay|na)\s+(?:gamit\s+ang\s+|ang\s+)?([^.,;\n!?]{2,65})",
        r"(?:he|she|they)\s+can\s+(?:control|shoot|throw|summon|use|wield|bend|create|turn into)\s+([^.,;\n!?]{2,60})",
        r"kayang\s+(?:gumamit\s+ng|kontrolin\s+ang|bumato\s+ng|magpalabas\s+ng)\s+([^.,;\n!?]{2,60})",
    ]
    for pat in pow_patterns:
        pm = re.search(pat, w, flags=re.IGNORECASE)
        if pm:
            cand = pm.group(1).strip(" .!?,;:-")
            if len(cand) >= 2:
                out["custom_power_desc"] = cand
                break

    # Map custom power description (or overall prompt) to best 3D VFX + Creatory story-matched 3D hand prop!
    p_low = (out["custom_power_desc"] or low_all).lower()
    if any(k in low_all for k in ("basketball", "dunk", "hoop", "bola ng basketball")):
        out["prop_item"] = "basketball"
        if not out["custom_power_desc"] and any(k in low_all for k in ("super", "power", "saviour", "savior", "hero", "bayani")):
            out["custom_power_desc"] = "basketball"
    elif re.search(r"\b(?:camera|selfie|photographer|photo|picture|litrato|kamera|dslr)\b", low_all):
        out["prop_item"] = "camera"
    elif re.search(r"\b(?:key|susi|pendant|locket|padlock)\b", low_all):
        out["prop_item"] = "key"
    elif re.search(r"\b(?:spoon|kutsara|chef|cooking|lugaw|adobo|sinigang|niluto|luto)\b", low_all):
        out["prop_item"] = "spoon"
    elif re.search(r"\b(?:guitar|gitara|harana|musician|acoustic)\b", low_all):
        out["prop_item"] = "guitar"
    elif re.search(r"\b(?:book|diary|talaarawan|notebook|journal|libro|spellbook)\b", low_all):
        out["prop_item"] = "book"
    if out["custom_power_desc"]:
        det_p, det_r = _detect_story_superpower(p_low)
        if det_p != "none":
            out["power_visual_type"] = det_p
            out["enemy_power"] = det_r
        elif any(k in p_low for k in ("basketball", "ball", "bola", "sun", "solar", "explosion", "punch", "boxing", "karate", "martial")):
            out["power_visual_type"] = "fire"
            out["power_color_hint"] = "#f97316"
            out["enemy_power"] = "shadow_aura"
        elif any(k in p_low for k in ("water", "tubig", "ocean", "wave", "rain", "dagat")):
            out["power_visual_type"] = "ice"
            out["power_color_hint"] = "#38bdf8"
            out["enemy_power"] = "fire"
        elif any(k in p_low for k in ("music", "guitar", "gitara", "song", "sound", "voice", "cards", "magic", "book", "cooking", "spoon", "slipper", "tsinelas")):
            out["power_visual_type"] = "golden_aura"
            out["power_color_hint"] = "#facc15"
            out["enemy_power"] = "shadow_aura"
        elif any(k in p_low for k in ("speed", "fast", "flash", "run", "bilis", "bike", "skateboard", "wind", "hangin")):
            out["power_visual_type"] = "lightning"
            out["power_color_hint"] = "#38bdf8"
            out["enemy_power"] = "shadow_aura"
        else:
            out["power_visual_type"] = "golden_aura"
            out["power_color_hint"] = "#fbbf24"
            out["enemy_power"] = "shadow_aura"
    else:
        det_p, det_r = _detect_story_superpower(low_all)
        out["power_visual_type"] = det_p
        if det_r != "none":
            out["enemy_power"] = det_r

    # 4. Enemy / Villain extraction ("His enemy is a giant robot named Grim", "kalaban niya ay si Marco")
    enemy_patterns = [
        r"(?:his|her|their|the)\s+(?:main\s+)?(?:enemy|villain|rival|nemesis|opponent|boss)\s+(?:is|was|are)\s+(?:a\s+|an\s+|the\s+)?([^.\n!?]{2,85})",
        r"(?:his|her|their|the)\s+(?:main\s+)?(?:enemy|villain|rival|nemesis)\s+named\s+([^.,;\n!?]{2,50})",
        r"(?:ang\s+)?kalaban(?:\s+niya)?\s+(?:ay\s+)?(?:si\s+|ang\s+)?([^.\n!?]{2,85})",
    ]
    for pat in enemy_patterns:
        em = re.search(pat, w, flags=re.IGNORECASE)
        if em:
            edesc = em.group(1).strip(" .!?,;:-")
            if len(edesc) >= 2:
                out["enemy_desc"] = edesc
                # Extract explicit enemy name if present ("... named X", "si X", or capitalized Proper Name)
                nm = re.search(r"(?:named|called|si)\s+([A-Z][A-Za-z0-9]+(?:\s+[A-Z][A-Za-z0-9]*)?)", edesc)
                if nm:
                    out["enemy_name"] = nm.group(1).strip()
                else:
                    pm2 = re.match(r"^([A-Z][a-z]{2,}(?:\s+[A-Z][A-Za-z0-9]*)?)$", edesc)
                    if pm2:
                        out["enemy_name"] = pm2.group(1).strip()
                    else:
                        out["enemy_name"] = " ".join(edesc.split()[:3]).title()
                el = edesc.lower()
                is_giant_mod = any(k in el for k in ("giant", "higante", "titan", "dambuhala", "huge", "colossal"))
                for sp_kw, sp_val, sc_val in [
                    (["robot", "mecha", "cyborg", "android"], "robot", 2.35 if is_giant_mod else 1.28),
                    (["monster", "halimaw", "beast", "dragon"], "monster", 2.25 if is_giant_mod else 1.65),
                    (["demon", "demonyo", "devil"], "demon", 2.15 if is_giant_mod else 1.45),
                    (["giant", "higante", "titan", "dambuhala"], "giant", 2.35),
                    (["alien"], "alien", 1.15),
                    (["ghost", "multo"], "ghost", 1.12),
                    (["shadow", "anino", "dark"], "shadow", 1.25),
                    (["knight", "mandirigma"], "knight", 1.18),
                    (["zombie"], "zombie", 1.12),
                ]:
                    if any(k in el for k in sp_kw):
                        out["enemy_species"] = sp_val
                        out["enemy_scale"] = sc_val
                        break
                ep_det, _ = _detect_story_superpower(el)
                if ep_det != "none":
                    out["enemy_power"] = ep_det
                break

    # 5. Friend / Ally name extraction
    fm = re.search(
        r"(?:his|her|their)\s+(?:best\s+)?(?:friend|sidekick|partner|sister|brother|coach|lola|lolo)\s+(?:is\s+|named\s+)?([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)",
        w,
    )
    if fm:
        out["friend_name"] = fm.group(1).strip()

    # 6. Twist & Ending extraction
    tm = re.search(r"(?:the\s+|plot\s+)?twist\s*(?:is|:)\s*([^.\n!?]+)", w, flags=re.IGNORECASE)
    if tm:
        out["twist_text"] = tm.group(1).strip(" .!?,;:-")
    end_m = re.search(
        r"(?:(?:the\s+)?ending\s*(?:is|:)|in\s+the\s+end\s*[,:]?|at\s+the\s+end\s*[,:]?|sa\s+dulo\s*[,:]?)\s*([^.\n!?]+)",
        w,
        flags=re.IGNORECASE,
    )
    if end_m:
        out["ending_text"] = end_m.group(1).strip(" .!?,;:-")

    # 7. Feel / Tone detection (combining explicit 'What you want' tone words + Kind pill)
    if any(k in low_w for k in ("scary", "horror", "creepy", "terrifying", "nakakatakot", "kilabot")) or story_kind == "scary":
        out["feel_tone"] = "scary"
    elif any(k in low_w for k in ("funny", "comedy", "hilarious", "nakakatawa", "parody", "heartwarming", "touching", "wholesome")):
        out["feel_tone"] = "daily_life"
    elif story_kind == "explainer" or any(k in low_w for k in ("explain", "true story", "facts", "documentary", "history")):
        out["feel_tone"] = "explainer"
    elif story_kind in ("daily_life", "mystery", "scary", "explainer"):
        out["feel_tone"] = story_kind

    # 8. Remaining narrative plot sentences from 'What you want' (exclude pure appearance/stub lines!)
    if w:
        raw_sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", w) if len(s.strip().split()) >= 3]
        for s in raw_sents:
            sl = s.lower().strip(" .!?,;:-")
            if re.match(r"^(?:his|her|the)?\s*(?:enemy|villain|twist|ending)\s*$", sl):
                continue  # Skip unfinished trailing stubs like "His enemy"
            # Skip pure hair/outfit appearance-only sentences (already woven via appearance_phrase!)
            is_pure_appearance = bool(
                re.search(r"\b(?:hair|buhok|jersey|shirt|hoodie|jacket|glasses|cape)\b", sl)
                and not re.search(r"\b(?:power|enemy|villain|twist|ending|saves?|fights?|defeats?|discovers?|finds?|secret|curse|haunted|birthday|spoon|friend|family|town|city|dies?|wins?|loses?)\b", sl)
            )
            is_pure_tone = len(sl.split()) <= 5 and bool(
                re.search(r"\b(?:funny|touching|scary|dark|sad|emotional|epic|wholesome|comedy|horror|mystery|action|sweet|heartwarming)\b", sl)
            ) and not re.search(r"\b(?:who|that|where|when|saves?|finds?|enemy|power|lola|boy|girl|man|woman|hero|town)\b", sl)
            if not is_pure_appearance and not is_pure_tone:
                out["extra_beats"].append(s.rstrip(".") + ".")
    return out


def _apply_explicit_character_traits(story: StoryConfig, rule_text: str, visual_notes: str = "") -> None:
    """Honor explicit user character appearance prompts (e.g. 'red hair', 'yellow basketball jersey', 'glasses', 'cape', 'enemy')."""
    if not story.cast:
        return
    combined = f"{rule_text} {visual_notes}".strip()
    if not combined:
        return
    low = combined.lower()
    lead = next((c for c in story.cast if c.id == "lead"), story.cast[0])
    directives = _parse_what_you_want(rule_text, visual_notes, story_kind=story.story_kind, language=story.language)

    # 1. Explicit Lead Name (extracted from rule_text / visual_notes — never polluted by 'Sa Bayang Ito')
    explicit_lead, _ = _extract_prompt_lead_and_place(rule_text, visual_notes)
    if explicit_lead:
        lead.name = explicit_lead

    # 2. Explicit Hair Color ("red hair", "pulang buhok", "blonde", "white hair", etc.)
    explicit_hair_hex = directives.get("hair_color")
    if explicit_hair_hex:
        lead.hair_color = explicit_hair_hex
        if lead.hair_style in ("none", "cap", "beanie", "straw_hat", "beret", "bandana"):
            lead.hair_style = "spiky"

    # 3. Explicit Clothing Color, Outfit & 3D Prop (e.g. "yellow basketball jersey" + basketball prop!)
    if directives.get("shirt_color"):
        lead.shirt_color = directives["shirt_color"]
    elif explicit_hair_hex == "#dc2626":
        if lead.shirt_color.lower() in ("#dc2626", "#ef4444", "#b91c1c", "#e11d48", "#be123c", "#db2777", "#ea580c", "#d97706"):
            lead.shirt_color = "#1d4ed8"
        lead.accent_color = "#facc15"
    if directives.get("accent_color"):
        lead.accent_color = directives["accent_color"]
    if directives.get("outfit"):
        lead.outfit = directives["outfit"]  # type: ignore[assignment]
        if lead.outfit == "jersey":
            lead.accessory = "none"
    if directives.get("prop_item"):
        lead.prop_item = directives["prop_item"]

    # 4. Hair style & headwear
    for kw, hs in [
        ("long hair", "long"), ("mahabang buhok", "long"), ("curly", "curly"), ("kulot", "curly"),
        ("spiky", "spiky"), ("ponytail", "ponytail"), ("beanie", "beanie"), ("crown", "crown"),
        ("korona", "crown"), ("straw hat", "straw_hat"), ("cap", "cap"), ("beret", "beret"),
        ("bandana", "bandana"), ("bald", "none"), ("kalbo", "none"),
    ]:
        if kw in low:
            lead.hair_style = hs  # type: ignore[assignment]
            break

    # 5. Glasses, Cape, Outfit, Accessory
    if any(k in low for k in ("glasses", "salamin", "eyeglasses")):
        lead.glasses = True
    if any(k in low for k in ("cape", "kapa", "cloak")):
        lead.cape = True
    if any(k in low for k in ("satchel", "sling bag")):
        lead.accessory = "satchel"
    if not directives.get("outfit"):
        for kw, of in [
            ("jersey", "jersey"), ("superhero", "superhero"), ("armor", "superhero"), ("mage", "mage"), ("wizard", "mage"),
            ("robe", "mage"), ("suit", "suit"), ("hoodie", "hoodie"), ("labcoat", "labcoat"), ("dress", "dress"),
        ]:
            if kw in low:
                lead.outfit = of  # type: ignore[assignment]
                break

    # 6. Apply custom Enemy traits directly onto rival/elder character!
    if directives.get("enemy_desc") or directives.get("enemy_name"):
        rival = next((c for c in story.cast if c.id == "elder"), None)
        if rival:
            if directives.get("enemy_name"):
                rival.name = directives["enemy_name"]
            if directives.get("enemy_species") and directives["enemy_species"] != "human":
                rival.species = directives["enemy_species"]  # type: ignore[assignment]
            if directives.get("enemy_scale"):
                rival.scale = float(directives["enemy_scale"])
            if directives.get("enemy_power") and directives["enemy_power"] != "none":
                rival.superpower = directives["enemy_power"]  # type: ignore[assignment]
                rival.power_color = _POWER_DEFAULT_COLORS.get(rival.superpower, "#a855f7")


def _enforce_sa_bayang_ito_and_quality(story: StoryConfig, visual_notes: str = "") -> StoryConfig:
    """Ensure vivid Creatory character traits, superpower choreography, clean spacing, and zero stiff idle scenes."""
    prompt_text = f"{story.rule} {visual_notes}".strip()
    _apply_explicit_character_traits(story, story.rule, visual_notes=visual_notes)

    if story.scenes:
        s0 = story.scenes[0]
        narr = s0.narration.strip()
        if story.language != "en":
            if re.match(r"^in\s+this\s+town[,:\s]+", narr, flags=re.IGNORECASE):
                narr = "Sa bayang ito, " + re.sub(r"^in\s+this\s+town[,:\s]+", "", narr, flags=re.IGNORECASE).strip()
            elif not re.match(r"^sa\s+bayang\s+ito\b", narr, flags=re.IGNORECASE):
                first_word = narr.split()[0] if narr.split() else ""
                if first_word.lower() in ("kilalanin", "meet", "dalawampu't", "ngayong", "gumising", "bago", "habang", "isang", "noong", "everyone", "today"):
                    narr = f"Sa bayang ito, {narr[0].lower()}{narr[1:]}"
                else:
                    narr = f"Sa bayang ito, {narr}"
            s0.narration = narr

    # Auto-detect superpower from USER PROMPT / 'What you want' FIRST so generic words never hijack it!
    directives = _parse_what_you_want(story.rule, visual_notes, story_kind=story.story_kind, language=story.language)
    hero_pow = directives.get("power_visual_type") or "none"
    rival_pow = directives.get("enemy_power") or "shadow_aura"
    if hero_pow == "none":
        hero_pow, rival_pow = _detect_story_superpower(prompt_text.lower())
    if hero_pow == "none":
        narr_sample = " ".join(sc.narration for sc in story.scenes[:6]).lower()
        hero_pow, rival_pow = _detect_story_superpower(narr_sample)
    all_low = (prompt_text + " " + " ".join(sc.narration for sc in story.scenes[:6])).lower()
    has_sword = any(k in all_low for k in ("sword", "espada", "blade", "knight", "katana"))
    explicit_outfit_req = bool(directives.get("outfit")) or any(
        k in prompt_text.lower() for k in ("jersey", "labcoat", "suit", "hoodie", "dress", "mage", "wizard", "robe", "jacket", "shirt")
    )

    if hero_pow != "none" and story.cast:
        lead = next((c for c in story.cast if c.id == "lead"), story.cast[0])
        if lead.superpower == "none" or directives.get("custom_power_desc"):
            lead.superpower = hero_pow  # type: ignore[assignment]
        if directives.get("power_color_hint"):
            lead.power_color = directives["power_color_hint"]
        elif not lead.power_color:
            lead.power_color = _POWER_DEFAULT_COLORS.get(lead.superpower, "#38bdf8")
        # Only add cape automatically if NOT wearing a basketball/sports jersey (unless user asked for cape!)
        if lead.outfit != "jersey" or any(k in prompt_text.lower() for k in ("cape", "kapa", "cloak")):
            lead.cape = True
        if not explicit_outfit_req:
            lead.outfit = "mage" if lead.superpower in ("telekinesis", "time_freeze", "shadow_aura") else "superhero"
        if lead.outfit in ("superhero", "jersey"):
            if not any(k in prompt_text.lower() for k in ("glasses", "salamin", "eyeglasses")):
                lead.glasses = False
            if not any(k in prompt_text.lower() for k in ("scarf", "backpack", "bag", "satchel")):
                lead.accessory = "none"
        if len(story.cast) > 1:
            # Prefer elder as main villain/rival if present, else second cast member
            rival = next((c for c in story.cast if c.id == "elder"), None) or next((c for c in story.cast if c.id != lead.id), None)
            if rival and rival.superpower == "none" and rival_pow != "none":
                rival.superpower = rival_pow  # type: ignore[assignment]
                rival.power_color = _POWER_DEFAULT_COLORS.get(rival_pow, "#a855f7")
                rival.cape = rival_pow in ("shadow_aura", "fire", "lightning", "ice")
                if rival_pow == "shadow_aura":
                    rival.outfit = "mage"
                    rival.shirt_color = "#1e1b4b"
                    rival.accent_color = "#a855f7"

        pow_cycle = [
            "power_charge",
            "guard_counter",
            "aerial_clash",
            "dash_punch_combo",
            "sword_slash" if has_sword else "ground_slam",
            "teleport_blink",
            "power_throw" if (lead.prop_item == "basketball" or lead.superpower in ("fire", "golden_aura")) else "cast_beam",
        ]
        pow_actions = {
            "power_charge", "cast_beam", "levitate_cast", "hero_fly", "ground_slam",
            "sword_slash", "teleport_blink", "summon_shield",
            "dash_punch_combo", "aerial_clash", "power_throw", "guard_counter", "villain_barrage",
        }
        for idx, sc in enumerate(story.scenes):
            has_rival_here = bool(rival and any(c.id == rival.id for c in sc.characters))
            for ch in sc.characters:
                if ch.id == lead.id:
                    if sc.beat == "outro":
                        if ch.action not in pow_actions:
                            ch.action = "celebrate"
                        ch.power_active = True
                    elif ch.action in pow_actions:
                        ch.power_active = True
                    elif (sc.beat in ("temptation", "escalation", "chase", "climax") and has_rival_here) or idx == 0:
                        chosen_act = (
                            ("power_throw" if lead.prop_item == "basketball" else "cast_beam") if sc.beat == "climax"
                            else ("power_charge" if idx == 0 else pow_cycle[idx % len(pow_cycle)])
                        )
                        ch.action = chosen_act  # type: ignore[assignment]
                        ch.power_active = True
                    elif sc.beat in ("escalation", "chase", "climax"):
                        chosen_act = (
                            ("power_throw" if lead.prop_item == "basketball" else "cast_beam") if sc.beat == "climax"
                            else ("levitate_cast" if idx % 2 == 1 else "power_charge")
                        )
                        ch.action = chosen_act  # type: ignore[assignment]
                        ch.power_active = True
                    if ch.power_active:
                        if sc.beat in ("climax", "escalation", "temptation") and "vine_boom" not in sc.sfx:
                            sc.sfx.append("vine_boom")
                        if lead.superpower == "lightning" and "thunder" not in sc.sfx and sc.beat in ("hook", "climax"):
                            sc.sfx.append("thunder")
                elif rival and ch.id == rival.id and sc.beat in ("temptation", "escalation", "chase", "climax") and rival_pow != "none":
                    ch.power_active = True
                    if ch.action not in pow_actions and ch.action not in ("step_back", "hit_knockback"):
                        ch.action = "villain_barrage" if sc.beat != "climax" else "hit_knockback"

    # Zero flat back-of-head shots, zero stiff 'idle' poses, and clean diagonal left/right cast spacing!
    fallback_acts = ["talk", "point_cheer", "wave", "inspect", "head_turn", "celebrate"]
    cast_scales = {c.id: c.scale for c in story.cast}
    for idx, sc in enumerate(story.scenes):
        if sc.camera.shot == "back_to_front_hero":
            sc.camera.shot = "push_in"
        if idx == 0 and sc.camera.shot == "drone_dive" and sc.characters:
            # Never open on the back of the hero's head — face camera with heroic energy!
            sc.characters[0].rotation_y = 0
            sc.characters[0].look_at = "camera"
            sc.characters[0].move_to = None
        for c_idx, ch in enumerate(sc.characters):
            if ch.action == "idle":
                if ch.speaking:
                    ch.action = "talk"
                elif sc.beat == "outro":
                    ch.action = "celebrate" if c_idx == 0 else "point_cheer"
                else:
                    ch.action = fallback_acts[(idx + c_idx) % len(fallback_acts)]
            if cast_scales.get(ch.id, 1.0) >= 2.0:
                px, py, pz = ch.position
                ch.position = (2.25 if px >= 0 else -2.25, py, min(pz, -2.8))
        # Ensure multi-character shots NEVER hide Character 2 directly behind Character 1 along Z!
        if len(sc.characters) >= 2:
            c0, c1 = sc.characters[0], sc.characters[1]
            if abs(c0.position[0] - c1.position[0]) < 1.1:
                c0.position = (-1.15, c0.position[1], c0.position[2])
                c1.position = (1.25, c1.position[1], max(c1.position[2], c0.position[2] - 0.4))

        # Smart Creatory 3D Expressive Emotes (respecting any explicit emote already chosen by AI Director or Editor)
        narr_low = sc.narration.lower()
        is_cry_beat = any(
            k in narr_low
            for k in ("cry", "crying", "tears", "tear", "wept", "sob", "heartbreak", "iyak", "umiiyak", "luha", "lumuha", "lungkot", "malungkot")
        )
        is_shock_beat = any(
            k in narr_low
            for k in ("twist", "shock", "stunned", "suddenly", "ambush", "gulat", "nabigla", "biglang", "nakakagulat")
        )
        is_scared_beat = any(
            k in narr_low
            for k in ("scared", "nervous", "terrified", "warning", "warned", "takot", "kinabahan", "kaba", "babala", "nagbabala")
        )
        is_heart_beat = any(
            k in narr_low
            for k in ("love", "birthday", "thank", "cheers", "cheered", "heartwarming", "mahal", "salamat", "nagdiwang", "palakpakan")
        )
        is_question_beat = (
            (sc.beat != "outro" and "?" in sc.narration)
            or any(k in narr_low for k in ("mystery", "clue", "secret", "wonder", "misteryo", "lihim", "bakit", "sino"))
        )
        assigned_scene_emote = any(ch.emote != "none" for ch in sc.characters)
        for ch in sc.characters:
            if ch.emote != "none":
                continue
            if ch.action == "hit_knockback":
                ch.emote = "shock"
            elif ch.action == "villain_barrage":
                ch.emote = "angry"
            elif ch.expression == "sad" or (is_cry_beat and not assigned_scene_emote):
                ch.emote = "cry"
                if ch.expression == "neutral":
                    ch.expression = "sad"
                assigned_scene_emote = True
            elif not assigned_scene_emote:
                if ch.action in ("dash_punch_combo", "guard_counter") and ch.expression == "angry":
                    ch.emote = "angry"
                    assigned_scene_emote = True
                elif ch.expression == "shocked" or ch.action == "startle_jump" or (is_shock_beat and sc.beat in ("temptation", "escalation", "chase")):
                    ch.emote = "shock"
                    assigned_scene_emote = True
                elif ch.expression == "scared" or ch.action in ("shiver", "crouch_hide", "step_back") or (is_scared_beat and ch.action == "warn"):
                    ch.emote = "sweat"
                    assigned_scene_emote = True
                elif (sc.beat == "outro" or is_heart_beat or ch.action in ("celebrate", "point_cheer")) and ch.expression == "happy":
                    ch.emote = "heart"
                    assigned_scene_emote = True
                elif ch.action in ("inspect", "head_turn") or (is_question_beat and ch.expression in ("suspicious", "neutral")):
                    ch.emote = "question"
                    assigned_scene_emote = True
    return story


def _extract_custom_story_cast(text: str, rng: random.Random) -> tuple[list[CharacterConfig], dict[str, str]]:
    """Extract real named characters & roles directly from the user's custom story text (filtering out non-names!)."""
    stop_caps = {
        "The", "This", "That", "When", "While", "Where", "Wherever", "After", "Before", "During",
        "Because", "Realizing", "Everyone", "Every", "Someone", "Nobody", "Finally", "Suddenly",
        "Inside", "Outside", "However", "Instead", "Although", "Until", "One", "Two", "Three",
        "Sa", "Ang", "Ngunit", "Subalit", "Habang", "Biglang", "Kapag", "Tuwing", "Lahat", "Bawal",
        "Ngayong", "Isang", "Gumising", "Kahit", "Noong", "Bukod", "Dito", "Doon", "Saksi", "Bayan",
        "Bayang", "Ito", "Kilalanin", "Trending", "Usap", "Balitang", "Kwento", "Kuwento",
        "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday",
        "Part", "Phase", "Video", "Social", "Media", "Internet", "Government", "Office",
        "Uncle", "Aunt", "Sister", "Brother", "Kuya", "Ate", "Lolo", "Lola", "Mang", "Aling",
        "Filipino", "Filipina", "Pinoy", "Pinay", "Philippines", "Philippine", "Manila", "Metro",
        "Taguig", "Bgc", "Makati", "Cebu", "Davao", "Baguio", "Siargao", "Boracay", "Palawan",
        "Sagada", "Vigan", "Intramuros", "Iloilo", "Batangas", "Tagaytay", "Cavite", "Laguna",
        "Tokyo", "Seoul", "Japan", "Korea", "America", "New", "York", "London", "Paris", "Dubai",
        "City", "Town", "Island", "Beach", "Ocean", "Street", "Hall", "Today", "Meet", "Firefighter",
        "Doctor", "Nurse", "Police", "Officer", "Surfer", "Chef", "Student", "Teacher", "Driver",
        "Rider", "Gamer", "Streamer", "Vlogger", "Soldier", "Mayor", "President", "Typhoon", "Viral",
        "Create", "Make", "Write", "Parody", "Parady", "Issue", "Squad", "Update", "Round", "Match",
        "Season", "Game", "Clash", "Report", "News", "Live", "Collab", "Big", "House", "Housemates",
        "Breakers", "United", "Team", "League", "National", "Basketball", "Association", "Eviction",
    }
    # Match multi-word or single capitalized names (like "Kerwin Noja", "Rovelyn", "Bobet"), excluding words with digits
    raw_matches = re.findall(r"\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)\b", text)
    names: list[str] = []
    seen_lower: set[str] = set()
    for m in raw_matches:
        if any(ch.isdigit() for ch in m):
            continue
        parts = [p for p in m.split() if p not in stop_caps]
        if not parts:
            continue
        cand = " ".join(parts)
        first = parts[0].lower()
        if first in seen_lower:
            continue
        if any(first == existing.split()[0].lower() for existing in names):
            continue
        seen_lower.add(first)
        names.append(cand)

    # Fallback cleanly to FRESH unused Filipino human profiles (preserving exact gender, hairstyle, outfit & look!)
    used_leads, _, _ = _scan_existing_stories_usage()
    lead_prof = _pick_fresh(PROTAGONIST_ROSTER, used_leads, lambda x: x["name"], rng)
    contrasting_friends = [f for f in FRIEND_ROSTER if f["gender"] != lead_prof["gender"]]
    friend_prof = rng.choice(contrasting_friends or FRIEND_ROSTER)
    elder_prof = rng.choice(ELDER_ROSTER)
    kid_prof = rng.choice(KID_ROSTER)

    text_l = text.lower()
    has_named_lead = len(names) >= 1
    has_named_friend = len(names) >= 2
    lead_name = names[0] if has_named_lead else lead_prof["name"]
    friend_name = names[1] if has_named_friend else friend_prof["name"]
    kid_name = names[2] if len(names) > 2 else kid_prof["name"]
    elder_name = names[3] if len(names) > 3 else elder_prof["name"]

    if has_named_lead:
        lead_gender = "male"
        if re.search(rf"\b(?:her|she|sister|mother|ate|girl)\b", text_l) and not re.search(
            rf"\b(?:his|he|him|uncle|brother|kuya|boy)\b", text_l
        ):
            lead_gender = "female"
        elif re.search(rf"{re.escape(lead_name.split()[0].lower())}[^.?!]{{0,35}}\b(?:her|she)\b", text_l):
            lead_gender = "female"
        elif lead_name.split()[0].lower().endswith(("a", "lyn", "ine", "elle", "ie")):
            lead_gender = "female"
    else:
        lead_gender = lead_prof["gender"]

    if has_named_friend:
        friend_gender = "female" if (
            re.search(rf"\b(?:sister|girlfriend|wife|mother|ate)\b[^.?!]{{0,30}}{re.escape(friend_name.split()[0].lower())}", text_l)
            or re.search(rf"{re.escape(friend_name.split()[0].lower())}[^.?!]{{0,30}}\b(?:her|she|sister)\b", text_l)
            or friend_name.split()[0].lower().endswith(("a", "lyn", "ine", "elle", "ie", "y"))
        ) else ("female" if lead_gender == "male" else "male")
    else:
        friend_gender = friend_prof["gender"]

    shirts = rng.sample(SHIRT_COLORS, 4)
    accents = rng.sample(ACCENT_COLORS, 4)
    cast = [
        CharacterConfig(
            id="lead",
            name=lead_name,
            gender=lead_gender,
            shirt_color=shirts[0],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[0],
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=lead_prof["hair_style"] if not has_named_lead else ("ponytail" if lead_gender == "female" else "spiky"),
            outfit=lead_prof["outfit"] if not has_named_lead else "jacket",
            accessory=lead_prof["accessory"] if not has_named_lead else "backpack_scarf",
            facial_hair=lead_prof["facial_hair"] if not has_named_lead else "none",
            glasses=lead_prof["glasses"] if not has_named_lead else False,
            scale=0.97 if lead_gender == "female" else 1.02,
        ),
        CharacterConfig(
            id="friend",
            name=friend_name,
            gender=friend_gender,
            shirt_color=shirts[1],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[1],
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=friend_prof["hair_style"] if not has_named_friend else ("long" if friend_gender == "female" else "side_part"),
            outfit=friend_prof["outfit"] if not has_named_friend else "hoodie",
            accessory=friend_prof["accessory"] if not has_named_friend else "scarf",
            glasses=friend_prof["glasses"] if not has_named_friend else False,
            scale=0.96 if friend_gender == "female" else 1.01,
        ),
        CharacterConfig(
            id="elder",
            name=elder_name,
            gender=elder_prof["gender"],
            shirt_color=shirts[2],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[2],
            skin_color=rng.choice(SKIN_TONES),
            hair_color="#9ca3af",
            hair_style=elder_prof["hair_style"],
            outfit=elder_prof["outfit"],
            accessory=elder_prof["accessory"],
            facial_hair=elder_prof["facial_hair"],
            glasses=elder_prof["glasses"],
            scale=1.0,
        ),
        CharacterConfig(
            id="kid",
            name=kid_name,
            gender=kid_prof["gender"],
            shirt_color=shirts[3],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[3],
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=kid_prof["hair_style"],
            outfit=kid_prof["outfit"],
            accessory=kid_prof["accessory"],
            scale=0.79,
        ),
    ]
    return cast, {"lead": lead_name, "friend": friend_name, "kid": kid_name, "elder": elder_name}


def _split_custom_story_beats(raw_text: str) -> list[str]:
    """Split a custom user story cleanly into punchy narratable beats preserving exact quotes."""
    # Protect quoted phrases so internal periods/commas inside quotes don't break a sentence in half
    placeholders: dict[str, str] = {}

    def _stash(m: re.Match) -> str:
        key = f"__QUOTE_{len(placeholders)}__"
        placeholders[key] = m.group(0)
        return key

    masked = re.sub(r'"[^"]{4,}"|\u201c[^\u201d]{4,}\u201d', _stash, raw_text.strip())
    raw_sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n\s*\n+", masked) if s.strip()]

    beats: list[str] = []
    for sent in raw_sents:
        # Restore quotes
        for k, v in placeholders.items():
            sent = sent.replace(k, v)
        words = sent.split()
        # Split overly long sentences (>28 words) smoothly on em-dash / semicolon / comma-clause boundaries
        if len(words) > 28:
            sub_parts = re.split(r"\s*[—;]\s*|,\s+(?=(?:when|where|while|until|by|and|but|so|from|to|realizing|strangers|then)\b)", sent, flags=re.IGNORECASE)
            buf = ""
            for sp in sub_parts:
                sp = sp.strip()
                if not sp:
                    continue
                if not buf:
                    buf = sp
                elif len((buf + " " + sp).split()) <= 24:
                    buf = f"{buf}, {sp}"
                else:
                    beats.append(buf)
                    buf = sp
            if buf:
                beats.append(buf)
        else:
            beats.append(sent)
    return beats or [raw_text.strip()]


def _expand_custom_story_beats(
    base_beats: list[str],
    raw_text: str,
    names: dict[str, str],
    lang: str,
    is_comedy: bool,
    target_scenes: int,
) -> list[dict[str, Any]]:
    """Build cohesive, 100%-on-topic cinema scenes strictly from the user's custom story (ZERO merged templates!)."""
    lead = names["lead"]
    lead_first = lead.split()[0]
    friend = names["friend"]
    kid = names["kid"]

    # Extract any iconic quoted catchphrase directly from the user's story!
    q_match = re.search(r'["\u201c]([^"\u201d]{6,95})["\u201d]', raw_text)
    catchphrase = q_match.group(1).strip() if q_match else None

    # Build rich on-topic beat cards anchored directly to the user's sentences!
    cards: list[dict[str, Any]] = []
    for i, text in enumerate(base_beats):
        clean_t = text.strip()
        if clean_t and clean_t[0].islower():
            clean_t = clean_t[0].upper() + clean_t[1:]
        if clean_t and clean_t[-1] not in ".!?\"'":
            clean_t += "."
        cards.append({"text": clean_t, "source_idx": i})

    # If user wants a longer cinema cut than the number of raw sentences, cleanly unpack visual moments
    # STRICTLY from details present in the user's story (never importing another plot & never duplicating a beat!).
    if len(cards) < target_scenes:
        expanded: list[dict[str, Any]] = []
        used_roles: set[str] = set()
        if len(cards) < target_scenes and not (cards and cards[0]["text"].lower().startswith("sa bayang ito")):
            if lang == "en":
                hook_line = (
                    f"Sa bayang ito, meet {lead}. All {lead_first} ever wanted was a normal, quiet life—until one unforgettable moment changed everything overnight."
                    if not is_comedy
                    else f"Sa bayang ito, meet {lead}. All {lead_first} wanted was a normal life—until one hilarious catchphrase took over the entire town!"
                )
            else:
                hook_line = f"Sa bayang ito, kilalanin si {lead}. Simple lang ang gusto niya sa buhay—hanggang sa isang hindi inaasahang pangyayari ang biglang nagpabago sa lahat!"
            expanded.append({"text": hook_line, "role": "hook_intro"})

        for idx_c, c in enumerate(cards):
            expanded.append(c)
            c_l = c["text"].lower()
            if len(expanded) + (len(cards) - idx_c - 1) >= target_scenes:
                continue

            if "climax_punchline" not in used_roles and _has_word(c_l, ["embraces", "destiny", "punchline", "beating"]):
                used_roles.add("climax_punchline")
                if lang == "en":
                    line = (
                        f'Looking straight into the camera beside {friend} and {kid}, {lead_first} beat her to it: "{catchphrase}"—and told everyone to hit share!'
                        if catchphrase
                        else f"Looking straight into the camera beside {friend}, {lead_first} finally smiled, owned the moment, and told everyone watching to share the video!"
                    )
                else:
                    line = (
                        f'Humarap si {lead_first} sa kamera kasama sina {friend} at {kid}, sabay banat: "{catchphrase}"—i-share niyo na ang video!'
                        if catchphrase
                        else f"Buong tapang na humarap si {lead_first} sa kamera at sinabing i-share na lang ng lahat ang video!"
                    )
                expanded.append({"text": line, "role": "climax_punchline"})
            elif "livestream_reaction" not in used_roles and catchphrase and _has_word(c_l, ["phrase", "introduces", "repeated"]):
                used_roles.add("livestream_reaction")
                if lang == "en":
                    expanded.append({
                        "text": f'Every time the livestream camera went on, {friend} grinned and delivered the exact same line: "{catchphrase}"',
                        "role": "livestream_reaction",
                    })
                else:
                    expanded.append({
                        "text": f'Sa tuwing nagla-live sila sa kamera, nakangiting inuulit ni {friend} ang eksaktong linya: "{catchphrase}"',
                        "role": "livestream_reaction",
                    })
            elif "viral_spread" not in used_roles and _has_word(c_l, ["internet", "escapes", "daily", "following"]):
                used_roles.add("viral_spread")
                if lang == "en":
                    expanded.append({
                        "text": f"Overnight, clips of {lead_first} and {friend} flooded every feed across town—and suddenly everybody memorized every single word!",
                        "role": "viral_spread",
                    })
                else:
                    expanded.append({
                        "text": f"Sa isang iglap lang, kumalat sa buong social media ang video nina {lead_first} at {friend}—at kabisado na ito ng lahat!",
                        "role": "viral_spread",
                    })
            elif "carinderia_beat" not in used_roles and _has_word(c_l, ["carinderia", "karinderya"]):
                used_roles.add("carinderia_beat")
                if lang == "en":
                    line = (
                        f'Even while just trying to order lunch in peace, everyone at the carinderia turned around and chanted "{catchphrase}"'
                        if catchphrase
                        else f"Even while {lead_first} tried to order lunch in peace, everyone at the carinderia immediately turned and started staring!"
                    )
                else:
                    line = (
                        f'Kahit tahimik lang siyang kumakain, sabay-sabay na sumigaw ang mga tao sa karinderya: "{catchphrase}"'
                        if catchphrase
                        else f"Kahit tahimik lang si {lead_first} na oorder ng tanghalian, agad siyang pinagtinginan ng lahat sa karinderya!"
                    )
                expanded.append({"text": line, "role": "carinderia_beat"})
                if "office_beat" not in used_roles and _has_word(c_l, ["government", "office"]) and len(expanded) + (len(cards) - idx_c - 1) < target_scenes:
                    used_roles.add("office_beat")
                    if lang == "en":
                        o_line = (
                            f'Waiting in line at the government office was no different—strangers pointed, smiled, and announced "{catchphrase}" like a royal decree!'
                            if catchphrase
                            else f"Even waiting in line at the government office brought zero escape as strangers recognized {lead_first} from across the room!"
                        )
                    else:
                        o_line = f"Kahit sa mahabang pila sa opisina, hindi pa rin nakaligtas si {lead_first} dahil kilalang-kilala na siya ng lahat!"
                    expanded.append({"text": o_line, "role": "office_beat"})
            elif "office_beat" not in used_roles and _has_word(c_l, ["government", "city hall"]):
                used_roles.add("office_beat")
                if lang == "en":
                    o_line = (
                        f'Waiting in line at the office was no different—strangers pointed, smiled, and announced "{catchphrase}" like a royal decree!'
                        if catchphrase
                        else f"Even waiting in line at the office brought zero escape as strangers recognized {lead_first} from across the room!"
                    )
                else:
                    o_line = f"Kahit sa mahabang pila sa opisina, hindi pa rin nakaligtas si {lead_first} dahil kilalang-kilala na siya ng lahat!"
                expanded.append({"text": o_line, "role": "office_beat"})
            elif "street_fame" not in used_roles and _has_word(c_l, ["royal", "credentials", "escape", "meme"]):
                used_roles.add("street_fame")
                if lang == "en":
                    expanded.append({
                        "text": f"Every corner {lead_first} turned on the street, phones popped up and people waved with huge grins—there was simply no running away from viral fame.",
                        "role": "street_fame",
                    })
                else:
                    expanded.append({
                        "text": f"Sa bawat kanto na daanan ni {lead_first}, kumakaway at nagtatawanan ang mga tao—wala na talagang takas sa kasikatan!",
                        "role": "street_fame",
                    })

        if len(expanded) < target_scenes:
            if lang == "en":
                outro = (
                    f"And just like that, {lead} turned an unstoppable joke into legendary fame! Would you embrace it too? Comment below and share!"
                    if is_comedy
                    else f"Everything changed for {lead} from that day forward. What would you have done in {lead_first}'s shoes? Comment below!"
                )
            else:
                outro = f"At doon tuluyang nagbago ang kwento ni {lead}! Kung ikaw ang nasa lugar niya, ano ang gagawin mo? I-comment mo!"
            expanded.append({"text": outro, "role": "outro"})
        cards = expanded[:target_scenes]

    return cards


def _apply_research_to_cast(
    cast: list[CharacterConfig],
    research_dossier: Optional[dict[str, Any]],
) -> None:
    """Apply online-researched & Brain-learned visual accuracy + multi-species casting (giants, robots, monsters, etc.)!"""
    if not research_dossier or not cast:
        return
    vis = research_dossier.get("visual") or {}
    lead_look = vis.get("lead_appearance") or {}
    cast_by_id = {c.id: c for c in cast}
    lead = cast_by_id.get("lead", cast[0])

    if lead_look:
        if lead_look.get("species") in VALID_SPECIES:
            lead.species = lead_look["species"]
            lead.is_zombie = lead.species == "zombie"
        if lead_look.get("gender") in ("male", "female"):
            lead.gender = lead_look["gender"]
            if lead.species == "human":
                lead.scale = 0.97 if lead.gender == "female" else 1.02
        if isinstance(lead_look.get("scale"), (int, float)) and 0.5 <= float(lead_look["scale"]) <= 4.0:
            lead.scale = float(lead_look["scale"])
        if lead_look.get("outfit") in VALID_OUTFITS:
            lead.outfit = lead_look["outfit"]
        if str(lead_look.get("shirt_color", "")).startswith("#"):
            lead.shirt_color = lead_look["shirt_color"]
        if str(lead_look.get("pants_color", "")).startswith("#"):
            lead.pants_color = lead_look["pants_color"]
        if str(lead_look.get("accent_color", "")).startswith("#"):
            lead.accent_color = lead_look["accent_color"]
        if lead_look.get("hair_style") in VALID_HAIRSTYLES:
            lead.hair_style = lead_look["hair_style"]
        if lead_look.get("accessory") in VALID_ACCESSORIES:
            lead.accessory = lead_look["accessory"]
        if isinstance(lead_look.get("glasses"), bool):
            lead.glasses = lead_look["glasses"]
        if lead_look.get("facial_hair") in ("none", "mustache", "beard"):
            lead.facial_hair = lead_look["facial_hair"]

    # Apply story-driven non-human species (giants, monsters, robots, aliens, ghosts, angels, demons, knights!) to supporting cast!
    cast_species = vis.get("cast_species") or {}
    for slot_id, sp_info in cast_species.items():
        ch = cast_by_id.get(slot_id)
        if not ch or not isinstance(sp_info, dict):
            continue
        sp = sp_info.get("species")
        if sp in VALID_SPECIES:
            ch.species = sp
            ch.is_zombie = sp == "zombie"
            if isinstance(sp_info.get("scale"), (int, float)):
                ch.scale = max(0.6, min(3.8, float(sp_info["scale"])))
            if str(sp_info.get("shirt_color", "")).startswith("#"):
                ch.shirt_color = sp_info["shirt_color"]
            if str(sp_info.get("accent_color", "")).startswith("#"):
                ch.accent_color = sp_info["accent_color"]
            if sp != "human":
                ch.glasses = False
                ch.accessory = "none"
                ch.facial_hair = "none"


def _apply_research_to_town(
    town: TownConfig,
    research_dossier: Optional[dict[str, Any]],
    house_style_override: Optional[str] = None,
) -> None:
    """Apply online-researched & Brain-learned 3D geography, architecture style, and color palette."""
    if not research_dossier:
        return
    w = (research_dossier.get("visual") or {}).get("world") or {}
    if w.get("biome") in VALID_BIOMES:
        town.biome = w["biome"]
    if (not house_style_override or house_style_override == "auto") and w.get("house_style") in VALID_HOUSE_STYLES:
        town.house_style = w["house_style"]
        if town.house_style == "tiered_wealth":
            town.house_height_mode = "tiered_extreme"
    pal = w.get("palette")
    if isinstance(pal, list) and len(pal) >= 4 and all(isinstance(c, str) and c.startswith("#") for c in pal):
        town.palette = pal[:8]


def _compact_research_brief(dossier: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if not dossier:
        return None
    vis = dossier.get("visual") or {}
    return {
        "query": dossier.get("query", ""),
        "facts": (dossier.get("facts") or [])[:5],
        "sources": (dossier.get("sources") or [])[:5],
        "trend_angle": dossier.get("trend_angle", ""),
        "from_memory": bool(dossier.get("from_memory", False)),
        "learned_hits": (dossier.get("learned_hits") or [])[:6],
        "visual_reasons": (vis.get("reasons") or [])[:5],
        "lead_appearance": vis.get("lead_appearance") or {},
        "detected_species": vis.get("detected_species") or [],
        "world": {
            "biome": (vis.get("world") or {}).get("biome"),
            "house_style": (vis.get("world") or {}).get("house_style"),
            "preferred_locations": (vis.get("world") or {}).get("preferred_locations", [])[:4],
            "matched_trend": (vis.get("world") or {}).get("matched_trend", ""),
            "billboard_label": (vis.get("world") or {}).get("billboard_label", ""),
        },
    }


def _build_topic_trend_storyboard(
    raw_prompt: str,
    story_slug: str,
    voice: str,
    requested_lang: str,
    target_duration: float,
    bgm_override: Optional[str],
    house_style_override: Optional[str],
    research_dossier: Optional[dict[str, Any]] = None,
) -> StoryConfig:
    """Turn ANY trending topic or parody request (e.g. 'Create me a parody video related to PBB collab') into
    a 100% distinct, non-merged, multi-species 'Sa bayang ito...' storyboard with bespoke 3D worlds & ZERO recycled plots!"""
    topic_clean, is_parody = _clean_topic_subject(raw_prompt)
    lang = "en" if requested_lang == "en" else "tl"
    seed = _seed_from_text(raw_prompt)
    rng = random.Random(seed)
    cast, names = _extract_custom_story_cast(raw_prompt, rng)
    _apply_research_to_cast(cast, research_dossier)

    lead = names["lead"]
    friend = names["friend"]
    kid = names["kid"]
    elder = names["elder"]
    used_leads, used_towns, used_biomes = _scan_existing_stories_usage(exclude_slug=story_slug)
    recent_biomes, recent_palettes, _ = _recent_story_visual_signature(exclude_slug=story_slug, limit=3)
    town_name = _pick_fresh(TOWN_NAMES, used_towns, lambda x: x, rng)
    tl_all = f"{raw_prompt.lower()} {topic_clean.lower()}"
    facts = (research_dossier or {}).get("facts") or []
    first_fact = facts[0][:140].rstrip(".") if facts else ""

    is_pbb = _has_word(tl_all, ["pbb", "big brother", "housemate", "housemates", "eviction", "bahay ni kuya"])
    is_sports = _has_word(tl_all, ["nbl", "nbl27", "pba", "nba", "basketball", "breakers", "united", "squad", "match", "volleyball", "boxing"])

    explicit_cards: list[dict[str, Any]] = []
    town_overrides: dict[str, Any] = {}

    if is_pbb:
        # Bespoke "In This Town" style multi-species PBB Collab cast:
        # Fresh human housemates + Towering Robot Kuya (2.2x) + Glowing Immunity Angel (0.95x)!
        cast_by_id = {c.id: c for c in cast}
        if "elder" in cast_by_id:
            kuya = cast_by_id["elder"]
            kuya.name = "Kuya AI"
            kuya.species = "robot"
            kuya.scale = 1.85
            kuya.shirt_color = "#1d4ed8"
            kuya.pants_color = "#0f172a"
            kuya.accent_color = "#38bdf8"
            kuya.glasses = False
            kuya.accessory = "none"
            kuya.facial_hair = "none"
            names["elder"] = "Kuya AI"
        if "kid" in cast_by_id:
            angel_hm = cast_by_id["kid"]
            angel_hm.species = "angel"
            angel_hm.scale = 0.96
            angel_hm.shirt_color = "#f8fafc"
            angel_hm.accent_color = "#facc15"
            angel_hm.glasses = False
            angel_hm.accessory = "none"
            angel_hm.facial_hair = "none"
        if "friend" in cast_by_id:
            # Vibrant PBB collab housemate jersey contrasting lead's yellow jacket!
            cast_by_id["friend"].shirt_color = "#ec4899"
            cast_by_id["friend"].accent_color = "#facc15"

        town_overrides = {
            "biome": "coastal_bay" if (recent_biomes and recent_biomes[0] == "heritage_pueblo") else "heritage_pueblo",
            "house_style": "colorful_suburb",
            "palette": ["#facc15", "#2563eb", "#ef4444", "#ec4899", "#10b981", "#fb923c"],
        }
        pbb_title = topic_clean if "pinoy big brother" in topic_clean.lower() else f"Pinoy Big Brother {topic_clean}"
        if lang == "tl":
            explicit_cards = [
                {
                    "text": f"Sa bayang ito, binuksan ang higanteng marble pool mansion ng {town_name} para sa viral na {pbb_title}!",
                    "location": "luxury_mansion",
                    "mood": "warm_indoor",
                    "shot": "wide_establishing",
                    "board_label": "PBB COLLAB",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": False,
                    "lead_action": "wave",
                    "lead_expr": "happy",
                },
                {
                    "text": f"Pumasok sina {lead} at {friend} na may bente-kwatro oras na kamera sa tabi ng swimming pool at nangakong magpapakabait sila sa loob ng bahay.",
                    "location": "luxury_mansion",
                    "mood": "warm_indoor",
                    "shot": "two_shot_interaction",
                    "board_label": "PBB COLLAB",
                    "props": [SceneProp(type="livestream_rig", position=(0.0, 0.0, 0.8), scale=0.95, label="● PBB LIVE")],
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": False,
                    "lead_action": "talk",
                    "lead_expr": "happy",
                },
                {
                    "text": f'"Housemates, bawal mag-marites habang bukas ang mikropono!" malalim na babala ng higanteng Robot na si Kuya AI mula sa confession room!',
                    "location": "control_room",
                    "mood": "night",
                    "shot": "two_shot_interaction",
                    "board_label": "CONFESSION ROOM // LIVE",
                    "show_friend": False,
                    "show_elder": True,
                    "show_kid": False,
                    "lead_action": "startle_jump",
                    "lead_expr": "shocked",
                    "elder_action": "talk",
                },
                {
                    "text": f"Pagdating sa weekly task sa tuktok ng rooftop, agad nadulas ang bibig ni {friend} at nabuking ang sikretong chismis habang lumilipad palapit ang Task Angel na si {kid}!",
                    "location": "rooftop",
                    "mood": "day",
                    "shot": "wide_establishing",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "facepalm",
                    "lead_expr": "shocked",
                },
                {
                    "text": f"Bilang parusa sa viral na nadulas na linya, pinapasok sina {lead} at {friend} sa secret glass aquarium challenge sa ilalim ng tubig kasama ang mga isda!",
                    "location": "underwater_dome",
                    "mood": "day",
                    "shot": "orbit",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "celebrate",
                    "lead_expr": "curious",
                },
                {
                    "text": f"Pagsapit ng gabi, umikot at bumukas ang higanteng bakal na Eviction Door habang binabasa ni Kuya AI ang nakakakabang resulta ng boto!",
                    "location": "vault_corridor",
                    "mood": "sunset",
                    "shot": "corridor_push",
                    "vault_label": "EVICTION DOOR",
                    "door_open": True,
                    "show_friend": False,
                    "show_elder": True,
                    "show_kid": False,
                    "lead_action": "step_back",
                    "lead_expr": "shocked",
                    "elder_action": "talk",
                },
                {
                    "text": f'Sa harap ng apatnapu\'t walong giant monitor sa eviction stage, biglang umilaw ang pangalan ni {lead} at nagsigawan ang buong studio: "SAFE ANG DUO!"',
                    "location": "monitor_command",
                    "mood": "day",
                    "shot": "screen_tilt_reveal",
                    "screen_text": "PBB COLLAB\nSAFE ANG DUO!",
                    "crowd_mode": "townsfolk_cheer",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "celebrate",
                    "lead_expr": "laugh",
                },
                {
                    "text": f'Humarap sina {lead}, {friend}, at {kid} sa nagdiriwang na plaza ng {town_name} at sumigaw: "Sinong housemate ang i-sa-save mo? I-comment mo na!"',
                    "location": "town_plaza",
                    "mood": "day",
                    "shot": "closeup_reaction",
                    "crowd_mode": "townsfolk_cheer",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "celebrate",
                    "lead_expr": "laugh",
                },
            ]
        else:
            explicit_cards = [
                {
                    "text": f"Sa bayang ito, the grand marble pool mansion of {town_name} opened its doors for the viral {pbb_title}!",
                    "location": "luxury_mansion",
                    "mood": "warm_indoor",
                    "shot": "wide_establishing",
                    "board_label": "PBB COLLAB",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": False,
                    "lead_action": "wave",
                    "lead_expr": "happy",
                },
                {
                    "text": f"{lead} and loud-mouthed partner {friend} stepped beside the indoor pool under 24/7 cameras, promising zero drama this season.",
                    "location": "luxury_mansion",
                    "mood": "warm_indoor",
                    "shot": "two_shot_interaction",
                    "board_label": "PBB COLLAB",
                    "props": [SceneProp(type="livestream_rig", position=(0.0, 0.0, 0.8), scale=0.95, label="● PBB LIVE")],
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": False,
                    "lead_action": "talk",
                    "lead_expr": "happy",
                },
                {
                    "text": f'"Housemates, zero gossip while the mics are hot!" boomed the giant Robot Kuya AI inside the glowing Confession Room!',
                    "location": "control_room",
                    "mood": "night",
                    "shot": "two_shot_interaction",
                    "board_label": "CONFESSION ROOM // LIVE",
                    "show_friend": False,
                    "show_elder": True,
                    "show_kid": False,
                    "lead_action": "step_back",
                    "lead_expr": "shocked",
                    "elder_action": "talk",
                },
                {
                    "text": f"Up on the sunny rooftop weekly task arena, {friend} instantly spilled the secret on a hot mic just as Task Angel {kid} swooped in!",
                    "location": "rooftop",
                    "mood": "day",
                    "shot": "wide_establishing",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "facepalm",
                    "lead_expr": "shocked",
                },
                {
                    "text": f"As a hilarious twist, {lead} and {friend} had to survive the underwater glass dome challenge with orange fish swimming overhead!",
                    "location": "underwater_dome",
                    "mood": "day",
                    "shot": "orbit",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "celebrate",
                    "lead_expr": "curious",
                },
                {
                    "text": f"At sundown, the giant steel Eviction Door spun wide open in blinding white light while Robot Kuya read the shocking vote tally!",
                    "location": "vault_corridor",
                    "mood": "sunset",
                    "shot": "corridor_push",
                    "vault_label": "EVICTION DOOR",
                    "door_open": True,
                    "show_friend": False,
                    "show_elder": True,
                    "show_kid": False,
                    "lead_action": "step_back",
                    "lead_expr": "shocked",
                    "elder_action": "talk",
                },
                {
                    "text": f'Under the giant 48-screen eviction wall, {lead}\'s name flashed bright blue as cheering fans roared: "SAVED BY THE VOTES!"',
                    "location": "monitor_command",
                    "mood": "day",
                    "shot": "screen_tilt_reveal",
                    "screen_text": "PBB COLLAB\nSAVED BY VOTES!",
                    "crowd_mode": "townsfolk_cheer",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "celebrate",
                    "lead_expr": "laugh",
                },
                {
                    "text": f'Celebrating out on the sunny {town_name} plaza with {friend} and {kid}, {lead} grinned: "Who would you save this week? Comment below!"',
                    "location": "town_plaza",
                    "mood": "day",
                    "shot": "closeup_reaction",
                    "crowd_mode": "townsfolk_cheer",
                    "show_friend": True,
                    "show_elder": False,
                    "show_kid": True,
                    "lead_action": "celebrate",
                    "lead_expr": "laugh",
                },
            ]
    elif is_sports:
        town_overrides = {
            "biome": "metro_city" if (not recent_biomes or recent_biomes[0] != "metro_city") else "coastal_bay",
            "house_style": "tiered_wealth",
            "palette": ["#1d4ed8", "#ef4444", "#facc15", "#10b981", "#38bdf8", "#f97316"],
        }
        if lang == "tl":
            explicit_cards = [
                {"text": f"Sa bayang ito, gising na gising ang buong plaza ng {town_name} dahil sa mainit at viral na laban tungkol sa {topic_clean}!", "location": "town_plaza", "mood": "day", "shot": "drone_dive", "crowd_mode": "townsfolk_cheer", "show_friend": True},
                {"text": f"Suot ang bagong team jersey, nag-training agad sina {lead} at {friend} sa tulay ng parke habang nagtatalo kung sino ang MVP ngayong season.", "location": "park_bridge", "mood": "day", "shot": "two_shot_interaction", "show_friend": True, "lead_action": "talk"},
                {"text": f"Sa replay control booth, sinuri ni Coach {elder} ang bawat play sa higanteng screen habang hinuhulaan ang winning lineup!", "location": "control_room", "mood": "night", "shot": "two_shot_interaction", "board_label": "REPLAY BOOTH // LIVE", "show_elder": True, "show_friend": False},
                {"text": f"Umakyat pa sina {lead}, {friend}, at {kid} sa tuktok ng rooftop para sa pinakamalakas na cheer bago mag-buzzer beater!", "location": "rooftop", "mood": "sunset", "shot": "wide_establishing", "show_friend": True, "show_kid": True, "lead_action": "celebrate"},
                {"text": f'Nang pumasok ang pampanalong tira sa giant stadium screen, nagsigawan ang buong crowd: "GAME WINNER PARA SA {town_name.upper()}!"', "location": "monitor_command", "mood": "day", "shot": "screen_tilt_reveal", "screen_text": "GAME WINNER!\nLIVE SCORE", "crowd_mode": "townsfolk_cheer", "show_friend": True, "lead_action": "celebrate", "lead_expr": "laugh"},
                {"text": f'Humarap sina {lead} at {friend} sa kamera habang nagdiriwang ang mga fans: "Anong team ka ngayong season? I-comment mo na sa baba!"', "location": "town_plaza", "mood": "day", "shot": "closeup_reaction", "crowd_mode": "townsfolk_cheer", "show_friend": True, "show_kid": True, "lead_action": "celebrate", "lead_expr": "laugh"},
            ]
        else:
            explicit_cards = [
                {"text": f"Sa bayang ito, the entire plaza of {town_name} erupted over the trending showdown around {topic_clean}!", "location": "town_plaza", "mood": "day", "shot": "drone_dive", "crowd_mode": "townsfolk_cheer", "show_friend": True},
                {"text": f"Rocking crisp team jerseys on the river bridge, {lead} and {friend} debated every bold roster prediction.", "location": "park_bridge", "mood": "day", "shot": "two_shot_interaction", "show_friend": True, "lead_action": "talk"},
                {"text": f"Inside the glowing replay booth, Coach {elder} broke down the secret game-winning play on live monitors!", "location": "control_room", "mood": "night", "shot": "two_shot_interaction", "board_label": "REPLAY BOOTH // LIVE", "show_elder": True, "show_friend": False},
                {"text": f"Up on the sunset rooftop overlooking the city skyline, {lead}, {friend}, and {kid} cheered as the final clock ticked down!", "location": "rooftop", "mood": "sunset", "shot": "wide_establishing", "show_friend": True, "show_kid": True, "lead_action": "celebrate"},
                {"text": f'When the buzzer-beater splashed through on the giant monitor wall, fans went wild: "UNBELIEVABLE GAME WINNER!"', "location": "monitor_command", "mood": "day", "shot": "screen_tilt_reveal", "screen_text": "GAME WINNER!\nLIVE SCORE", "crowd_mode": "townsfolk_cheer", "show_friend": True, "lead_action": "celebrate", "lead_expr": "laugh"},
                {"text": f'Celebrating with {friend} and {kid} in the plaza, {lead} yelled: "Which squad are you backing? Drop it in the comments!"', "location": "town_plaza", "mood": "day", "shot": "closeup_reaction", "crowd_mode": "townsfolk_cheer", "show_friend": True, "show_kid": True, "lead_action": "celebrate", "lead_expr": "laugh"},
            ]
    else:
        # Pick a completely fresh, unused 3D world itinerary so NO generic topic ever clones a previous story!
        itineraries = [
            {
                "biome": "coastal_bay",
                "house_style": "quiet_barrio",
                "palette": ["#0284c7", "#38bdf8", "#f59e0b", "#fb7185", "#10b981", "#fef3c7"],
                "locs": ["harbor_pier", "park_bridge", "underwater_dome", "control_room", "monitor_command", "harbor_pier"],
                "open_place_tl": "sa makulay na pantalan at dagat",
                "open_place_en": "along the sunny coastal harbor pier",
            },
            {
                "biome": "forest_barrio",
                "house_style": "quiet_barrio",
                "palette": ["#15803d", "#22c55e", "#d97706", "#0d9488", "#f59e0b", "#65a30d"],
                "locs": ["forest_shrine", "park_bridge", "rooftop", "vault_corridor", "monitor_command", "forest_shrine"],
                "open_place_tl": "sa mahiwagang gubat at dambana",
                "open_place_en": "at the misty mountain forest shrine",
            },
            {
                "biome": "mountain_valley",
                "house_style": "colorful_suburb",
                "palette": ["#ec4899", "#06b6d4", "#84cc16", "#f59e0b", "#6366f1", "#14b8a6"],
                "locs": ["rooftop", "luxury_mansion", "control_room", "vault_corridor", "monitor_command", "town_plaza"],
                "open_place_tl": "sa tuktok ng makulay na skyline",
                "open_place_en": "high above the colorful mountain skyline",
            },
            {
                "biome": "heritage_pueblo",
                "house_style": "dense_street",
                "palette": ["#e76f51", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#52b788"],
                "locs": ["town_plaza", "abandoned_station", "rooftop", "control_room", "monitor_command", "park_bridge"],
                "open_place_tl": "sa masiglang lumang plaza",
                "open_place_en": "in the lively heritage town plaza",
            },
        ]
        fresh_its = [it for it in itineraries if it["biome"] not in recent_biomes[:2]]
        chosen_it = rng.choice(fresh_its if fresh_its else itineraries)
        town_overrides = {
            "biome": chosen_it["biome"],
            "house_style": chosen_it["house_style"],
            "palette": chosen_it["palette"],
        }
        locs = chosen_it["locs"]
        fact_line = (
            f" Ayon sa bagong ulat online, {first_fact}."
            if (first_fact and lang == "tl")
            else (f" According to live reports today, {first_fact}." if first_fact else "")
        )
        screen_tag = re.sub(r"[^A-Za-z0-9 ]", "", topic_clean).upper()[:18] or "VIRAL TREND"
        has_special_elder = any(c.id == "elder" and c.species != "human" for c in cast)
        if lang == "tl":
            explicit_cards = [
                {"text": f"Sa bayang ito, biglang nagkagulo {chosen_it['open_place_tl']} ng {town_name} dahil sa pinakabagong trend tungkol sa {topic_clean}!{fact_line}", "location": locs[0], "mood": "day", "shot": "wide_establishing", "show_friend": True},
                {"text": f"Sinubukan nina {lead} at {friend} na alamin kung totoo nga ang balita, pero agad silang napasabak sa nakakatawang twist ng trend!", "location": locs[1], "mood": "day", "shot": "two_shot_interaction", "show_friend": True, "lead_action": "talk"},
                {"text": f'"Grabe, hindi ito gawa-gawa lang!" sigaw ni {friend} habang nakatutok sila sa kakaibang eksena kasama si {kid}!', "location": locs[2], "mood": "sunset", "shot": "wide_establishing", "show_friend": True, "show_kid": True, "lead_action": "startle_jump"},
                {"text": f"Pati si {elder} ay biglang humarap sa kanila at ibinunyag ang sikretong detalye sa likod ng pinag-uusapang {topic_clean}!", "location": locs[3], "mood": "night" if locs[3] == "control_room" else "sunset", "shot": "corridor_push" if locs[3] == "vault_corridor" else "two_shot_interaction", "board_label": f"{screen_tag} // LIVE", "vault_label": screen_tag[:12], "door_open": locs[3] == "vault_corridor", "show_elder": True, "show_friend": False},
                {"text": f'Sa higanteng monitor stage ng {town_name}, sumabog ang reaksyon ng mga manonood habang sabay-sabay silang nag-cheer para kina {lead} at {friend}!', "location": locs[4], "mood": "day", "shot": "screen_tilt_reveal", "screen_text": f"TRENDING!\n{screen_tag}", "crowd_mode": "townsfolk_cheer", "show_friend": True, "show_elder": has_special_elder, "lead_action": "celebrate", "lead_expr": "laugh"},
                {"text": f'Sa huli, humarap sina {lead}, {friend}, at {kid} sa kamera at nagtanong: "Ano ang masasabi mo sa trend na ito? I-comment mo na!"', "location": locs[5], "mood": "day", "shot": "closeup_reaction", "crowd_mode": "townsfolk_cheer" if locs[5] in ("town_plaza", "main_street") else "none", "show_friend": True, "show_kid": True, "lead_action": "celebrate", "lead_expr": "laugh"},
            ]
        else:
            explicit_cards = [
                {"text": f"Sa bayang ito, everyone gathered {chosen_it['open_place_en']} of {town_name} over today's viral buzz: {topic_clean}!{fact_line}", "location": locs[0], "mood": "day", "shot": "wide_establishing", "show_friend": True},
                {"text": f"{lead} and {friend} set out to see if the hype was real, only to stumble straight into the wildest parody twist in town!", "location": locs[1], "mood": "day", "shot": "two_shot_interaction", "show_friend": True, "lead_action": "talk"},
                {"text": f'"No way this is actually happening right here!" {friend} gasped while {kid} pointed straight at the unbelievable reveal!', "location": locs[2], "mood": "sunset", "shot": "wide_establishing", "show_friend": True, "show_kid": True, "lead_action": "startle_jump"},
                {"text": f"Then {elder} stepped forward and dropped the hidden truth behind {topic_clean} before anyone could blink!", "location": locs[3], "mood": "night" if locs[3] == "control_room" else "sunset", "shot": "corridor_push" if locs[3] == "vault_corridor" else "two_shot_interaction", "board_label": f"{screen_tag} // LIVE", "vault_label": screen_tag[:12], "door_open": locs[3] == "vault_corridor", "show_elder": True, "show_friend": False},
                {"text": f"Inside the giant monitor stage, cheering crowds lit up their screens as {lead} and {friend} stole the entire spotlight!", "location": locs[4], "mood": "day", "shot": "screen_tilt_reveal", "screen_text": f"TRENDING!\n{screen_tag}", "crowd_mode": "townsfolk_cheer", "show_friend": True, "show_elder": has_special_elder, "lead_action": "celebrate", "lead_expr": "laugh"},
                {"text": f'Facing the camera beside {friend} and {kid}, {lead} laughed: "What is your take on this trend? Drop a comment below!"', "location": locs[5], "mood": "day", "shot": "closeup_reaction", "crowd_mode": "townsfolk_cheer" if locs[5] in ("town_plaza", "main_street") else "none", "show_friend": True, "show_kid": True, "lead_action": "celebrate", "lead_expr": "laugh"},
            ]

    combined_text = " ".join(c["text"] for c in explicit_cards)
    story = _build_custom_story_storyboard(
        raw_rule=combined_text,
        story_slug=story_slug,
        voice=voice,
        requested_lang=lang,
        target_duration=target_duration,
        bgm_override=bgm_override or ("quirky" if (is_parody or is_pbb or is_sports) else None),
        house_style_override=house_style_override,
        research_dossier=research_dossier,
        cast_override=(cast, names),
        explicit_cards=explicit_cards,
        town_overrides=town_overrides,
    )
    story.title = f"Sa Bayang Ito: {topic_clean[:46]}"
    story.rule = raw_prompt.strip()
    return _enforce_sa_bayang_ito_and_quality(story)


def _build_custom_story_storyboard(
    raw_rule: str,
    story_slug: str,
    voice: str,
    requested_lang: str,
    target_duration: float,
    bgm_override: Optional[str],
    house_style_override: Optional[str],
    research_dossier: Optional[dict[str, Any]] = None,
    cast_override: Optional[tuple[list[CharacterConfig], dict[str, str]]] = None,
    explicit_cards: Optional[list[dict[str, Any]]] = None,
    town_overrides: Optional[dict[str, Any]] = None,
) -> StoryConfig:
    """Build a 100% pure, non-merged Roblox-Cinema storyboard directly from a user's full custom story."""
    lang = _detect_text_language(raw_rule, requested_lang)
    seed = _seed_from_text(raw_rule)
    rng = random.Random(seed)
    if cast_override is not None:
        cast, names = cast_override
    else:
        cast, names = _extract_custom_story_cast(raw_rule, rng)
        _apply_research_to_cast(cast, research_dossier)
    cast_by_id = {c.id: c for c in cast}
    lead_name = names["lead"]
    lead_first = lead_name.split()[0]
    friend_name = names["friend"]
    vis_world = ((research_dossier or {}).get("visual") or {}).get("world") or {}
    pref_locs = [l for l in (vis_world.get("preferred_locations") or []) if l in VALID_LOCATIONS]

    r_l = raw_rule.lower()
    is_comedy = _has_word(
        r_l,
        [
            "meme", "livestream", "viral", "funny", "comedy", "catchphrase", "punchline",
            "carinderia", "joke", "laugh", "prank", "following", "social", "media", "fame",
            "royal", "title", "share", "tawa", "biro", "nakakatawa", "sikat", "uncle", "kapatid",
            "pbb", "big brother", "housemates", "marites", "collab", "eviction", "parody",
        ],
    )
    is_thriller = (not is_comedy) and _has_word(
        r_l,
        [
            "murder", "killer", "ghost", "monster", "zombie", "curse", "horror", "blood",
            "dead", "demon", "haunted", "trapped", "secret", "bunker", "apocalypse",
            "multo", "sumpa", "halimaw", "dugo", "patay", "nakakatakot", "higante", "higanteng", "giant",
        ],
    )

    # Extract quoted catchphrase & format cleanly across up to 3 balanced screen lines (NEVER clipped!)
    q_match = re.search(r'["\u201c]([^"\u201d]{5,90})["\u201d]', raw_rule)
    catchphrase = q_match.group(1).strip().rstrip(".,!") if q_match else lead_name.upper()
    cp_parts = [p.strip().upper() for p in catchphrase.split(",") if p.strip()]
    if len(cp_parts) >= 2:
        full_screen_phrase = "\n".join(cp_parts[:3])
    else:
        full_screen_phrase = f"{catchphrase.upper()[:28]}\nLIVE!"
    hashtag_label = (
        str(vis_world.get("billboard_label") or "").strip()
        or f"#{re.sub(r'[^A-Za-z0-9]', '', lead_name).upper()[:12]}"
    )

    if explicit_cards:
        cards = list(explicit_cards)
        if 0 < target_duration <= 45 and len(cards) > 4:
            cards = [cards[0], cards[2], cards[-2], cards[-1]]
    else:
        base_beats = _split_custom_story_beats(raw_rule)
        if 0 < target_duration <= 45:
            target_scenes = max(4, min(6, len(base_beats)))
        elif target_duration <= 105:
            target_scenes = max(6, min(10, len(base_beats) + 3))
        else:
            target_scenes = max(8, min(14, len(base_beats) * 2 + 2))
        cards = _expand_custom_story_beats(base_beats, raw_rule, names, lang, is_comedy, target_scenes)
    n_cards = len(cards)

    # Smart voice-language alignment if user kept default Tagalog built-in voice on an English story
    effective_voice = voice
    if effective_voice == "creatory-free-tl-male" and lang == "en":
        effective_voice = "creatory-free-en-male"
    elif effective_voice == "creatory-free-tl-female" and lang == "en":
        effective_voice = "creatory-free-en-female"
    elif effective_voice == "creatory-free-en-male" and lang == "tl":
        effective_voice = "creatory-free-tl-male"
    elif effective_voice == "creatory-free-en-female" and lang == "tl":
        effective_voice = "creatory-free-tl-female"

    bgm_mood: Literal["mysterious", "tense", "quirky", "eerie"] = (
        bgm_override
        if bgm_override in ("mysterious", "tense", "quirky", "eerie")
        else ("quirky" if is_comedy else ("eerie" if is_thriller else "mysterious"))
    )

    # Guarantee fresh, distinct background biome & color palette compared to recent stories!
    recent_biomes, recent_palettes, _ = _recent_story_visual_signature(exclude_slug=story_slug, limit=2)
    fresh_palettes = [p for p in REGIONAL_PALETTES if p[0].lower() not in recent_palettes]
    palette = rng.choice(fresh_palettes if fresh_palettes else REGIONAL_PALETTES)
    all_biomes = ["coastal_bay", "heritage_pueblo", "forest_barrio", "mountain_valley", "metro_city"]
    fresh_biomes = [b for b in all_biomes if b not in recent_biomes]
    default_biome = (
        "metro_city"
        if _has_word(r_l, ["office", "government", "skyscraper", "manila", "bgc", "makati", "city hall"])
        else rng.choice(fresh_biomes if fresh_biomes else all_biomes)
    )
    town = TownConfig(
        seed=seed,
        biome=default_biome,
        house_style=house_style_override if house_style_override in ("colorful_suburb", "tiered_wealth", "dense_street", "quiet_barrio") else "colorful_suburb",
        house_height_mode="varied",
        road_layout="main_street",
        streetlight_color="#ffd98a",
        has_cars=True,
        has_trees=True,
        palette=palette,
    )
    _apply_research_to_town(town, research_dossier, house_style_override)
    if town_overrides:
        if town_overrides.get("biome") in VALID_BIOMES:
            town.biome = town_overrides["biome"]
        if (not house_style_override or house_style_override == "auto") and town_overrides.get("house_style") in VALID_HOUSE_STYLES:
            town.house_style = town_overrides["house_style"]
        if isinstance(town_overrides.get("palette"), list) and len(town_overrides["palette"]) >= 4:
            town.palette = town_overrides["palette"]

    INDOOR_SET_LOCS = {"house_interior", "school_classroom", "luxury_mansion", "control_room", "vault_corridor", "abandoned_station", "underground_vault"}
    OUTDOOR_SET_LOCS = {"main_street", "town_plaza", "night_market", "park_bridge", "harbor_pier", "forest_shrine", "rooftop"}

    elder_is_creature = ("elder" in cast_by_id and cast_by_id["elder"].species != "human")
    kid_is_creature = ("kid" in cast_by_id and cast_by_id["kid"].species != "human")

    scenes: list[SceneConfig] = []
    for idx, card in enumerate(cards):
        txt = card["text"]
        tl = txt.lower()
        role = card.get("role", "")
        is_first = idx == 0
        is_last = idx == n_cards - 1
        is_climax = idx == n_cards - 2 or role == "climax_punchline"

        # 1. Location: honor explicit card location first, otherwise match text & researched world!
        if card.get("location") in VALID_LOCATIONS:
            loc = card["location"]
        elif is_first:
            loc = pref_locs[0] if (pref_locs and pref_locs[0] in ("harbor_pier", "forest_shrine", "main_street", "town_plaza", "luxury_mansion", "rooftop")) else "main_street"
        elif role == "street_fame":
            loc = "main_street"
        elif role == "livestream_reaction":
            loc = "house_interior"
        elif role == "office_beat" or (_has_word(tl, ["office", "government", "waiting", "school", "classroom", "desk", "opisina", "pila"]) and not _has_word(tl, ["carinderia", "lunch"])):
            loc = "school_classroom"
        elif role == "carinderia_beat" or _has_word(tl, ["carinderia", "lunch", "food", "eat", "restaurant", "market", "store", "shop", "karinderya", "tindahan"]):
            loc = "night_market"
        elif _has_word(tl, ["beach", "ocean", "sea", "island", "harbor", "pier", "surf", "surfer", "boat", "bangka", "fisherman", "dagat", "isla"]):
            loc = "underwater_dome" if _has_word(tl, ["underwater", "pearl", "coral", "diver", "deep", "ilalim", "aquarium"]) else "harbor_pier"
        elif _has_word(tl, ["forest", "mountain", "jungle", "shrine", "volcano", "baguio", "sagada", "hiking", "gubat", "bundok"]):
            loc = "forest_shrine"
        elif _has_word(tl, ["rooftop", "skyscraper", "tower", "burning", "fire", "building", "balcony", "bubong"]):
            loc = "rooftop" if not is_first else "main_street"
        elif _has_word(tl, ["hospital", "clinic", "lab", "laboratory", "scientist", "police", "station", "control", "radar", "confession"]):
            loc = "control_room"
        elif _has_word(tl, ["mansion", "palace", "billionaire", "luxury", "rich", "hotel", "ballroom", "pool"]):
            loc = "luxury_mansion"
        elif _has_word(tl, ["alley", "dark", "chase", "midnight", "eskinita", "crime"]):
            loc = "dark_alley"
        elif role in ("viral_spread", "climax_punchline") or _has_word(tl, ["livestream", "stream", "live", "internet", "viral", "video", "camera", "share", "views", "followers", "following", "social", "media", "feed"]):
            loc = "monitor_command" if (role in ("viral_spread", "climax_punchline") or is_climax or is_last) else "house_interior"
        elif _has_word(tl, ["bunker", "vault", "tunnel", "door", "eviction"]):
            loc = "vault_corridor"
        elif _has_word(tl, ["plaza", "town", "crowd", "strangers", "royal", "title", "everywhere", "recognize", "street", "corner", "credentials"]):
            loc = "town_plaza" if idx % 2 == 0 else "main_street"
        elif _has_word(tl, ["home", "house", "room", "sister", "family", "bahay"]):
            loc = "house_interior"
        elif pref_locs:
            loc = pref_locs[idx % len(pref_locs)]
        else:
            loc = ["town_plaza", "park_bridge", "rooftop", "harbor_pier", "house_interior"][idx % 5]

        # 2. Lighting Mood
        if card.get("mood") in ("day", "sunset", "night", "storm", "warm_indoor", "red_alert"):
            mood = card["mood"]
        elif is_comedy:
            mood = "warm_indoor" if loc in ("house_interior", "school_classroom", "luxury_mansion") else ("night" if loc == "control_room" else "day")
        elif is_thriller:
            mood = "red_alert" if is_climax else ("night" if idx >= n_cards // 2 else "sunset")
        else:
            mood = "warm_indoor" if loc in ("house_interior", "school_classroom", "luxury_mansion") else ("sunset" if idx >= n_cards // 2 else "day")

        is_outdoor_loc = loc in OUTDOOR_SET_LOCS
        is_indoor_loc = loc in INDOOR_SET_LOCS

        # 3. Determine who is on stage FIRST so camera framing & two-shot secondary targets match cleanly!
        has_quote = '"' in txt or "'" in txt or "\u201c" in txt
        is_livestream_beat = _has_word(tl, ["livestream", "stream", "live", "camera", "video", "following", "social", "feed"])
        is_carinderia_beat = loc == "night_market"
        is_office_beat = loc == "school_classroom"

        if "show_elder" in card:
            mentions_elder = bool(card["show_elder"])
        else:
            mentions_elder = (
                is_carinderia_beat
                or is_office_beat
                or (elder_is_creature and (idx in (1, 2, 4) or is_climax or loc in ("control_room", "vault_corridor", "forest_shrine", "rooftop", "monitor_command")))
            )

        if "show_friend" in card:
            mentions_friend = bool(card["show_friend"])
        else:
            mentions_friend = (not (is_carinderia_beat or is_office_beat)) and (
                friend_name.split()[0].lower() in tl
                or _has_word(tl, ["sister", "brother", "friend", "she", "her"])
                or (loc == "house_interior" and idx in (1, 2, 3))
                or loc == "monitor_command"
            )

        if "show_kid" in card:
            mentions_kid = bool(card["show_kid"])
        else:
            mentions_kid = (not (is_carinderia_beat or is_office_beat)) and (
                names["kid"].split()[0].lower() in tl
                or _has_word(tl, ["nephew", "kid", "child", "uncle", "angel"])
                or (kid_is_creature and idx in (2, 3))
                or is_last
            )

        # 4. Dynamic Roblox-Blender Camera Choreography (indoor-safe + giant/robot-aware!)
        forced_shot = card.get("shot")
        if forced_shot == "wide_establishing":
            shot = "wide_establishing"
            if loc == "luxury_mansion":
                cam = CameraConfig(shot="wide_establishing", target=(0.0, 2.3, 1.4), distance=9.4, height=3.6)
            elif loc == "rooftop":
                cam = CameraConfig(shot="wide_establishing", target_character="lead", distance=9.2, height=3.9)
            else:
                cam = CameraConfig(shot="wide_establishing", target_character="lead", distance=10.5, height=4.4)
            beat = "hook" if is_first else "normal_life"
        elif forced_shot == "orbit":
            shot = "orbit"
            if loc == "underwater_dome":
                # Keep camera cleanly INSIDE the glass dome (radius 7.0 centered at z=-3.5) so no white dome rib blocks the cast!
                cam = CameraConfig(shot="wide_establishing", target=(0.0, 2.4, -2.5), distance=5.2, height=3.0)
                shot = "wide_establishing"
            else:
                cam = CameraConfig(shot="orbit", target_character="lead", distance=9.0, height=3.8)
            beat = "temptation" if idx > n_cards // 2 else "normal_life"
        elif forced_shot == "two_shot_interaction":
            shot = "two_shot_interaction"
            sec_id = "elder" if (mentions_elder and not mentions_friend) else ("friend" if mentions_friend else "elder")
            cam_dist = 8.8 if (sec_id == "elder" and elder_is_creature) else 7.8
            cam = CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character=sec_id, distance=cam_dist, height=3.3)
            beat = "lore" if idx >= 2 else "hook"
        elif forced_shot == "corridor_push":
            shot = "corridor_push"
            cam = CameraConfig(shot="corridor_push", target_character="lead", distance=7.8, height=2.9)
            beat = "escalation"
        elif forced_shot == "screen_tilt_reveal":
            shot = "screen_tilt_reveal"
            cam = CameraConfig(shot="screen_tilt_reveal", target_character="lead", distance=8.0, height=3.0)
            beat = "climax" if is_climax else ("outro" if is_last else "escalation")
        elif forced_shot == "closeup_reaction":
            shot = "closeup_reaction"
            cam = CameraConfig(shot="closeup_reaction", target_character="lead", distance=5.2, height=2.5)
            beat = "outro" if is_last else "escalation"
        elif forced_shot == "drone_dive" and not is_indoor_loc:
            shot = "drone_dive"
            cam = CameraConfig(shot="drone_dive", target=(0.0, 2.2, -12.0), distance=18.0, height=16.0)
            beat = "hook"
        elif is_first:
            if is_indoor_loc:
                shot = "wide_establishing"
                cam = CameraConfig(shot="wide_establishing", target=(0.0, 2.5, 0.2), distance=9.4, height=3.8)
            else:
                shot = "drone_dive"
                cam = CameraConfig(shot="drone_dive", target=(0.0, 2.2, -12.0), distance=18.0, height=16.0)
            beat = "hook"
        elif idx == 1 and is_outdoor_loc:
            shot = "back_to_front_hero"
            cam = CameraConfig(shot="back_to_front_hero", target_character="lead", distance=6.5, height=2.6)
            beat = "hook"
        elif loc == "monitor_command":
            shot = "screen_tilt_reveal"
            cam = CameraConfig(shot="screen_tilt_reveal", target_character="lead", distance=7.8, height=2.9)
            beat = "climax" if is_climax else ("outro" if is_last else "escalation")
        elif loc == "vault_corridor":
            shot = "corridor_push"
            cam = CameraConfig(shot="corridor_push", target_character="lead", distance=7.5, height=2.8)
            beat = "escalation"
        elif is_last:
            shot = "closeup_reaction"
            cam = CameraConfig(shot="closeup_reaction", target_character="lead", distance=4.9, height=2.5)
            beat = "outro"
        elif is_outdoor_loc and _has_word(tl, ["strangers", "everywhere", "recognize", "crowd", "chasing", "run", "escape", "walk", "corner", "title"]):
            shot = "crowd_part_track" if idx % 2 == 0 else "front_chase_pullback"
            cam = CameraConfig(shot=shot, target_character="lead", distance=7.6, height=2.8)
            beat = "chase" if not is_comedy else "escalation"
        elif loc in ("night_market", "town_plaza") and idx % 2 == 0:
            shot = "dutch_overhead"
            cam = CameraConfig(shot="dutch_overhead", target_character="lead", distance=8.5, height=4.4)
            beat = "normal_life"
        elif loc in ("house_interior", "school_classroom", "control_room", "luxury_mansion"):
            shot = "two_shot_interaction"
            sec_id = "elder" if (mentions_elder and not mentions_friend) else ("friend" if mentions_friend else "elder")
            cam = CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character=sec_id, distance=8.2, height=3.2)
            beat = "hook" if idx == 1 else "lore"
        else:
            shot = "closeup_reaction" if idx % 2 == 1 else "wide_establishing"
            cam = CameraConfig(shot=shot, target_character="lead", distance=6.0 if shot == "closeup_reaction" else 11.0, height=2.5 if shot == "closeup_reaction" else 4.6)
            beat = "temptation" if idx > n_cards // 2 else "normal_life"

        # 5. Bespoke 3D Story Set-Piece Props & Dynamic Wall Signage!
        scene_props: list[SceneProp] = list(card.get("props") or [])
        board_label: Optional[str] = card.get("board_label")
        if not scene_props:
            if loc == "house_interior" and _has_word(tl, ["livestream", "stream", "live", "camera", "video", "following", "social", "internet", "phrase"]):
                scene_props.append(SceneProp(type="livestream_rig", position=(0.0, 0.0, -2.1), scale=1.0, label="● LIVE"))
            elif loc == "night_market":
                scene_props.append(SceneProp(type="carinderia_stall", position=(0.0, 0.0, -3.2), scale=1.0, label="CARINDERIA"))
            elif loc == "school_classroom":
                board_label = board_label or ("CITY HALL OFFICE" if _has_word(tl, ["office", "government", "waiting", "line"]) else "COMMUNITY HALL")
                scene_props.append(SceneProp(type="office_counter", position=(0.0, 0.0, -2.5), scale=1.0, label="NOW SERVING #42"))
            elif loc == "main_street" and not is_first and is_comedy:
                scene_props.append(SceneProp(type="viral_billboard", position=(0.0, 0.0, -10.8), scale=0.95, label=hashtag_label))

        # 6. Dynamic Crowd Mode
        if card.get("crowd_mode") is not None:
            crowd_mode = card["crowd_mode"]
        else:
            crowd_mode = "none"
            if loc in ("main_street", "town_plaza", "night_market", "monitor_command"):
                if is_comedy and (_has_word(tl, ["strangers", "recognize", "everywhere", "crowd", "carinderia", "viral", "fame", "share", "meme", "title", "street", "lunch", "plaza"]) or is_climax or is_last or idx == 1):
                    crowd_mode = "townsfolk_cheer"
                elif is_thriller and idx >= n_cards // 2:
                    crowd_mode = "townsfolk_bow" if is_last else ("civilians_run" if idx == 1 else "townsfolk_stare")

        # 7. Characters on stage with location-accurate dry-floor placement & giant/robot-safe spacing!
        lead_expr = card.get("lead_expr") or (
            "laugh" if (is_comedy and (is_climax or is_last))
            else ("happy" if (is_comedy and is_first)
                  else ("shocked" if _has_word(tl, ["spirals", "escape", "recognize", "out loud", "viral", "staring", "shocked", "chanted", "announced", "nadulas", "nabuking"])
                        else ("suspicious" if idx >= 3 else "curious")))
        )
        lead_act = card.get("lead_action")
        if not lead_act or lead_act not in VALID_ACTIONS:
            if is_comedy and (is_climax or is_last):
                lead_act = "celebrate"
            elif shot in ("drone_dive", "crowd_part_track"):
                lead_act = "walk"
            elif shot == "front_chase_pullback":
                lead_act = "sprint_camera"
            elif shot == "back_to_front_hero":
                lead_act = "walk_and_stop"
            elif is_carinderia_beat:
                lead_act = "eat_lunch"
            elif is_comedy and (is_office_beat or (is_livestream_beat and mentions_friend and not is_climax) or _has_word(tl, ["escapes", "escape", "spirals", "nadulas"])):
                lead_act = "facepalm"
            elif has_quote:
                lead_act = "talk"
            else:
                lead_act = "wave" if is_first else "idle"

        elder_scale = cast_by_id["elder"].scale if "elder" in cast_by_id else 1.0
        extra_gap = 0.65 if (mentions_elder and elder_scale >= 1.7) else 0.0
        base_y = 1.1 if loc == "underwater_dome" else 0.0

        # Location-safe coordinates (dry poolside deck in luxury_mansion, interior dome floor in underwater_dome, etc.)!
        if loc == "luxury_mansion":
            lead_pos = (-1.15 if mentions_friend else 0.0, 0.0, 2.45)
            lead_rot = 20 if mentions_friend else 0
        elif loc == "underwater_dome":
            lead_pos = (-1.25 if mentions_friend else 0.0, base_y, -2.35)
            lead_rot = 18 if mentions_friend else 0
        elif loc == "control_room":
            lead_pos = (-1.55 - extra_gap * 0.3, 0.0, 0.95)
            lead_rot = 38
        elif loc == "vault_corridor":
            lead_pos = (-1.2 if mentions_elder else 0.0, 0.0, -4.6)
            lead_rot = 18 if mentions_elder else 0
        elif loc == "monitor_command":
            lead_pos = (-1.35 if (mentions_friend or mentions_elder) else 0.0, 0.0, 0.25)
            lead_rot = 14 if (mentions_friend or mentions_elder) else 0
        elif shot == "drone_dive":
            lead_pos = (0.0, 0.0, 1.4)
            lead_rot = 180
        elif shot == "back_to_front_hero":
            lead_pos = (0.0, 0.0, 2.2)
            lead_rot = 0
        elif mentions_friend or mentions_elder:
            lead_pos = (-1.55 - extra_gap * 0.5, 0.0, 0.75)
            lead_rot = 44
        else:
            lead_pos = (0.0, 0.0, 0.6)
            lead_rot = 0

        chars: list[SceneCharacterState] = [
            SceneCharacterState(
                id="lead",
                position=lead_pos,
                rotation_y=lead_rot,
                start_expression="neutral" if idx < 2 else "curious",
                expression=lead_expr,
                reaction_at=0.32,
                action=lead_act,
                move_to=(0.0, 0.0, -3.5) if shot == "drone_dive" else ((0.0, 0.0, 0.0) if shot == "back_to_front_hero" else ((0.0, 0.0, 3.2) if shot in ("crowd_part_track", "front_chase_pullback") else None)),
                look_at="elder" if (mentions_elder and not mentions_friend and loc in ("control_room", "vault_corridor")) else ("friend" if (mentions_friend and loc not in ("monitor_command", "main_street", "town_plaza", "luxury_mansion")) else "camera"),
                speaking=has_quote and (is_climax or is_last or (not mentions_friend and not mentions_elder)),
            )
        ]

        if mentions_friend and shot not in ("drone_dive", "front_chase_pullback"):
            if loc == "luxury_mansion":
                f_pos = (1.15, 0.0, 2.45)
                f_rot = -20
            elif loc == "underwater_dome":
                f_pos = (1.25, base_y, -2.35)
                f_rot = -18
            elif loc == "monitor_command":
                f_pos = (1.35, 0.0, 0.25)
                f_rot = -14
            elif shot == "back_to_front_hero":
                f_pos = (2.4, 0.0, -2.2)
                f_rot = -38
            else:
                f_pos = (1.55, 0.0, 0.75)
                f_rot = -44
            f_act = "film_phone" if (is_livestream_beat or loc == "monitor_command") else ("celebrate" if (is_comedy and is_last) else ("point_cheer" if is_comedy else "talk"))
            chars.append(
                SceneCharacterState(
                    id="friend",
                    position=f_pos,
                    rotation_y=f_rot,
                    expression="laugh" if is_comedy else "curious",
                    action=f_act,
                    look_at="camera" if loc in ("monitor_command", "luxury_mansion", "underwater_dome") else "lead",
                    speaking=has_quote and not is_climax and not is_last and not mentions_elder,
                )
            )

        if mentions_kid and shot not in ("drone_dive", "front_chase_pullback", "back_to_front_hero"):
            if loc == "underwater_dome":
                k_pos = (0.0, base_y, -3.7)
            elif loc == "rooftop":
                k_pos = (0.0, 0.0, -1.35)
            elif loc == "monitor_command":
                k_pos = (0.05, 0.0, -0.85)
            else:
                k_pos = (0.0, 0.0, -1.25)
            chars.append(
                SceneCharacterState(
                    id="kid",
                    position=k_pos,
                    rotation_y=0,
                    expression="happy" if is_comedy else "curious",
                    action="celebrate" if (is_comedy and is_last) else ("wave" if is_comedy else "idle"),
                    look_at="camera" if loc in ("monitor_command", "underwater_dome", "rooftop") else "lead",
                )
            )

        if mentions_elder and shot not in ("drone_dive", "front_chase_pullback"):
            if loc == "control_room":
                e_pos = (1.65 + extra_gap * 0.35, 0.0, -1.35)
                e_rot = -28
            elif loc == "vault_corridor":
                e_pos = (1.35, 0.0, -7.2)
                e_rot = -18
            elif loc == "monitor_command":
                # Towering Robot Kuya / Giant Elder stands heroically center-back behind lead & friend!
                e_pos = (0.0, 0.0, -2.85)
                e_rot = 0
            elif is_office_beat:
                e_pos = (1.55, 0.0, -1.2)
                e_rot = -42
            else:
                e_pos = (1.85 + extra_gap, 0.0, -0.35 if mentions_friend else 0.55)
                e_rot = -38
            e_act = card.get("elder_action") or ("point_cheer" if is_comedy else "talk")
            if e_act not in VALID_ACTIONS:
                e_act = "talk"
            chars.append(
                SceneCharacterState(
                    id="elder",
                    position=e_pos,
                    rotation_y=e_rot,
                    expression="laugh" if (is_comedy and loc == "monitor_command") else ("suspicious" if not is_comedy else "happy"),
                    action=e_act,
                    look_at="camera" if loc == "monitor_command" else "lead",
                    speaking=has_quote and (loc in ("control_room", "vault_corridor") or not mentions_friend),
                )
            )

        # 8. Giant 3D Screen Text when in monitor_command
        scr_txt = card.get("screen_text")
        scr_alert = bool(card.get("screen_alert", False))
        if loc == "monitor_command" and not scr_txt:
            if is_last:
                scr_txt = f"SHARE THE VIDEO!\n{lead_first.upper()} LIVE" if is_comedy else f"PHASE 2\n{lead_first.upper()}"
            elif is_climax:
                scr_txt = full_screen_phrase if is_comedy else f"ALERT:\n{lead_first.upper()}"
            else:
                scr_txt = f"VIRAL TRENDING!\n{lead_name.upper()}" if is_comedy else f"SEARCH NAME:\n{lead_name.upper()}"
            scr_alert = is_thriller and (is_climax or is_last)

        sfx_list = (
            ["whoosh", "chime"] if is_comedy
            else (["red_klaxon", "vine_boom"] if scr_alert else ["whoosh", "riser"])
        )
        word_count = max(6, len(txt.split()))
        est_dur = round(max(5.2, min(14.0, word_count / 2.5 + 1.2)), 1)

        scenes.append(
            SceneConfig(
                id=f"s{idx + 1:02d}_{beat}",
                beat=beat,
                location=loc,
                duration=est_dur,
                mood=mood,
                fog_density=0.05 if is_comedy else 0.16,
                narration=txt,
                camera=cam,
                characters=chars,
                props=scene_props,
                sfx=sfx_list,
                transition="cut" if idx == 0 else ("flash" if is_climax else "cross_dissolve"),
                screen_text=scr_txt,
                screen_alert=scr_alert,
                door_open=bool(card.get("door_open", loc == "vault_corridor" and is_climax)),
                vault_label=card.get("vault_label") or (lead_first.upper()[:12] if loc == "vault_corridor" else None),
                board_label=board_label,
                crowd_mode=crowd_mode,
            )
        )

    short_title = " ".join(raw_rule.strip().split()[:7])
    return StoryConfig(
        slug=story_slug,
        title=f"{lead_name}: {short_title}",
        rule=raw_rule.strip(),
        language=lang,
        voice=effective_voice,
        voice_rate="+4%",
        bgm_mood=bgm_mood,
        target_duration=target_duration,
        town=town,
        cast=cast,
        scenes=scenes,
        research_brief=_compact_research_brief(research_dossier),
    )


def _is_prohibition_rule(rule: str) -> bool:
    r = rule.lower().strip()
    return any(r.startswith(k) or f" {k} " in f" {r} " for k in ["bawal", "huwag", "wag", "ipagbabawal", "kailangang"])


def _build_archetype(
    clean_rule: str,
    town_name: str,
    lead: str,
    lead_honorific: str,
    friend: str,
    elder: str,
    kid: str,
    world: dict[str, Any],
    directives: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Build a premise-specific narrative bible aligned with the user's 'What you want' brief, cast & world."""
    d = directives or {}
    r = f"{clean_rule} {d.get('raw', '')}".lower()
    is_law = _is_prohibition_rule(clean_rule)
    hub_tagalog = {
        "night_market": "pamilihan",
        "town_plaza": "plasa",
        "harbor_pier": "pantalan",
        "forest_shrine": "gubat",
    }.get(world["hub_loc"], "bayan")

    # 0b. VIRAL TIKTOK "IN THIS TOWN" GIANTS / GIANT ROBOTS / MONSTERS (only when no custom hero superpower brief overrides it!)
    if not (d.get("custom_power_desc") or _detect_story_superpower(clean_rule.lower())[0] != "none") and _has_word(clean_rule.lower(), ["giant", "giants", "higante", "higanteng", "dambuhala", "dambuhalang", "titan", "robot", "robots", "mecha", "cyborg", "monster", "monsters", "halimaw", "alien", "aliens", "angel", "anghel", "demon", "demonyo", "demonyong", "knight", "mandirigma"]):
        is_robot_story = _has_word(r, ["robot", "robots", "mecha", "cyborg", "machine", "android"])
        is_giant_story = _has_word(r, ["giant", "giants", "higante", "higanteng", "dambuhala", "dambuhalang", "titan", "taller than buildings"])
        creature_tl = "higanteng robot" if (is_robot_story and is_giant_story) else ("mga robot" if is_robot_story else ("mga higante" if is_giant_story else "mga halimaw"))
        return {
            "kind": "creature_titan",
            "bgm_mood": "tense",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "red_alert",
            "sky_anomaly": "red_moon",
            "prop_type": "warning_sign",
            "prop_label": "TITAN ALERT" if is_giant_story else ("ROBOT ZONE" if is_robot_story else "MONSTER ZONE"),
            "secret_loc": "monitor_command",
            "house_height_mode": "tiered_extreme" if is_robot_story else "varied",
            "streetlight_color": "#38bdf8" if is_robot_story else "#ff9e64",
            "climax_light": "#ef4444",
            "cold_open": f"Sa bayang ito, {clean_rule}... at bawat gabi ay yumayanig ang buong {town_name} sa mga yabag ng {creature_tl}! Ang pangalan ko ay {lead}.",
            "hook_intro": f"Mula nang lumitaw ang {creature_tl} na mas matangkad pa sa mga gusali, bawat pamilya sa {town_name} ay sumusunod sa mahigpit na batas upang makaligtas!",
            "personal_stake": f"Sa ilalim ng lupa at sa gitna ng lungsod, iba-iba ang mundo ng mga nakatira—may mga nagtatago sa salamin, may mga bakal na pader, at may lihim na bantay.",
            "home_dialogue": f"Hingal na nagbabala si {friend}: '{lead}, huwag kang gagawa ng kahit isang ingay kapag dumaan sila!' Ngunit napansin ni {lead} na hindi sila sinusugod ng {creature_tl}!",
            "elder_lore": f"Tumayo sa harap nila ang dambuhalang si {elder}—nagniningning ang mga mata nito habang nagbabala na may mas malalim na lihim sa likod ng batas ng {town_name}!",
            "rooftop_clue": f"Mula sa pinakamataas na gusali, nakita ni {lead} ang kumikislap na senyas sa dibdib ng dambuhalang nilalang—parang nakakonekta ito sa buong bayan!",
            "bridge_clue": f"Iniabot ng batang si {kid} ang isang kumikinang na metal core: '{lead_honorific} {lead}, nahulog po ito mula sa dambuhalang bantay kanina!'",
            "curfew_panic": f"Pagsapit ng gabi, umalingawngaw ang sirena sa buong {town_name} at nagtakbuhan ang lahat nang yumanig ang kalsada sa bawat hakbang!",
            "alley_sneak": f"Habang nagtatago ang lahat, lakas-loob na tinahak ni {lead} ang gitna ng kalsada patungo sa dambuhalang anino sa dulo ng {hub_tagalog}.",
            "friend_warn": f"Biglang sumulpot si {friend}: '{lead}, bumalik ka! Diretso silang nakatingin sa atin!' Pero nang huminto sila, yumuko ang mga nilalang sa harap ni {lead}!",
            "kid_danger": f"Itinuro ni {kid} ang higanteng bakal na pinto sa ilalim ng bayan kung saan nagmumula ang kulay-asul at pulang liwanag!",
            "eruption": f"Nang idikit ni {lead} ang kanyang kamay sa dambuhalang pinto, biglang bumukas ang lihim na kontrol at nasilaw ang buong pasilyo!",
            "rescue": f"Sa loob ay tumambad ang dambuhalang control center na may daan-daang live monitor na nagbabantay sa bawat kalye ng {town_name}!",
            "violation": f"Lumapit si {lead} sa main terminal at tiningnan ang master blueprint ng buong bayan—at biglang lumabas ang sarili niyang pangalan sa screen!",
            "closeup_terror": f"Sa isang iglap, nagpulang-dugo ang lahat ng monitor! Tumunog ang alarma: 'SYSTEM OVERRIDE — COMMANDER RETURNED!'",
            "loophole": f"Humarap si {lead} nang pumasok ang mga higante, robot, at halimaw sa likod niya—hindi sila sumusugod, kundi naghihintay ng kanyang utos!",
            "chamber_reveal": f"Tumambad ang lumang hologram ni {elder}: 'Hindi ginawa ang mga nilalang na ito para wasakin ang bayan—ginawa sila para protektahan ang buong {town_name} mula sa panganib sa labas!'",
            "confession": f"Doon nalaman ni {lead} ang nakakagulat na katotohanan: ang buong {town_name} ay buhay lamang dahil sa dambuhalang tagapagtanggol na kinatatakutan nila!",
            "climax_sky": f"Sabay-sabay na lumuhod ang mga higante at dambuhalang bantay sa harap ni {lead} habang nagbibilang ang higanteng screen: sampu, siyam, walo!",
            "outro_cta": f"Bumukas na ang lahat ng pinto ng {town_name} at nagsimula na ang Phase Two! Kung ikaw si {lead}, anong ipag-uutos mo sa mga higante at robot? I-comment mo!",
        }

    # 0. BUNKER / ZOMBIE APOCALYPSE / SUBJECT ZERO (Viral Roblox-Blender Cinema Flagship!)
    if _has_word(r, ["bunker", "zombie", "apocalypse", "subject zero", "silong", "ilalim ng lupa"]):
        return {
            "kind": "bunker_apocalypse",
            "bgm_mood": "eerie",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "red_alert",
            "sky_anomaly": "red_moon",
            "prop_type": "warning_sign",
            "prop_label": "BUNKER 100",
            "secret_loc": "monitor_command",
            "house_height_mode": "varied",
            "streetlight_color": "#ff9e64",
            "climax_light": "#ef4444",
            "cold_open": f"Sa bayan ng {town_name}, lahat ng tao ay may sariling bunker sa ilalim ng lupa... maliban sa akin. Ang pangalan ko ay {lead}.",
            "hook_intro": f"Sampung taon na ang nakalipas nang magsimula ang delubyo ng mga zombie sa {town_name}. Bawat pamilya ay binigyan ng kanya-kanyang taguan—pero walang dalawang bunker ang magkapareho!",
            "personal_stake": f"Sa ilalim ng lupa, bawat pinto ay may kakaibang mundo: may bunker na nasa ilalim ng dagat, may gintong mansyon, at may nakakatakot na kulungan ng katahimikan.",
            "home_dialogue": f"Ang Bunker Number One ay purong salamin sa ilalim ng malalim na karagatan—kung saan pinapanood lang ng mga nakatira ang lumalangoy na mga isda habang ligtas sila sa panganib!",
            "elder_lore": f"Ang Bunker Number Seven naman ay parang palasyo ni {elder}: may gintong chandelier, mainit na swimming pool, at walang katapusang handaan habang nagugutom ang nasa labas!",
            "rooftop_clue": f"Pero ang Bunker Number Sixty-Six ay may isandaang bakal na pinto—at sabi nila, ni isa man ay walang nakapagbukas ng pinakahuling pinto sa dulo ng pasilyo!",
            "bridge_clue": f"Habang parang hari ang buhay ng iba sa ilalim ng lupa, ako? Sa abandonadong gasolinahan lang ako natutulog sa ibabaw ng karton, nagtatago gabi-gabi!",
            "curfew_panic": f"Pero isang gabi habang sumisilip ako sa bintana, may napansin akong kakaiba sa mga naglalakad na nilalang sa labas ng kalsada!",
            "alley_sneak": f"Hinahabol nila ang kahit sinong makita nila sa kalsada ng {town_name}... pero tuwing dadaan ako sa gitna nila, hindi nila ako sinasaktan!",
            "friend_warn": f"Sa halip na umatake, bigla silang hihinto, dahan-dahang lilingon, at tititig nang diretso sa mga mata ko na parang kilala nila ako!",
            "kid_danger": f"Kaya isang gabi, nagpasya akong sundan sila—at dinala nila ako sa ilalim ng abandonadong gusali, patungo sa isang higanteng bakal na pinto: Bunker One Hundred!",
            "eruption": f"Nanginginig kong idinampi ang palad ko sa malamig na bakal ng Bunker One Hundred... at sa isang nakakasilaw na puting liwanag, kusa itong bumukas!",
            "rescue": f"Sa loob ay tumambad ang daan-daang security monitor na nakatutok sa bawat bunker ng buong {town_name}, at isang higanteng screen sa gitna!",
            "violation": f"Nakalista roon ang pangalan ng bawat taong nabubuhay sa lungsod... pero nang i-type ko ang pangalan kong {lead}, walang lumabas kundi isang babala!",
            "closeup_terror": f"Biglang nagkulay-dugo ang lahat ng monitor! 'SUBJECT ZERO HAS RETURNED! LAHAT NG BUNKER, SIMULAN ANG LOCKDOWN!'",
            "loophole": f"Paglingon ko sa likuran, daan-daang nilalang ang nakapalibot sa akin—pero hindi sila umaatake! Nakatingin sila sa akin na parang matagal na nila akong hinihintay!",
            "chamber_reveal": f"Biglang nag-play ang isang lumang video ng siyentipikong si {elder} na may hawak na sanggol... ang sanggol na iyon ay AKO, na may tatak na: THE FIRST INFECTED!",
            "confession": f"Doon ko tuluyang naunawaan ang katotohanan! Hindi ginawa ang mga bunker para protektahan ang mga tao sa mga zombie—ginawa ito para protektahan silang lahat MULA SA AKIN!",
            "climax_sky": f"Sa kauna-unahang pagkakataon sa loob ng sampung taon, sabay-sabay silang lumuhod sa harap ko—kasabay ng bagong mensahe: SUBJECT ZERO ACTIVATED! Sampu... siyam... walo!",
            "outro_cta": f"Isa-isang bumukas ang lahat ng pinto ng bunker sa buong {town_name}, at may bumulong sa dilim: 'Nagsimula na ang Phase 2.' Kung ikaw si {lead}, ililigtas mo pa ba sila? I-comment mo!",
        }

    # 0c. SUPERHERO / SAVIOUR / SUPERPOWER EPIC (100% Driven by 'What you want': custom power, outfit, enemy, twist, ending!)
    custom_pow = (d.get("custom_power_desc") or "").strip()
    hero_pow_det = d.get("power_visual_type") or _detect_story_superpower(r)[0]
    if (custom_pow or hero_pow_det != "none") and not _has_word(clean_rule.lower(), ["bunker", "zombie", "apocalypse", "anino", "manika", "numero", "countdown"]):
        pow_tl_map = {
            "lightning": "kidlat",
            "fire": "apoy",
            "ice": "yelo",
            "telekinesis": "lakas ng isip",
            "energy_beam": "sinag ng enerhiya",
            "flight": "lakas ng hangin at paglipad",
            "time_freeze": "kapangyarihan sa oras",
            "shield_dome": "kalasag ng liwanag",
            "shadow_aura": "kapangyarihan ng anino",
            "golden_aura": "gintong kapangyarihan",
        }
        is_bball = d.get("prop_item") == "basketball" or "basketball" in custom_pow.lower()
        pow_tl = custom_pow if custom_pow else pow_tl_map.get(hero_pow_det, "kidlat")
        look_bits = [x for x in (d.get("hair_phrase_tl"), d.get("outfit_phrase_tl")) if x]
        look_intro = f"—kilala sa kanyang {' at '.join(look_bits)}—" if look_bits else "—"
        enemy_desc = (d.get("enemy_desc") or "").strip()
        enemy_intro = f"{elder} ({enemy_desc})" if (enemy_desc and elder.lower() not in enemy_desc.lower() and len(enemy_desc.split()) > 2) else elder
        feel_tone = d.get("feel_tone") or "mystery"
        twist_txt = (d.get("twist_text") or "").strip()
        ending_txt = (d.get("ending_text") or "").strip()
        extra_beats = [b for b in (d.get("extra_beats") or []) if b and b.lower() not in (custom_pow.lower(), enemy_desc.lower())]

        if is_bball:
            s1 = f"Sa bayang ito ng {town_name}, kilalanin si {lead}{look_intro}isang ordinaryong manlalaro na biglang nagising ang kakaibang kapangyarihan gamit ang {pow_tl} upang iligtas ang lahat!"
            s3 = f"Mula sa tuktok ng bubong sa {town_name}, pinaikot ni {lead} ang kanyang nagbabagang {pow_tl} habang dumadaloy ang nakakabulag na enerhiya sa kanyang mga palad!"
            s5 = f"Biglang lumitaw ang malupit na kalabang si {enemy_intro} at tinangkang saktan si {kid}—ngunit agad humarang si {lead} at naglabas ng kumikinang na kalasag ng enerhiya gamit ang kanyang {pow_tl}!"
            s6 = f"Sa isang malakas na pagtalon na parang dambuhalang dunk, lumipad si {lead} sa ibabaw ng tulay at mga gusali ng {town_name} habang nag-iiwan ng nagbabagang bakas ng {pow_tl} sa hangin!"
            s7 = f"Bumagsak si {lead} sa gitna ng pangunahing kalsada nang parang thunder dunk—at yumanig ang buong kalye na nagpaurong sa mga alagad ni {elder}!"
            s9 = f"Pinagsama ni {lead} ang buong lakas ng kanyang {pow_tl} at ibinato ang dambuhalang nagbabagang tira ng enerhiya na tumama nang direkta kay {elder}!"
        else:
            s1 = f"Sa bayang ito ng {town_name}, kilalanin si {lead}{look_intro}isang bayani na biglang nagising ang taglay na kapangyarihan gamit ang {pow_tl} upang iligtas ang buong bayan!"
            s3 = f"Mula sa tuktok ng bubong sa {town_name}, naramdaman ni {lead} ang nakakabulag na lakas ng {pow_tl} na dumadaloy at kumikislap sa kanyang mga palad!"
            s5 = f"Biglang lumitaw ang malupit na kalabang si {enemy_intro} at tinangkang saktan si {kid}—ngunit agad humarang si {lead} gamit ang kalasag ng enerhiya ng {pow_tl}!"
            s6 = f"Sa isang malakas na pagtalon, lumipad si {lead} sa ibabaw ng tulay at mga gusali ng {town_name} habang nag-iiwan ng kumikislap na bakas ng {pow_tl} sa hangin!"
            s7 = f"Bumagsak si {lead} sa gitna ng pangunahing kalsada nang may napakalakas na yanig mula sa {pow_tl}—at napaurong ang lahat ng panganib sa harap niya!"
            s9 = f"Pinagsama ni {lead} ang buong lakas ng {pow_tl} sa kanyang dalawang kamay at nagpakawala ng dambuhalang sinag ng enerhiya na tumama nang direkta kay {elder}!"

        s2 = f"Tahimik at masigla noon ang bawat kalye ng {town_name}, hanggang sa dumilim ang ulap at sumalakay ang mapanganib na banta ni {enemy_intro}!"
        s4 = f"Nagbabala si {friend}: '{lead}, sinusugod ni {elder} ang pamilihan—delikado!' Ngunit ngumiti si {lead}: 'Hindi ko hahayaang masaktan ang mga taga-{town_name} habang hawak ko ang {pow_tl}!'"
        s8 = (
            f"Ngunit doon lumabas ang nakakagulat na katotohanan: {twist_txt}!"
            if twist_txt
            else f"Sa isang kisap-mata, naglaho si {lead} at biglang sumulpot sa likuran ni {elder} sa gilid ng pantalan bago pa ito makaganti!"
        )
        s10 = (
            f"Sa huli, nagtagumpay si {lead}: {ending_txt}! Naghiyawan sina {friend}, {kid}, at buong {town_name}!"
            if ending_txt
            else f"Nawasak ang masamang plano ni {elder} at muling sumikat ang araw sa buong {town_name}! Naghiyawan sina {friend}, {kid}, at lahat ng mamamayan sa tagumpay ni {lead}!"
        )
        s11 = f"Nakatayo ngayon si {lead} sa tuktok ng {town_name} habang nagliliyab pa rin ang kapangyarihan ng {pow_tl}—pero may mas malakas pang kalaban na parating! Ready ka na ba sa Part 2? I-comment mo!"

        # If user wrote extra custom plot notes in 'What you want' (not already used), weave them into s2/s4!
        if extra_beats and not twist_txt and len(extra_beats) >= 2:
            s4 = f"Nang lumala ang sitwasyon sa {town_name}, {extra_beats[-1]} Sigaw ni {friend}: '{lead}, ikaw na lang ang pag-asa natin!'"

        return {
            "kind": "superhero_saviour",
            "bgm_mood": "eerie" if feel_tone == "scary" else ("quirky" if feel_tone == "daily_life" else "tense"),
            "hook_mood": "night" if feel_tone == "scary" else "day",
            "day_mood": "sunset" if feel_tone == "scary" else "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "storm",
            "sky_anomaly": "purple_rift",
            "prop_type": "warning_sign",
            "prop_label": f"{town_name.upper()} HERO",
            "secret_loc": "town_plaza",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": d.get("power_color_hint") or "#38bdf8",
            "cold_open": s1,
            "hook_intro": s2,
            "personal_stake": s3,
            "home_dialogue": s4,
            "elder_lore": s5,
            "rooftop_clue": s6,
            "bridge_clue": s7,
            "curfew_panic": s8,
            "alley_sneak": s9,
            "friend_warn": s10,
            "kid_danger": s11,
            "eruption": "",
            "rescue": "",
            "violation": "",
            "closeup_terror": "",
            "loophole": "",
            "chamber_reveal": "",
            "confession": "",
            "climax_sky": "",
            "outro_cta": s11,
        }

    # 0d. USER-DRIVEN 'WHAT YOU WANT' CUSTOM STORY (for non-superhero Daily life / Mystery / Scary / Explainer briefs!)
    if d.get("has_notes") and not _has_word(clean_rule.lower(), ["bunker", "zombie", "apocalypse", "anino", "manika", "numero", "countdown", "ulan", "tahimik"]):
        feel_tone = d.get("feel_tone") or "daily_life"
        look_bits = [x for x in (d.get("hair_phrase_tl"), d.get("outfit_phrase_tl")) if x]
        look_txt = f" na may {' at '.join(look_bits)}" if look_bits else ""
        beats = list(d.get("extra_beats") or [])
        main_idea = beats[0] if beats else d.get("raw", clean_rule)
        mid_idea = beats[1] if len(beats) > 1 else f"Unti-unting napansin ni {friend} na may mas malalim na kuwento sa likod ng ginagawa ni {lead}."
        twist_txt = d.get("twist_text") or (beats[2] if len(beats) > 2 else f"Doon nabunyag ang lihim na matagal nang itinatago sa {town_name}!")
        ending_txt = d.get("ending_text") or (beats[-1] if len(beats) > 3 else f"Sa huli, hindi malilimutan ng buong {town_name} ang aral mula sa kuwento ni {lead}!")
        enemy_txt = d.get("enemy_desc") or elder
        is_scary = feel_tone == "scary"
        is_explainer = feel_tone == "explainer"
        return {
            "kind": "custom",
            "bgm_mood": "eerie" if is_scary else ("quirky" if feel_tone == "daily_life" else "mysterious"),
            "hook_mood": "night" if is_scary else "day",
            "day_mood": "sunset" if is_scary else "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "eerie" if is_scary else "sunset",
            "sky_anomaly": "red_moon" if is_scary else "none",
            "prop_type": "warning_sign",
            "prop_label": town_name.upper(),
            "secret_loc": "town_plaza",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": "#f97316",
            "cold_open": (
                f"Sa bayang ito ng {town_name}, alam mo ba ang totoong kuwento tungkol kay {lead}{look_txt}? {main_idea}"
                if is_explainer
                else f"Sa bayang ito ng {town_name}, kilalanin si {lead}{look_txt}. {main_idea}"
            ),
            "hook_intro": f"Noong una ay parang simpleng araw lang ito sa {town_name}, pero mabilis na nagbago ang lahat nang lumabas ang tungkol kay {clean_rule}!",
            "personal_stake": mid_idea,
            "home_dialogue": f"Nagtanong si {friend}: '{lead}, sigurado ka ba sa nakita natin?' Sagot ni {lead}: 'Kailangan nating alamin ang totoo bago pa mahuli ang lahat!'",
            "elder_lore": f"Humarap sa kanila si {enemy_txt} at nagsalita nang seryoso tungkol sa hindi inaasahang pangyayari sa {town_name}.",
            "rooftop_clue": f"Mula sa mataas na bahagi ng {town_name}, nakita ni {lead} ang eksaktong palatandaan na magdudugtong sa buong kuwento!",
            "bridge_clue": f"Lumapit si {kid} at ibinigay ang huling piraso ng ebidensya: '{lead_honorific} {lead}, tignan po ninyo ito!'",
            "curfew_panic": f"Pagsapit ng gabi sa {town_name}, biglang bumilis ang tibok ng dibdib ng lahat habang papalapit ang malaking rebelasyon!",
            "alley_sneak": f"Nagpatuloy si {lead} sa gitna ng tahimik na kalye upang harapin nang direkta ang katotohanan.",
            "friend_warn": f"Sumunod si {friend}: '{lead}, handa ka na ba sa malalaman natin?' Tumango si {lead} at naglakad pasulong.",
            "kid_danger": f"Nakatutok ang mga mata ni {kid} at ng buong {town_name} sa susunod na mangyayari!",
            "eruption": f"Biglang nagbago ang ihip ng hangin—at doon lumabas ang pinakamalaking rebelasyon: {twist_txt}",
            "rescue": f"Kumilos agad si {lead} nang buong puso upang ayusin ang sitwasyon at protektahan ang mga mahal niya sa buhay!",
            "violation": f"Hindi makapaniwala sina {friend} at {elder} sa ginawang desisyon ni {lead} sa harap ng buong bayan!",
            "closeup_terror": f"Sa isang tahimik ngunit matinding sandali, nagkatitigan sila habang unti-unting naglilinaw ang lahat: {twist_txt}",
            "loophole": f"Doon naisip ni {lead} ang natatanging paraan upang tapusin nang maayos ang lahat ng nangyari sa {town_name}!",
            "chamber_reveal": f"Lahat ng tanong mula simula ng kuwento ay biglang nasagot sa isang hindi inaasahang tagpo!",
            "confession": f"Inamin ni {elder} ang buong dahilan sa harap nina {lead} at {friend}—at naging emosyonal ang buong paligid.",
            "climax_sky": f"Sa wakas, dumating ang pinakahihintay na wakas: {ending_txt}",
            "outro_cta": f"{ending_txt} Kung ikaw si {lead}, ano ang mararamdaman mo? I-comment mo sa baba!",
        }

    # 1. LIVING SHADOWS / MIDNIGHT DOPPELGANGERS
    if _has_word(r, ["anino", "shadow", "shadows", "hatinggabi", "midnight"]):
        return {
            "kind": "shadow",
            "bgm_mood": "eerie",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "eerie",
            "sky_anomaly": "red_moon",
            "prop_type": "glowing_shadow",
            "prop_label": "12:00 AM",
            "secret_loc": "underground_vault",
            "house_height_mode": "varied",
            "streetlight_color": "#ff9e64",
            "climax_light": "#c084fc",
            "cold_open": f"'Patayin mo ang flashlight mo, {kid}—gumagalaw na ang sarili mong anino sa semento!' garalgal na bulong ni {lead} habang nagtatago sila sa dilim.",
            "hook_intro": f"Dalawampu't apat na oras bago ang gabing iyon, tila payapang bayan lang ang {town_name}. Ngunit may kilabot na katotohanan dito: {clean_rule}.",
            "personal_stake": f"Isang taon na kasing nawawala ang kapatid ni {lead}, pero tuwing hatinggabi ay nakikita pa rin nilang naglalakad nang mag-isa ang anino nito sa {hub_tagalog}.",
            "home_dialogue": f"Pagpasok sa loob, agad na isinara ni {friend} ang pinto. '{lead}, takpan mo ang lahat ng siwang ng ilaw!' Ngunit matigas na sumagot si {lead}, 'Paano kung buhay pa siya at humihingi ng tulong sa atin?'",
            "elder_lore": f"Bumuntong-hininga si {elder} at nagsalita nang mahina: 'Kapag nahawakan ka ng sarili mong anino pagsapit ng alas-dose, magpapalit kayo ng pwesto—siya ang mabubuhay sa araw, at ikaw ang makukulong sa dilim!'",
            "rooftop_clue": f"Habang nagmamasid si {lead}, napansin niya na lahat ng humihiwalay na anino sa {town_name} ay iisa lang ang pinupuntahan—ang lumang lagusan sa likod ng {hub_tagalog}!",
            "bridge_clue": f"Iniabot ng batang si {kid} ang isang basag na lente. '{lead_honorific} {lead}, nakita ko po ang anino ni {elder} kaninang tanghali... humihingi ito ng tulong kahit nakangiti naman si {elder}!'",
            "curfew_panic": f"Nang sumapit ang alas-onse singkwenta'y singko ng gabi, nagtakbuhan na sa loob ng bahay ang buong {town_name} upang magpatay ng ilaw bago tumunog ang kampana!",
            "alley_sneak": f"Ngunit sa halip na magtago, sinundan ni {lead} sa madilim na daanan ang nag-iisang aninong may suot na kwintas ng kanyang nawawalang kapatid.",
            "friend_warn": f"Hinabol siya ni {friend} at hinila sa balikat! '{lead}, tatlong segundo na lang bago mag-hatinggabi!' Sigaw naman ni {lead}, 'Teka lang—tignan mo kung saan pumapasok ang mga anino!'",
            "kid_danger": f"Biglang umalingawngaw ang iyak sa labas! Naiwan pala si {kid}, at dahan-dahan nang bumabangon mula sa lupa ang sarili niyang maitim na anino!",
            "eruption": f"Tumunog ang kampana ng hatinggabi! Nagkulay-ube ang buwan, at sabay-sabay na humiwalay sa lupa ang daan-daang aninong may nagbabagang mga mata!",
            "rescue": f"Walang pag-aatubiling sumugod si {lead} upang agawin si {kid} bago pa ito tuluyang mahila ng sariling anino pailalim sa sahig!",
            "violation": f"Ngunit nang madaanan sila ng sinag ng poste, biglang humaba ang anino ni {lead} at mahigpit na hinawakan ang kanyang bukung-bukong!",
            "closeup_terror": f"Nanlamig ang buong katawan ni {lead} nang ngumisi ang sarili niyang anino—at nagsalita ito gamit ang eksaktong boses niya!",
            "loophole": f"Biglang naalala ni {lead} ang batas ng liwanag! 'Walang mabubuong anino kung ganap na madilim ang paligid!' Agad na binato ni {friend} ang pangunahing fuse box ng mga poste: 'Ngayon na, {lead}, takbo!'",
            "chamber_reveal": f"Nang mamatay ang lahat ng ilaw, naglaho ang humahabol na anino—at nabuksan nila ang lihim na silid sa ilalim ng {town_name}, kung saan nakatayo si {elder} sa harap ng mga higanteng salamin!",
            "confession": f"Napaatras si {elder} nang makita sila: 'Kalahati ng mga nakatira sa ibabaw ng {town_name} ngayon ay mga anino na lang! At ang mga tunay ninyong kapamilya... ay narito sa loob ng salamin at naghihintay makalaya!'",
            "climax_sky": f"Mula sa likod ng salamin, kumatok ang nawawalang kapatid ni {lead} at itinuro ang gintong susi na magpapalaya sa lahat—ngunit muling lumiwanag ang pulang buwan!",
            "outro_cta": f"Hawak na ngayon ni {lead} ang susing magbubukas sa mga salamin, pero kapag binasag niya ito, lalabas din ang libo-libong ligaw na anino! Kung ikaw si {lead}, bubuksan mo ba ito? I-comment mo at abangan ang Part 2!",
        }

    # 2. COUNTDOWN NUMBERS ABOVE HEADS
    if _has_word(r, ["numero", "oras", "ulo", "mabubuhay", "edad", "countdown"]):
        return {
            "kind": "timer",
            "bgm_mood": "tense",
            "hook_mood": "day",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "red_alert",
            "sky_anomaly": "red_moon",
            "prop_type": "clock_tower",
            "prop_label": "00:12:00",
            "secret_loc": "control_room",
            "house_height_mode": "tiered_extreme",
            "streetlight_color": "#ffe066",
            "climax_light": "#ef4444",
            "cold_open": f"'Labindalawang minuto na lang ang natitira sa ibabaw ng ulo mo, {kid}!' nanginginig na sigaw ni {lead} habang kumikislap na sa kulay-pula ang numero ng bata.",
            "hook_intro": f"Sa bayan ng {town_name}, mulat ang lahat sa isang nakakakilabot na hiwaga: {clean_rule}.",
            "personal_stake": f"Kaninang umaga ay may limampung taon pa sa ibabaw ng ulo ni {kid}, ngunit pagdaan nila sa {hub_tagalog} ay bigla na lang itong naubos nang walang dahilan!",
            "home_dialogue": f"Umiiyak na nagsabi si {friend}, 'Walang sinuman ang nakakaligtas kapag umabot sa sero ang numero!' Ngunit napansin ni {lead} ang kakaiba: 'Bakit tuwing nababawasan ang oras natin, lalong kumikinang ang tore sa gitna ng bayan?'",
            "elder_lore": f"Seryosong nagbabala si {elder}: 'Huwag kang magtatanong tungkol sa tore, {lead}. Lahat ng nagtangkang umakyat doon ay biglang naging sero ang numero sa isang iglap!'",
            "rooftop_clue": f"Nagmasid si {lead} mula sa itaas at natuklasang may siyam na raang taon na nakasulat sa ulo ng iilang makapangyarihan sa {town_name}!",
            "bridge_clue": f"Ipinakita ni {kid} ang napulot niyang bakal na pulseras: '{lead_honorific} {lead}, tuwing tumutunog po ang kampana, umiinit ang bakal na ito at umaakyat ang usok papunta sa tore!'",
            "curfew_panic": f"Pagsapit ng takip-silim, nagkagulo ang mga tao sa {town_name} nang sabay-sabay na mabawasan ng limang oras ang numero ng bawat ordinaryong residente!",
            "alley_sneak": f"Sinundan ni {lead} sa madilim na daanan ang makapal na kableng kumukonekta mula sa mga poste patungo sa ilalim ng tore ng orasan.",
            "friend_warn": f"Humahangos na sumunod si {friend}: '{lead}, limang minuto na lang ang natitira kay {kid}!' Sagot ni {lead}, 'Nandito sa likod ng pader na ito ang kumukuha ng oras niya!'",
            "kid_danger": f"Napaluhod na si {kid} habang nagbibilang pababa sa huling animnapung segundo ang pulang liwanag sa ibabaw ng kanyang ulo!",
            "eruption": f"Umalingawngaw ang sirena at nagkulay-dugo ang kalangitan habang hinihigop ng higanteng makina ang natitirang lakas ng mga nasa labas!",
            "rescue": f"Sumugod si {lead} sa gitna ng mga kumikislap na sinag upang yakapin at itakbo si {kid} bago tuluyang maglaho ang huling numero nito!",
            "violation": f"Biglang tumutok kay {lead} ang pulang lente ng tore—at maging ang sarili niyang numero ay nagsimulang bumagsak nang napakabilis!",
            "closeup_terror": f"Kitang-kita sa mata ni {lead} ang repleksyon ng sarili niyang oras na umaandar pababa: sampung segundo, siyam, walo!",
            "loophole": f"Biglang isinuot ni {lead} ang bakal na pulseras sa kable ng poste! 'Kung hinihigop ng tore ang oras sa kuryente, ibabalik natin ang daloy!' Sigaw ni {friend}, 'Hilahin mo na ang pingga!'",
            "chamber_reveal": f"Sumabog ang pinto ng lihim na control room at tumambad ang libo-libong garapon ng kumikinang na oras—at sa gitna nito ay nakatayo si {elder}!",
            "confession": f"Napaluhod si {elder} sa harap nila: 'Hindi para sa amin ang iniipong oras! Ibinabayad namin ito buwan-buwan sa nilalang sa ilalim ng lupa upang hindi nito palubugin ang buong {town_name}!'",
            "climax_sky": f"Sa pagtigil ng makina, bumalik ang limampung taon ni {kid}—ngunit biglang yumanig ang buong kalupaan at bumukas ang pulang bitak sa kalangitan!",
            "outro_cta": f"Nailigtas ni {lead} si {kid}, ngunit gising na ang pinagkakautangan ng buong {town_name}! Kung ikaw si {lead}, isasakripisyo mo ba ang isa para sa buong bayan o lalaban ka? I-comment mo sa baba para sa Part 2!",
        }

    # 3. CURSED DOLL SHOP / FORBIDDEN SMILE OR LAUGH
    if _has_word(r, ["manika", "ngiti", "ngumiti", "tawa", "tumawa", "tindahan", "doll", "smile"]):
        return {
            "kind": "doll_smile",
            "bgm_mood": "eerie",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "eerie",
            "sky_anomaly": "purple_rift",
            "prop_type": "warning_sign",
            "prop_label": "BAWAL NGUMITI",
            "secret_loc": "underground_vault",
            "house_height_mode": "varied",
            "streetlight_color": "#fca5a5",
            "climax_light": "#ec4899",
            "cold_open": f"'Kagatin mo ang labi mo, {kid}—huwag na huwag kang ngingiti kahit tawagin niya ang pangalan ni Nanay!' bulong ni {lead} habang may kumakatok na porselanang kamay sa dilim.",
            "hook_intro": f"Sa lumang bayan ng {town_name}, may isang kilabot na babala na sinusunod ng bawat pamilya: {clean_rule}.",
            "personal_stake": f"Noong nakaraang buwan kasi, biglang tumawa ang pinsan ni {lead}—at kinabukasan ay nakita na lang nilang nakadispley sa lumang tindahan ang isang manikang kamukhang-kamukha nito!",
            "home_dialogue": f"Mahigpit na hinawakan ni {friend} ang kamay ni {lead}. 'Huwag ka nang lalapit sa tindahang iyon!' Ngunit sagot ni {lead}, 'Nakita ko ang mata ng manika kanina, {friend}... kumurap ito at lumuha!'",
            "elder_lore": f"Nanginginig na nagkwento si {elder}: 'Sa oras na ngumiti ka sa harap ng pulang parol ng tindahan, kukunin ng manika ang iyong mukha at boses—habang ang kaluluwa mo ang maiipit sa loob ng porselana!'",
            "rooftop_clue": f"Habang nakamasid si {lead}, nakita niyang tuwing hatinggabi ay kusang umiikot ang ulo ng mga manika sa bintana na parang nagbabantay sa buong {town_name}!",
            "bridge_clue": f"Iniabot ni {kid} ang isang lumang susing tanso: '{lead_honorific} {lead}, nahulog po ito mula sa bulsa ng lalaking laging nakangiti pero hindi naman kumukurap!'",
            "curfew_panic": f"Nang bumukas ang pulang ilaw ng lumang tindahan pagsapit ng gabi, nagtakbuhan pauwi ang mga tao habang nakatakip ng panyo ang kanilang mga bibig!",
            "alley_sneak": f"Dumaan nang palihim si {lead} sa madilim na daanan sa likod ng tindahan upang hanapin kung saan dinadala ang mga bagong gawang manika.",
            "friend_warn": f"Biglang sumulpot si {friend} na namumutla: '{lead}, nawawala si {kid}!' Sigaw ni {lead}, 'Narinig niya ang music box—papunta siya sa tapat ng tindahan ngayon din!'",
            "kid_danger": f"Nakatayo si {kid} na parang nahipnotismo habang dahan-dahang bumubuka ang kanyang labi upang ngumiti sa harap ng kumikinang na manika!",
            "eruption": f"Kumislap ang lilang bitak sa langit at umalingawngaw ang nakakakilabot na tugtog ng music box sa buong {town_name}!",
            "rescue": f"Patakbong humarang si {lead} at tinakpan ang mga mata ni {kid} bago pa tuluyang mabuo ang ngiti sa mukha ng bata!",
            "violation": f"Ngunit hinarap sila ng isang higanteng aninong hugis-manika na pilit binabanat ang mukha ni {lead} upang mapangiti!",
            "closeup_terror": f"Tagaktak ang pawis ni {lead} habang nararamdaman niyang naninigas na parang malamig na porselana ang kanyang mga daliri!",
            "loophole": f"Biglang inilabas ni {lead} ang basag na salamin mula sa bulsa! 'Ang sumpa ay tumatalab sa unang ngumingiti sa salamin!' Itinapat niya ito sa mukha ng manika, at sigaw ni {friend}, 'Bumalik sa sarili niyang mukha ang sumpa!'",
            "chamber_reveal": f"Nabasag ang porselanang bantay at nabuksan nila ang lihim na silid sa ilalim ng lupa, kung saan daan-daang manika ang nakahanay sa harap ni {elder}!",
            "confession": f"Umiiyak na nagsabi si {elder}: 'Hindi ko sila ginustong ikulong! May sinaunang sumpa ang lupa ng {town_name}—kapag walang bagong ngiti na naiaalay sa estante, guguho ang buong bayan!'",
            "climax_sky": f"Nagsimulang magbitak ang lupa ng {town_name} habang sabay-sabay na humihingi ng saklolo ang boses mula sa loob ng mga manika!",
            "outro_cta": f"Kailangan ngayong pumili ni {lead}: palalayain ba niya ang mga nakakulong na kaluluwa kahit gumuho ang {town_name}, o isasara niya muli ang tindahan? I-comment mo ang sagot mo at abangan ang Part 2!",
        }

    # 4. BLUE RAIN / FORBIDDEN SKY PHENOMENON
    if _has_word(r, ["ulan", "umuulan", "asul", "langit", "tumingala", "ulap", "buwan", "bituin"]):
        return {
            "kind": "sky_rain",
            "bgm_mood": "eerie",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "storm",
            "alert_mood": "eerie",
            "sky_anomaly": "giant_eye",
            "prop_type": "clock_tower",
            "prop_label": "6:00 PM",
            "secret_loc": "control_room",
            "house_height_mode": "varied",
            "streetlight_color": "#38bdf8",
            "climax_light": "#38bdf8",
            "cold_open": f"'Huwag mong hahayaang pumatak iyan sa balat mo, {kid}—malilimutan mo pati ang pangalan ko!' sigaw ni {lead} habang sumisilong sila sa ilalim ng sira-sirang bubong.",
            "hook_intro": f"Bago sumiklab ang gabing iyon, tila mapayapang paraiso ang bayan ng {town_name}. Ngunit may kakaibang panganib mula sa kalangitan dito: {clean_rule}.",
            "personal_stake": f"Mula kasi nang abutan sa labas ang nanay ni {lead} noong nakaraang taon, hindi na nito nakilala kahit ang sarili niyang mga anak!",
            "home_dialogue": f"Mahigpit ang pakiusap ni {friend}: '{lead}, isara na natin ang mga bintana!' Ngunit tugon ni {lead}, 'Bakit sa tuwing nangyayari ito sa langit, may naririnig akong ugong ng makina mula sa tore?'",
            "elder_lore": f"Nagbabala nang seryoso si {elder}: 'Huwag mong pagdudahan ang kalangitan, {lead}. Sinumang sumubok tumitig o sumalo sa liwanag ng ulap ay nawawalan ng lahat ng alaala!'",
            "rooftop_clue": f"Nagmasid nang palihim si {lead} bago dumilim, at sa pamamagitan ng salamin ay nakakita siya ng bakal na simboryo sa likod ng mga ulap!",
            "bridge_clue": f"Ipinakita ni {kid} ang isang maliit na bote na may kumikinang na asul na patak: '{lead_honorific} {lead}, kapag tinapat po ito sa ilaw, may lumalabas na larawan ng lumang siyudad!'",
            "curfew_panic": f"Biglang dumilim ang ulap at tumunog ang sirena sa {town_name}—kaya nagtakbuhan ang lahat ng residente upang makasilong bago bumagsak ang kakaibang liwanag at ambon!",
            "alley_sneak": f"Ngunit dumaan si {lead} sa silong ng makipot na eskinita upang marating ang pinakapuno ng tore.",
            "friend_warn": f"Hinabol siya ni {friend} na may dalang kapote: '{lead}, nasa labas pa si {kid}!' Sigaw ni {lead}, 'Halika, kailangan natin siyang maabutan bago bumukas ang ulap!'",
            "kid_danger": f"Nadapa si {kid} at nabitawan ang kanyang panangga habang nagsisimula nang bumukas ang dambuhalang mata ng liwanag sa langit!",
            "eruption": f"Bumuhos ang nakakasilaw na asul na sinag sa buong {town_name} kasabay ng malakas na kulog na yumanig sa bawat gusali!",
            "rescue": f"Tumakbo si {lead} habang nakayuko at ibinalot ang sariling jacket kay {kid} upang iligtas ang bata mula sa patak at sinag ng langit!",
            "violation": f"Ngunit nadaplisan ang braso ni {lead}—at sa isang iglap ay nagsimulang manlabo sa kanyang isipan ang mukha ng sarili niyang ina!",
            "closeup_terror": f"Nanginginig na hinawakan ni {lead} ang kanyang sentido habang pilit nilalabanan ang pagkabura ng kanyang mga alaala!",
            "loophole": f"Naalala ni {lead} ang repleksyon sa tubig! 'Hindi tayo pwedeng tumingin nang direkta sa taas, pero makikita natin sa repleksyon ang lihim na pinto ng tore!' Sigaw ni {friend}, 'Ayun ang bakal na pinto!'",
            "chamber_reveal": f"Pagpasok nila sa lihim na control room, tumambad ang daan-daang tangke ng kumikinang na alaala ng mga taga-{town_name}—at si {elder} ang nagpapatakbo ng makina!",
            "confession": f"Umiiyak na ipinagtapat ni {elder}: 'Ang buong {town_name} ay nasa ilalim ng artipisyal na simboryo! Binubura namin ang alaala ng mga nakakakita sa langit dahil wala nang natitirang ligtas na mundo sa labas!'",
            "climax_sky": f"Nagkaroon ng malaking bitak ang pekeng kalangitan at sumilip mula sa labas ang isang hindi maipaliwanag na bagong mundo!",
            "outro_cta": f"Hawak ni {lead} ang switch na magbabalik sa alaala ng kanyang ina at ng buong {town_name}—pero mabubuksan din nito ang simboryo! Pipindutin mo ba ito kung ikaw si {lead}? I-comment mo at abangan ang Part 2!",
        }

    # 5. FORBIDDEN SOUND / SILENCE / RED ALERT
    if _has_word(r, ["magsalita", "tahimik", "boses", "ingay", "pula", "red", "ilaw", "red light"]):
        return {
            "kind": "silence",
            "bgm_mood": "tense",
            "hook_mood": "red_alert",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "red_alert",
            "sky_anomaly": "red_moon",
            "prop_type": "red_signal_beam",
            "prop_label": "TAHIMIK!",
            "secret_loc": "control_room",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": "#ff1e1e",
            "cold_open": f"'Pigilan mo ang paghinga mo, {kid}—naririnig ng pulang poste kahit ang tibok ng dibdib natin!' halos walang boses na bulong ni {lead} sa dilim.",
            "hook_intro": f"Sa umaga ay masigla at maingay pa ang bayan ng {town_name}. Ngunit may mahigpit na batas dito na sinusunod ng lahat: {clean_rule}.",
            "personal_stake": f"Mula kasi nang mapasigaw sa gulat ang tatay ni {lead} isang gabi, tinangay ito ng pulang liwanag at hindi na muling nakauwi pa.",
            "home_dialogue": f"Bago lumubog ang araw, isinara ni {friend} ang mga bintana: '{lead}, mag-sign language na lang tayo mamaya!' Ngunit sagot ni {lead}, 'May nakita akong mikropono sa loob ng poste—hindi multo ang nakikinig sa atin!'",
            "elder_lore": f"Mahigpit na nagbabala si {elder}: 'Kahit kaluskos ng tsinelas o hikbi ng bata ay sapat na upang bumagsak ang pulang sinag mula sa tore. Huwag kang magkakamaling sumubok!'",
            "rooftop_clue": f"Sinilip ni {lead} ang mga linya ng kuryente at nakitang lahat ng mikropono sa {town_name} ay patungo sa lumang estasyon sa ilalim ng lupa!",
            "bridge_clue": f"Iniabot ni {kid} ang isang maliit na pito na bakal: '{lead_honorific} {lead}, kapag hinagis po natin ang tumutunog na bakal sa kabilang kanto, doon po kaya pupunta ang pulang ilaw?'",
            "curfew_panic": f"Biglang kumurap ang mga bumbilya at sabay-sabay na nagtakbuhan ang mga tao bago tuluyang magpalit sa kulay-dugo ang buong {town_name}!",
            "alley_sneak": f"Naglakad nang naka-medyas lamang si {lead} sa dilim upang hindi makalikha ng kahit katiting na yabag sa semento.",
            "friend_warn": f"Hinawakan siya ni {friend} at pabulong na nagbabala: '{lead}, lumabas si {kid} para habulin ang pusa niya!' Pabulong ding sumagot si {lead}, 'Kunin mo ang bakal na tubo—ililigtas natin siya!'",
            "kid_danger": f"Sa gitna ng pulang liwanag, napatid si {kid} sa isang tuyong sanga—at umalingawngaw ang malutong na lagutok sa buong katahimikan!",
            "eruption": f"Sa isang iglap, bumaling ang lahat ng pulang spotlight at tumutok nang direkta sa nanginginig na batang si {kid}!",
            "rescue": f"Tumakbo si {lead} at buong lakas na sumigaw mula sa malayo upang sa kanya lumipat ang pulang sinag sa halip na sa bata!",
            "violation": f"Bumagsak ang nakakasilaw na pulang sinag sa paanan ni {lead} habang umaangal ang sirena sa buong {town_name}!",
            "closeup_terror": f"Habol ang hininga ni {lead} habang dahan-dahang lumalapit sa kanya ang nakakabulag na lente mula sa dilim!",
            "loophole": f"Inihagis ni {lead} ang bakal na kampanilya sa loob ng mahabang tubo! 'Kapag umalingawngaw ang tunog sa lahat ng sulok nang sabay-sabay, malilito ang sensor!' Sigaw ni {friend}, 'Gumana—nagkabanggaan ang mga sinag!'",
            "chamber_reveal": f"Habang sira ang mga sensor, nabuksan nila ang bakal na pinto ng control room at nadatnan doon si {elder} na nakabantay sa radar ng lindol at tunog!",
            "confession": f"Nanginginig na inamin ni {elder}: 'Ang katahimikan ay hindi batas ng gobyerno! May higanteng nilalang na natutulog sa ilalim ng {town_name}—at kapag naingayan ito ng sabay-sabay na boses, lalamunin nito ang buong bayan!'",
            "climax_sky": f"Kasabay ng pagkasira ng mga poste, nagsimulang umugong nang malalim ang lupa at bumukas ang pulang usok sa dulo ng {hub_tagalog}!",
            "outro_cta": f"Nalaman na ni {lead} ang nakakakilabot na dahilan ng katahimikan, pero paano nila papatigilin ang nilalang na nagigising na ngayon? I-comment mo ang ideya mo at abangan ang Part 2!",
        }

    # 6. GENERAL ADAPTIVE MYSTERY / CUSTOM LAW OR CURSE
    rule_desc = f"may mahigpit na utos na {clean_rule}" if is_law else f"umiiral ang kakaibang pangyayaring {clean_rule}"
    breach_line = (
        f"Dahil sa pagsagip niya kay {kid}, direktang nabali ang utos ng bayan na {clean_rule}!"
        if is_law
        else f"Sa gitna ng kaguluhan, tuluyang kumalat sa buong {town_name} ang kinatatakutang hiwaga—{clean_rule}!"
    )
    return {
        "kind": "custom",
        "bgm_mood": "mysterious",
        "hook_mood": "sunset",
        "day_mood": "day",
        "dusk_mood": "sunset",
        "night_mood": "night",
        "alert_mood": "eerie",
        "sky_anomaly": "purple_rift",
        "prop_type": "warning_sign",
        "prop_label": "BABALA!",
        "secret_loc": "control_room",
        "house_height_mode": "varied",
        "streetlight_color": "#ffd98a",
        "climax_light": "#c084fc",
        "cold_open": f"'Kumapit ka sa akin, {kid}—huwag kang bibitaw kahit anong makita mo sa labas!' pabulong na babala ni {lead} habang kumikislap ang babala sa dilim.",
        "hook_intro": f"Dalawampu't apat na oras bago ang gabing iyon, payapa pang tignan ang bayan ng {town_name}. Ngunit sa likod ng ngiti ng mga tao, {rule_desc}.",
        "personal_stake": f"Tatlong buwan na kasing hinahanap ni {lead} ang kanyang kapatid na bigla na lang naglaho matapos magtanong tungkol sa hiwagang ito sa {hub_tagalog}.",
        "home_dialogue": f"Isinara agad ni {friend} ang mga kurtina. 'Nakikiusap ako, {lead}, makisama na lang tayo para ligtas tayo!' Ngunit sagot ni {lead}, 'Nakita ko ang lumang talaarawan ng kapatid ko—hindi natural ang nangyayari sa {town_name}!'",
        "elder_lore": f"Dahan-dahang lumapit si {elder} at nagsalita: 'Marami na ang nagtangkang alamin ang katotohanan sa {town_name}, pero ni isa sa kanila ay walang nakabalik pagsapit ng umaga.'",
        "rooftop_clue": f"Nagmasid nang palihim si {lead} at nakita ang kakaibang kislap ng lihim na mekanismo na nagmumula sa ilalim ng {hub_tagalog}!",
        "bridge_clue": f"Iniabot ng batang si {kid} ang isang kumikinang na susi: '{lead_honorific} {lead}, nahulog po ito kagabi malapit sa lihim na pinto!'",
        "curfew_panic": f"Nang lumubog ang araw, nagmamadaling nagsiuwian ang lahat ng tao sa {town_name} at sa loob ng ilang segundo ay nabalot ng nakakabinging katahimikan ang paligid!",
        "alley_sneak": f"Sa halip na magkulong sa kwarto, tinahak ni {lead} ang madilim na landas dala ang susing magbubukas sa lihim ng bayan.",
        "friend_warn": f"Hinabol siya ni {friend} sa dilim: '{lead}, delikado na sa labas ngayon!' Ngunit itinuro ni {lead} ang unahan: 'Tignan mo—naiwan si {kid} sa gitna ng daan!'",
        "kid_danger": f"Nanginginig sa takot ang batang si {kid} habang unti-unting kumakapal ang kakaibang hamog at liwanag sa kanyang paligid!",
        "eruption": f"Biglang kumislap ang lilang liwanag sa kalangitan at yumanig ang buong {town_name}!",
        "rescue": f"Walang takot na sumugod si {lead} upang buhatin at ilayo si {kid} mula sa kumikinang na liwanag!",
        "violation": breach_line,
        "closeup_terror": f"Nanlaki ang mga mata ni {lead} nang palibutan sila ng mga anino at sinag na tila may sariling isip!",
        "loophole": f"Ngunit ginamit ni {lead} ang kumikinang na susi upang iikot ang lumang balbula! 'Nakakonekta sa tubig at salamin ang buong sistema!' Sigaw ni {friend}, 'Bumukas na ang bakal na lagusan, pasok!'",
        "chamber_reveal": f"Sa ilalim ng lupa, tumambad sa kanila ang isang lihim na silid na puno ng monitor ng bawat bahay sa {town_name}—at sa gitna ay nakatayo si {elder}!",
        "confession": f"Bumagsak ang balikat ni {elder} at inamin ang lahat: 'Ginawa namin ang kasunduang ito limampung taon na ang nakalipas upang iligtas ang {town_name} sa pagguho—pero gabi-gabi itong humihingi ng kapalit!'",
        "climax_sky": f"Nakita nilang bumubukas na ang dambuhalang lagusan sa ibabaw ng buong {town_name}!",
        "outro_cta": f"Hawak na ni {lead} ang huling susi na maaaring tumapos sa hiwaga ng {town_name}—pero nanganganib ang buong bayan kapag pinatay niya ito! Ano ang pipiliin mo kung ikaw si {lead}? I-comment mo sa baba para sa Part 2!",
    }


def _cinema_pack_for_kind(kind: str, town_name: str, lead_name: str, clean_rule: str) -> dict[str, Any]:
    """Return story-matched Vault Door sign, themed crowds, and 3D Command Monitor readouts for ANY story."""
    lead_u = lead_name.upper()
    town_u = town_name.upper()
    if kind == "bunker_apocalypse":
        return {
            "vault_label": "BUNKER 100",
            "crowd_chase": "zombies_chase",
            "crowd_stare": "zombies_stare",
            "crowd_bow": "zombies_bow",
            "scr_live": f"{town_u}\nLIVE MONITOR",
            "scr_search": f"SEARCH NAME:\n{lead_u}",
            "scr_alert": "SUBJECT ZERO\nHAS RETURNED",
            "scr_lock": "ALL BUNKERS:\nLOCKDOWN",
            "scr_truth": "THE FIRST\nINFECTED",
            "scr_count": "10  •  9  •  8\nACTIVATED",
            "scr_outro": "PHASE 2\nHAS BEGUN",
        }
    if kind == "shadow":
        return {
            "vault_label": "SHADOW VAULT",
            "crowd_chase": "shadows_chase",
            "crowd_stare": "shadows_stare",
            "crowd_bow": "shadows_bow",
            "scr_live": f"{town_u}\nSHADOW GRID",
            "scr_search": f"SEARCH HOST:\n{lead_u}",
            "scr_alert": "SHADOW BREACH\nDETECTED",
            "scr_lock": "MIDNIGHT:\nBLACKOUT",
            "scr_truth": "ORIGINAL HOST\nIDENTIFIED",
            "scr_count": "10  •  9  •  8\nSWAP BEGINS",
            "scr_outro": "THE MIRRORS\nARE OPEN",
        }
    if kind == "timer":
        return {
            "vault_label": "TOWER CORE",
            "crowd_chase": "townsfolk_stare",
            "crowd_stare": "townsfolk_stare",
            "crowd_bow": "townsfolk_bow",
            "scr_live": f"{town_u}\nTIME REGISTRY",
            "scr_search": f"SEARCH ID:\n{lead_u}",
            "scr_alert": "TIME ANOMALY\n00:00:00",
            "scr_lock": "ALL SECTORS:\nLOCKDOWN",
            "scr_truth": "INFINITE TIME\nDETECTED",
            "scr_count": "10  •  9  •  8\nRESETTING",
            "scr_outro": "NEW CYCLE\nBEGINS",
        }
    if kind == "doll_smile":
        return {
            "vault_label": "VAULT 00",
            "crowd_chase": "townsfolk_stare",
            "crowd_stare": "townsfolk_stare",
            "crowd_bow": "townsfolk_bow",
            "scr_live": f"{town_u}\nFACE ARCHIVE",
            "scr_search": f"SCAN FACE:\n{lead_u}",
            "scr_alert": "SMILE BREACH\nCONTAINMENT",
            "scr_lock": "ALL DOORS:\nSEALED",
            "scr_truth": "THE ORIGINAL\nVESSEL",
            "scr_count": "10  •  9  •  8\nAWAKENING",
            "scr_outro": "DO NOT\nSMILE NOW",
        }
    if kind == "sky_rain":
        return {
            "vault_label": "DOME CORE",
            "crowd_chase": "townsfolk_stare",
            "crowd_stare": "townsfolk_stare",
            "crowd_bow": "townsfolk_bow",
            "scr_live": f"{town_u}\nDOME CONTROL",
            "scr_search": f"MEMORY LOG:\n{lead_u}",
            "scr_alert": "SKY BREACH\nALERT",
            "scr_lock": "MEMORY WIPE:\nACTIVE",
            "scr_truth": "IMMUNE SUBJECT\nFOUND",
            "scr_count": "10  •  9  •  8\nOPENING SKY",
            "scr_outro": "THE DOME\nIS FALLING",
        }
    if kind == "silence":
        return {
            "vault_label": "SILENT VAULT",
            "crowd_chase": "shadows_chase",
            "crowd_stare": "townsfolk_stare",
            "crowd_bow": "townsfolk_bow",
            "scr_live": f"{town_u}\nAUDIO RADAR",
            "scr_search": f"VOICE PRINT:\n{lead_u}",
            "scr_alert": "SOUND BREACH\nDETECTED",
            "scr_lock": "RED PROTOCOL:\nLOCKDOWN",
            "scr_truth": "THE VOICE IT\nOBEYS",
            "scr_count": "10  •  9  •  8\nAWAKENING",
            "scr_outro": "IT HEARD\nEVERYTHING",
        }
    # Adaptive custom story premise!
    return {
        "vault_label": "SECTOR 100",
        "crowd_chase": "shadows_chase",
        "crowd_stare": "townsfolk_stare",
        "crowd_bow": "townsfolk_bow",
        "scr_live": f"{town_u}\nLIVE MONITOR",
        "scr_search": f"SEARCH NAME:\n{lead_u}",
        "scr_alert": "ANOMALY ZERO\nHAS RETURNED",
        "scr_lock": "ALL SECTORS:\nLOCKDOWN",
        "scr_truth": "RULE BREAKER\nIDENTIFIED",
        "scr_count": "10  •  9  •  8\nACTIVATED",
        "scr_outro": "PHASE 2\nHAS BEGUN",
    }


def _build_english_archetype(
    clean_rule: str,
    town_name: str,
    lead: str,
    friend: str,
    elder: str,
    kid: str,
    directives: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Viral English script driven directly by the user's Topic + 'What you want' creative brief."""
    d = directives or {}
    r = f"{clean_rule} {d.get('raw', '')}".lower()
    is_bunker = _has_word(clean_rule.lower(), ["bunker", "zombie", "apocalypse", "subject zero", "underground"])
    kind = "bunker_apocalypse" if is_bunker else (
        "shadow" if _has_word(r, ["shadow", "shadows", "midnight", "dark"]) else
        "timer" if _has_word(r, ["number", "timer", "clock", "age", "countdown"]) else
        "doll_smile" if _has_word(r, ["smile", "laugh", "doll", "dolls", "mask"]) else
        "sky_rain" if _has_word(r, ["rain", "sky", "look up", "cloud"]) else
        "silence" if _has_word(r, ["speak", "silent", "sound", "voice", "red light"]) else
        "custom"
    )
    if is_bunker:
        return {
            "kind": "bunker_apocalypse",
            "bgm_mood": "eerie",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "red_alert",
            "sky_anomaly": "red_moon",
            "prop_type": "warning_sign",
            "prop_label": "BUNKER 100",
            "secret_loc": "monitor_command",
            "house_height_mode": "varied",
            "streetlight_color": "#ff9e64",
            "climax_light": "#ef4444",
            "cold_open": f"In this town, everyone has an underground bunker... except me. My name is {lead}.",
            "hook_intro": f"Ten years ago, the apocalypse hit {town_name}. Every family was given a secret bunker—but no two bunkers were the same.",
            "personal_stake": f"Deep beneath the ground, the central shaft dropped past dozens of numbered worlds, each stranger than the last.",
            "home_dialogue": f"Bunker number one was built entirely out of curved glass beneath the ocean, where people watched glowing fish drift overhead.",
            "elder_lore": f"Bunker number seven was a gilded mansion run by {elder}, with gold chandeliers, a warm indoor pool, and endless banquets.",
            "rooftop_clue": f"Bunker sixty-six was a cold steel corridor with a hundred sealed doors—and they said nobody ever opened the final vault.",
            "bridge_clue": f"While everyone lived safe underground, I slept on flattened cardboard inside an abandoned gas station, hiding every single night.",
            "curfew_panic": f"Until one night, peering over the counter through the dark glass, I noticed something terrifying about the creatures outside.",
            "alley_sneak": f"They chased everyone else across the empty streets of {town_name}... yet whenever I walked straight through them, they never attacked.",
            "friend_warn": f"Instead, every single one of them froze dead in their tracks, turned their heads in unison, and stared straight into my eyes.",
            "kid_danger": f"So I followed them down a hidden passage beneath the ruins, straight toward a colossal steel vault marked Bunker One Hundred.",
            "eruption": f"My hand trembled as I touched the freezing metal door—and in a blinding blast of white light, the giant vault unlocked itself!",
            "rescue": f"Inside stood a circular command room lined with hundreds of live monitors watching every bunker across {town_name}.",
            "violation": f"Every survivor in the city was listed on the main terminal... so I typed my own name, {lead}, and hit search.",
            "closeup_terror": f"Instantly every screen snapped blood-red! The warning blared: Subject Zero has returned. All bunkers initiate lockdown!",
            "loophole": f"I spun around as hundreds of them poured into the room behind me—not attacking, just staring as if they had waited ten years for me.",
            "chamber_reveal": f"An old lab recording flickered on: {elder} holding a newborn baby with a barcode on the blanket... that baby was me. The first infected.",
            "confession": f"That was the moment the truth hit me. The bunkers were never built to protect them from the monsters—they were built to protect them from me.",
            "climax_sky": f"For the first time in ten years, every single creature dropped to one knee and bowed as the giant screen counted down: ten, nine, eight!",
            "outro_cta": f"Across {town_name}, every bunker door unlocked at once, and a voice whispered: Phase two has begun. Would you save them? Comment below!",
        }

    custom_pow_en = (d.get("custom_power_desc") or "").strip()
    hero_pow_en = d.get("power_visual_type") or _detect_story_superpower(r)[0]
    if (not is_bunker) and (custom_pow_en or hero_pow_en != "none"):
        pow_en_map = {
            "lightning": "lightning",
            "fire": "blazing fire",
            "ice": "glacial ice",
            "telekinesis": "telekinesis",
            "energy_beam": "pure plasma energy",
            "flight": "supersonic flight",
            "time_freeze": "time control",
            "shield_dome": "radiant shields",
            "shadow_aura": "shadow magic",
            "golden_aura": "golden aura",
        }
        is_bball_en = d.get("prop_item") == "basketball" or "basketball" in custom_pow_en.lower()
        pow_en = custom_pow_en if custom_pow_en else pow_en_map.get(hero_pow_en, "lightning")
        look_bits_en = [x for x in (d.get("hair_phrase_en"), d.get("outfit_phrase_en")) if x]
        look_en = f"—known for his {' and '.join(look_bits_en)}—" if look_bits_en else "—"
        enemy_desc_en = (d.get("enemy_desc") or "").strip()
        enemy_intro_en = f"{elder} ({enemy_desc_en})" if (enemy_desc_en and elder.lower() not in enemy_desc_en.lower() and len(enemy_desc_en.split()) > 2) else elder
        twist_en = (d.get("twist_text") or "").strip()
        ending_en = (d.get("ending_text") or "").strip()
        feel_en = d.get("feel_tone") or "mystery"

        if is_bball_en:
            e1 = f"In {town_name}, meet {lead}{look_en}nobody believed his superpower of {pow_en} could save the whole town until chaos struck!"
            e3 = f"High atop the {town_name} rooftop, {lead} spun his blazing {pow_en} as unstoppable energy surged through both palms!"
            e5 = f"Wrapped in dark power, {enemy_intro_en} cornered young {kid}—until {lead} dropped in and summoned a radiant barrier with his {pow_en}!"
            e6 = f"Leaping sky-high like a colossal dunk, {lead} soared straight over the {town_name} bridge leaving fiery {pow_en} trails behind!"
            e7 = f"{lead} slammed down onto the cobblestone street with a thunderous dunk shockwave that sent {elder} reeling!"
            e9 = f"Channeling every ounce of his {pow_en} power, {lead} fired a colossal blazing energy shot straight at {elder}!"
        else:
            e1 = f"In {town_name}, meet {lead}{look_en}who awakened unstoppable {pow_en} superpowers the day darkness came for the entire town!"
            e3 = f"High above the skyline of {town_name}, {lead} felt blinding {pow_en} surge through both palms as his eyes began to glow!"
            e5 = f"Wrapped in dark energy, {enemy_intro_en} cornered young {kid}—until {lead} dropped between them and summoned a blazing {pow_en} barrier!"
            e6 = f"Launching off the bridge, {lead} soared straight into the sky above {town_name}, leaving crackling trails of {pow_en} behind!"
            e7 = f"{lead} crashed back down onto the cobblestone street with a thunderous {pow_en} shockwave that shattered the darkness!"
            e9 = f"Channeling every ounce of {pow_en}, {lead} unleashed a colossal energy blast straight through the storm at {elder}!"

        e2 = f"Every cobblestone street of {town_name} had lived in peace, until {enemy_intro_en} cracked the sky open above the rooftops!"
        e4 = f"{friend} warned desperately: '{lead}, {elder} is attacking the market!' {lead} grinned: 'Not while I have {pow_en}!'"
        e8 = (
            f"Then the shocking twist hit: {twist_en}!"
            if twist_en
            else f"In a blinding flash, {lead} blinked across the waterfront and reappeared right behind {elder} before the villain could react!"
        )
        e10 = (
            f"In the end, {ending_en}! {friend}, {kid}, and all of {town_name} erupted in cheers for {lead}!"
            if ending_en
            else f"The dark storm shattered and sunlight flooded {town_name} again as {friend}, {kid}, and the whole town cheered for {lead}!"
        )
        e11 = f"Standing watch atop {town_name} with his {pow_en} still glowing, {lead} spotted an even bigger threat on the horizon—ready for Part 2? Comment below!"
        return {
            "kind": "superhero_saviour",
            "bgm_mood": "eerie" if feel_en == "scary" else ("quirky" if feel_en == "daily_life" else "tense"),
            "hook_mood": "night" if feel_en == "scary" else "day",
            "day_mood": "sunset" if feel_en == "scary" else "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "storm",
            "sky_anomaly": "purple_rift",
            "prop_type": "warning_sign",
            "prop_label": f"{town_name.upper()} HERO",
            "secret_loc": "town_plaza",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": d.get("power_color_hint") or "#38bdf8",
            "cold_open": e1,
            "hook_intro": e2,
            "personal_stake": e3,
            "home_dialogue": e4,
            "elder_lore": e5,
            "rooftop_clue": e6,
            "bridge_clue": e7,
            "curfew_panic": e8,
            "alley_sneak": e9,
            "friend_warn": e10,
            "kid_danger": e11,
            "eruption": "",
            "rescue": "",
            "violation": "",
            "closeup_terror": "",
            "loophole": "",
            "chamber_reveal": "",
            "confession": "",
            "climax_sky": "",
            "outro_cta": e11,
        }

    if (not is_bunker) and d.get("has_notes"):
        feel_en = d.get("feel_tone") or "daily_life"
        look_bits_en = [x for x in (d.get("hair_phrase_en"), d.get("outfit_phrase_en")) if x]
        look_en = f" with {' and '.join(look_bits_en)}" if look_bits_en else ""
        beats = list(d.get("extra_beats") or [])
        main_idea = beats[0] if beats else d.get("raw", clean_rule)
        mid_idea = beats[1] if len(beats) > 1 else f"{friend} soon realized there was much more to {lead}'s story than anyone in {town_name} guessed."
        twist_en = d.get("twist_text") or (beats[2] if len(beats) > 2 else f"That was when the true secret behind {clean_rule} finally came out.")
        ending_en_raw = d.get("ending_text") or (beats[-1] if len(beats) > 3 else f"Nobody in {town_name} ever forgot what {lead} did that day.")
        ending_en = (ending_en_raw[0].upper() + ending_en_raw[1:]).rstrip(".") + "."
        is_scary = feel_en == "scary"
        return {
            "kind": "custom",
            "bgm_mood": "eerie" if is_scary else ("quirky" if feel_en == "daily_life" else "mysterious"),
            "hook_mood": "night" if is_scary else "day",
            "day_mood": "sunset" if is_scary else "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "eerie" if is_scary else "sunset",
            "sky_anomaly": "red_moon" if is_scary else "none",
            "prop_type": "warning_sign",
            "prop_label": town_name.upper(),
            "secret_loc": "town_plaza",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": "#f97316",
            "cold_open": f"In {town_name}, meet {lead}{look_en}. {main_idea}",
            "hook_intro": f"At first it seemed like an ordinary day in {town_name}, until everyone started talking about {clean_rule}.",
            "personal_stake": mid_idea,
            "home_dialogue": f"{friend} leaned in: '{lead}, are you sure about this?' {lead} nodded: 'We have to see it through to the end.'",
            "elder_lore": f"{elder} stepped forward with a warning that changed how {lead} looked at everything in {town_name}.",
            "rooftop_clue": f"Overlooking {town_name}, {lead} finally connected every clue together.",
            "bridge_clue": f"Young {kid} ran up holding the missing piece of the puzzle: '{lead}, look what I found!'",
            "curfew_panic": f"As evening fell across {town_name}, tension rose right before the big reveal.",
            "alley_sneak": f"{lead} walked straight down the quiet street to face the truth head-on.",
            "friend_warn": f"{friend} caught up: '{lead}, are you ready for what's waiting?' {lead} didn't hesitate.",
            "kid_danger": f"All eyes in {town_name} turned toward {lead} as the decisive moment arrived.",
            "eruption": f"Suddenly everything clicked into place—and the twist stunned everyone: {twist_en}",
            "rescue": f"{lead} stepped up without hesitation to protect the people who mattered most.",
            "violation": f"Neither {friend} nor {elder} expected what {lead} chose to do next.",
            "closeup_terror": f"In one unforgettable silent moment, the truth sank in: {twist_en}",
            "loophole": f"That was when {lead} found the exact answer nobody else had seen.",
            "chamber_reveal": f"Every mystery from the very beginning finally fell into place.",
            "confession": f"{elder} opened up at last in front of {lead} and {friend}.",
            "climax_sky": f"And in the end, {ending_en}",
            "outro_cta": f"{ending_en} If you were {lead}, what would you have done? Comment below!",
        }

    return {
        "kind": kind,
        "bgm_mood": "eerie",
        "hook_mood": "sunset",
        "day_mood": "day",
        "dusk_mood": "sunset",
        "night_mood": "night",
        "alert_mood": "red_alert",
        "sky_anomaly": "purple_rift",
        "prop_type": "warning_sign",
        "prop_label": "WARNING",
        "secret_loc": "monitor_command",
        "house_height_mode": "varied",
        "streetlight_color": "#ff9e64",
        "climax_light": "#ef4444",
        "cold_open": f"In this town, {clean_rule}... and everyone obeys without question. Everyone except me. My name is {lead}.",
        "hook_intro": f"Ten years ago, the strange law took over {town_name}. People panicked in the streets, racing indoors before the signal sounded.",
        "personal_stake": f"Beneath the quiet surface of {town_name}, hidden levels kept the powerful safe while everyone else lived in fear.",
        "home_dialogue": f"Some families hid inside glass domes beneath the water, pretending the rule outside could never reach them.",
        "elder_lore": f"Others lived behind marble pillars and gold chandeliers under {elder}, whispering that breaking the rule meant disappearing forever.",
        "rooftop_clue": f"Yet deep beneath the town stretched a cold steel corridor of sealed doors—and rumors said the final vault held the real answer.",
        "bridge_clue": f"While everyone else followed orders blindly, I hid alone in an abandoned station at night, piecing together clues about my missing family.",
        "curfew_panic": f"One night, peeking over the counter into the dark street, I realized the rule was not protecting anyone at all.",
        "alley_sneak": f"Whenever the siren sounded, the others ran for their lives—yet when I stepped directly into the open street, nothing touched me.",
        "friend_warn": f"Instead, every figure in the darkness froze at the exact same second and slowly turned to stare directly at my face.",
        "kid_danger": f"My heart pounded as they parted to clear a path down a steel tunnel leading straight to the giant locked vault at the end.",
        "eruption": f"I pressed my palm against the freezing steel door—and in a blinding flash of white light, the massive locks spun open for me!",
        "rescue": f"Inside waited a circular surveillance center watching every street, home, and citizen across all of {town_name}.",
        "violation": f"Every single resident had a live file on the giant terminal... so I walked up to the console and typed my name: {lead}.",
        "closeup_terror": f"Every screen flashed crimson red! Sirens screamed across the room as the giant display warned that Anomaly Zero had returned!",
        "loophole": f"I spun around as silent figures surrounded the console—not attacking, not moving, just waiting for my command.",
        "chamber_reveal": f"An old recording played of {elder} confessing why the rule existed in the first place... and the face on the original file was mine.",
        "confession": f"My hands went cold as the truth clicked into place. The rule was never made to protect me from this town—it was made to protect the town from me.",
        "climax_sky": f"One by one, the entire crowd dropped to their knees before me as the red screen began counting down: ten, nine, eight!",
        "outro_cta": f"Every lock in {town_name} snapped open at once as the screen flashed Phase Two. If you were {lead}, what would you do next? Comment below!",
    }


def _try_gemini_screenwriter(
    clean_rule: str,
    story_slug: str,
    voice: str,
    target_duration: float,
    api_key: str,
    language: str = "tl",
    research_dossier: Optional[dict[str, Any]] = None,
    visual_notes: str = "",
    story_kind: str = "mystery",
) -> Optional[StoryConfig]:
    """Use Gemini 2.5 Flash grounded with user's 'What you want' brief + live web research to author a StoryConfig."""
    n_scenes = 4 if (0 < target_duration <= 45) else (8 if target_duration <= 105 else 11)
    lang_note = (
        f'Write vivid natural Tagalog narration! Scene 1 MUST start with "Sa bayang ito,".'
        if language == "tl"
        else f'Write crisp, gripping viral English narration!'
    )
    user_brief_block = ""
    if visual_notes and visual_notes.strip():
        user_brief_block = f"""
USER'S "WHAT YOU WANT" CREATIVE BRIEF (HIGHEST PRIORITY — BASE THE ENTIRE STORY, FEEL, CHARACTERS, APPEARANCE, SUPERPOWERS, ENEMY, TWIST & ENDING DIRECTLY ON THIS!):
\"\"\"{visual_notes.strip()}\"\"\"
Story Kind / Feel selected: {story_kind}
Every single detail above (character hair color, jersey/outfit color, exact superpower/weapon, enemy, twist, ending, tone) MUST appear clearly in BOTH the scene narrations AND the 3D cast configuration!
"""
    try:
        anim_guide = get_animation_quality_guidance()
        guard_txt = "; ".join(anim_guide.get("guardrails") or [])
    except Exception:
        guard_txt = ""
    if guard_txt:
        lang_note += f" Learned quality rules from previous video reviews: {guard_txt}."
    research_block = ""
    if research_dossier:
        facts_txt = "\n".join(f"- {f}" for f in (research_dossier.get("facts") or [])[:5])
        vis = research_dossier.get("visual") or {}
        lead_hint = json.dumps(vis.get("lead_appearance") or {}, ensure_ascii=False)
        world_hint = json.dumps(vis.get("world") or {}, ensure_ascii=False)
        trend_txt = research_dossier.get("trend_angle") or ""
        research_block = f"""
LIVE ONLINE RESEARCH & LEARNED MEMORY (USE THIS FOR REAL-WORLD ACCURACY!):
{facts_txt or '- No external snippets found; rely on accurate real-world knowledge.'}
Trend Context: {trend_txt}
Accurate Character Appearance Hints: {lead_hint}
Accurate 3D World & Background Hints: {world_hint}
Make sure the protagonist's outfit, colors, headwear, accessories, town.biome, town.palette, and scene locations match these real-world details accurately!
"""
    prompt = f"""You are an elite viral 3D animated short-film director (Creatory-grade viral Shorts choreography & storytelling).
Author a complete validated JSON StoryConfig for this Topic: "{clean_rule}"
Story Kind / Tone: "{story_kind}"
{user_brief_block}
{research_block}
STRICT CREATORY CINEMA DIRECTIVES:
1. FIDELITY FIRST: Build the entire plot, characters, locations, superpowers, props, twist, and ending 100% faithfully from the Topic and "What you want" brief. NEVER inject bunkers, zombies, or unrelated sci-fi vaults unless the user actually asked for them!
2. PACING & LANGUAGE: Exactly {n_scenes} scenes (target {int(target_duration)}s total, ~18-26 crisp spoken words per scene). {lang_note}
3. EXPRESSIVE MULTI-SPECIES CAST & SUPERPOWERS:
   - Character fields: id ("lead","friend","elder","kid", etc.), name, role, species in ["human","giant","monster","robot","alien","ghost","shadow","angel","demon","knight","zombie"], scale (1.0 human, 1.5-2.0 hulking monster/demon, 2.3-3.2 towering giant/robot), hair_style in ["short","spiky","long","cap","bun","ponytail","curly","straw_hat","twin_buns","bob","side_part","beret","bandana","beanie","crown","none"], outfit in ["casual","jacket","uniform","hoodie","dress","apron","vest","suit","labcoat","tattered","superhero","mage","jersey"], accessory in ["backpack_scarf","backpack","scarf","badge","satchel","none"], glasses (bool), cape (bool).
   - Superpowers: character.superpower in ["none","lightning","fire","ice","telekinesis","energy_beam","flight","time_freeze","shield_dome","shadow_aura","golden_aura"], character.power_color (hex like "#f97316","#38bdf8","#a855f7","#facc15"), and per-scene power_active (bool).
   - Story-matched 3D Hand Props: character.prop_item in ["none","basketball","camera","key","spoon","guitar","book"] (match any key prop in the story!).
4. INTENSE ANIME / SUPERHERO FIGHT CHOREOGRAPHY (whenever the story has battles, villains, or powers):
   - Escalate across combat scenes using our dedicated high-intensity fight actions:
     * "guard_counter" (X-guard parry with sparks -> blazing counter uppercut) vs "villain_barrage" (boss advancing slashes & dual-fist smash)
     * "aerial_clash" vs "aerial_clash" (mid-air DBZ rapid punch & kick exchange with curved strike arcs)
     * "dash_punch_combo" (sprinter launch -> dash jab -> uppercut -> 360° spinning roundhouse kick) vs "hit_knockback" (synchronized recoil, launch & cobblestone skid)
     * "teleport_blink" (vanish & shockwave ambush behind enemy) vs "villain_barrage"
     * "power_throw" (360° airborne spin hurling blazing 3D basketball or plasma comet with shockwave detonation!) or "cast_beam" / "ground_slam" / "sword_slash" vs "hit_knockback"
   - COMBAT SPACING RULE: In 2-character face-to-face fights, place hero at x=-1.95 (rotation_y=90) and villain at x=1.95 (rotation_y=-90) — or x=-2.4 / x=2.4 for "power_throw" — so bodies NEVER overlap! Use camera.shot="fight_orbit" for intense battle beats!
5. FULL ACTION VOCABULARY:
   - Heroic/Fight: ["power_charge","cast_beam","levitate_cast","hero_fly","ground_slam","sword_slash","teleport_blink","summon_shield","dash_punch_combo","aerial_clash","power_throw","guard_counter","villain_barrage","hit_knockback"]
   - Everyday/Drama: ["idle","walk","walk_and_stop","talking_walk","run","sprint_camera","talk","warn","startle_jump","step_back","peek","peek_counter","crouch_hide","lie_down","sit","kneel","bow_kneel","touch_door","type_console","stare_freeze","film_phone","facepalm","point_cheer","eat_lunch","mic_drop","knock_door","inspect","celebrate","look_up","point_up","cover_mouth","wave","shiver","freeze","head_turn"]
6. CREATORY 3D ANIMATED EMOTES (scene.characters[].emote):
   - ["none","cry","angry","sweat","shock","heart","question"]. Use "cry" for sad/crying moments (falling 3D cheek tears!), "angry" for battle rage, "shock" for twists/impacts, "sweat" for fear/tension, "heart" for touching/victory moments, "question" for clues/mysteries.
7. LOCATIONS (18 3D sets): ["main_street","town_plaza","rooftop","park_bridge","house_interior","school_classroom","night_market","harbor_pier","forest_shrine","dark_alley","luxury_mansion","abandoned_station","underwater_dome","control_room","monitor_command","vault_corridor","underground_vault","cutaway_underground"].
8. CAMERAS & SMOOTH TRANSITIONS:
   - camera.shot in ["drone_dive","push_in","fight_orbit","orbit","two_shot_interaction","closeup_reaction","wide_establishing","dutch_overhead","crowd_part_track","screen_tilt_reveal","corridor_push","front_chase_pullback","elevator_descend"].
   - scene.transition in ["cut","whip_pan","zoom_through","flash","fade","cross_dissolve"] (Scene 1="cut"; fast location jumps="whip_pan" or "zoom_through"; climax energy impacts="flash").
9. Moods: ["day","sunset","night","eerie","storm","red_alert","warm_indoor"]. SFX: ["whoosh","vine_boom","heartbeat","siren_beep","gasp_sting","thunder","chime","riser","clock_toll","footsteps","vault_open","typing_clicks","red_klaxon","countdown_beep"]. town.biome: ["mountain_valley","coastal_bay","metro_city","heritage_pueblo","forest_barrio"].

Return ONLY valid JSON matching StoryConfig (slug="{story_slug}", language="{language}", voice="{voice}", story_kind="{story_kind}", target_duration={target_duration})."""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key.strip()}"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.9,
                "responseMimeType": "application/json",
            },
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        raw_text = body["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw_text)
        ai_story = StoryConfig.model_validate(parsed)
        ai_story.research_brief = _compact_research_brief(research_dossier)
        return ai_story
    except Exception as exc:
        print(f"  [StoryGen] Gemini API fallback to local Anthology Screenwriter ({exc})", flush=True)
        return None


def generate_story_from_rule(
    rule: str,
    slug: Optional[str] = None,
    voice: str = "creatory-free-tl-male",
    language: str = "tl",
    target_duration: float = 120.0,
    bgm_override: Optional[str] = None,
    house_style_override: Optional[str] = None,
    visual_style: str = "cinematic_blocks",
    gemini_api_key: Optional[str] = None,
    enable_web_research: bool = True,
    visual_notes: str = "",
    story_kind: str = "mystery",
) -> StoryConfig:
    """Turn ANY Tagalog/English premise OR full custom story plot into a storyboard."""
    valid_vstyles = (
        "retro_horror_3d",
        "cinematic_blocks",
        "stickman_v2",
        "stickman_v3",
        "cinematic_craft",
        "amber_noir_2d",
    )
    eff_vstyle: Any = visual_style if visual_style in valid_vstyles else "cinematic_blocks"
    raw_trimmed = rule.strip()
    clean_rule = raw_trimmed.rstrip(".!")
    clean_rule = re.sub(r"^(?:sa bayang ito|in this town)[,:\s]+", "", clean_rule, flags=re.IGNORECASE).strip()
    is_topic_req = _is_topic_or_parody_prompt(raw_trimmed)
    is_custom_plot = (not is_topic_req) and _is_full_custom_story(raw_trimmed)
    lang = ("en" if language == "en" else "tl") if is_topic_req else (_detect_text_language(clean_rule, language) if is_custom_plot else ("en" if language == "en" else "tl"))

    # 1. Live Online Research + Recall Persistent SQLite Brain Memory!
    research_dossier: Optional[dict[str, Any]] = None
    if enable_web_research:
        try:
            research_dossier = research_topic_online(clean_rule, language=lang)
            vis = research_dossier.get("visual") or {}
            print(
                f"  [Brain] Researched '{research_dossier.get('query')}' -> "
                f"sources={len(research_dossier.get('sources') or [])}, "
                f"learned_hits={vis.get('learned_hits_count', 0)}, "
                f"biome={(vis.get('world') or {}).get('biome')}, "
                f"outfit={(vis.get('lead_appearance') or {}).get('outfit')}",
                flush=True,
            )
        except Exception as exc:
            print(f"  [Brain] Online research skipped ({exc})", flush=True)
    if research_dossier is None:
        try:
            research_dossier = build_local_visual_dossier(clean_rule)
        except Exception:
            pass

    story_slug = slug or f"story_{slugify_tagalog(clean_rule)}"
    active_key = (gemini_api_key or os.environ.get("GEMINI_API_KEY") or "").strip()
    if active_key:
        ai_story = _try_gemini_screenwriter(
            clean_rule=clean_rule,
            story_slug=story_slug,
            voice=voice,
            target_duration=target_duration,
            api_key=active_key,
            language=lang,
            research_dossier=research_dossier,
            visual_notes=visual_notes,
            story_kind=story_kind,
        )
        if ai_story is not None:
            ai_story.visual_style = eff_vstyle
            if story_kind in ("daily_life", "mystery", "scary", "explainer"):
                ai_story.story_kind = story_kind  # type: ignore[assignment]
            ai_story = _enforce_sa_bayang_ito_and_quality(ai_story, visual_notes=visual_notes)
            try:
                learn_from_story(ai_story.model_dump(mode="json"))
            except Exception:
                pass
            return ai_story

    # Topic / Parody / Live-Trend Request -> Dedicated Web-Grounded "Sa bayang ito..." Story Builder!
    if is_topic_req:
        topic_story = _build_topic_trend_storyboard(
            raw_prompt=clean_rule,
            story_slug=story_slug,
            voice=voice,
            requested_lang=lang,
            target_duration=target_duration,
            bgm_override=bgm_override,
            house_style_override=house_style_override,
            research_dossier=research_dossier,
        )
        topic_story.visual_style = eff_vstyle
        topic_story = _enforce_sa_bayang_ito_and_quality(topic_story, visual_notes=visual_notes)
        try:
            learn_from_story(topic_story.model_dump(mode="json"))
        except Exception:
            pass
        return topic_story

    # CRITICAL FIX: If the user pasted a multi-sentence custom story (e.g., comedy, drama, real-life plot),
    # adapt THEIR exact story, characters, places & tone — NEVER merge it into a canned horror/bunker template!
    if is_custom_plot:
        custom_story = _build_custom_story_storyboard(
            raw_rule=clean_rule,
            story_slug=story_slug,
            voice=voice,
            requested_lang=lang,
            target_duration=target_duration,
            bgm_override=bgm_override,
            house_style_override=house_style_override,
            research_dossier=research_dossier,
        )
        custom_story.visual_style = eff_vstyle
        custom_story = _enforce_sa_bayang_ito_and_quality(custom_story, visual_notes=visual_notes)
        try:
            learn_from_story(custom_story.model_dump(mode="json"))
        except Exception:
            pass
        return custom_story

    # Parse ALL user directives from 'What you want' (custom power, outfit, enemy, friend, feel, twist, ending) FIRST!
    directives = _parse_what_you_want(clean_rule, visual_notes, story_kind=story_kind, language=lang)
    seed = _seed_from_text(f"{clean_rule}|{visual_notes}")
    rng = random.Random(seed)
    used_leads, used_towns, used_biomes = _scan_existing_stories_usage(exclude_slug=story_slug)

    # Pick a brand-new protagonist, contrasting friend, elder/enemy, kid, town & regional world setting!
    # Honor explicit hero name, friend name, enemy & place from the user's Topic + 'What you want' BEFORE writing narration!
    lead_prof = dict(_pick_fresh(PROTAGONIST_ROSTER, used_leads, lambda x: x["name"], rng))
    explicit_lead, explicit_place = _extract_prompt_lead_and_place(clean_rule, visual_notes)
    if explicit_lead:
        lead_prof["name"] = explicit_lead
    contrasting_friends = [f for f in FRIEND_ROSTER if f["gender"] != lead_prof["gender"]]
    friend_prof = dict(rng.choice(contrasting_friends if contrasting_friends else FRIEND_ROSTER))
    if directives.get("friend_name"):
        friend_prof["name"] = directives["friend_name"]
    elder_prof = dict(rng.choice(ELDER_ROSTER))
    kid_prof = rng.choice(KID_ROSTER)

    # For superhero/saviour epics OR when user explicitly specifies an enemy, upgrade rival cleanly!
    is_hero_epic = bool(directives.get("custom_power_desc")) or (directives.get("power_visual_type") not in (None, "none"))
    if directives.get("enemy_name"):
        elder_prof["name"] = directives["enemy_name"]
        elder_prof["gender"] = "male"
        elder_prof["hair_style"] = "spiky"
        elder_prof["outfit"] = "mage"
        elder_prof["glasses"] = False
        elder_prof["facial_hair"] = "none"
    elif is_hero_epic:
        villain_names = ["Haring Drako", "Lord Vex", "Malik", "Kaelor", "Gorgon"] if lang != "en" else ["Lord Vex", "Malakor", "Draxen", "Kaelor", "Shadow King"]
        elder_prof["name"] = rng.choice(villain_names)
        elder_prof["gender"] = "male"
        elder_prof["hair_style"] = "spiky"
        elder_prof["outfit"] = "mage"
        elder_prof["glasses"] = False
        elder_prof["facial_hair"] = "none"

    town_name = explicit_place if explicit_place else _pick_fresh(TOWN_NAMES, used_towns, lambda x: x, rng)
    r_low = clean_rule.lower()
    if re.search(r"\b(manika|tindahan|ngiti|ngumiti|tawa|tumawa|palengke|doll|smile)\b", r_low):
        world = dict(WORLD_SETTINGS[2])  # heritage_market
    elif re.search(r"\b(dagat|isla|ulan|umuulan|asul|mangingisda|baybayin|ocean|rain)\b", r_low):
        world = dict(WORLD_SETTINGS[0])  # coastal_harbor
    elif re.search(r"\b(numero|oras|yaman|paaralan|eskwela|mabubuhay|number|timer|clock)\b", r_low):
        world = dict(WORLD_SETTINGS[3])  # metro_academy
    elif re.search(r"\b(anino|hatinggabi|gubat|multo|engkanto|sumpa|shadow|midnight)\b", r_low):
        world = dict(WORLD_SETTINGS[1])  # mountain_shrine
    else:
        world = dict(_pick_fresh(WORLD_SETTINGS, used_biomes, lambda x: x["biome"], rng))

    palette = rng.choice(REGIONAL_PALETTES)
    shirts = rng.sample(SHIRT_COLORS, 4)
    accents = rng.sample(ACCENT_COLORS, 4)

    if lang == "en":
        arc = _build_english_archetype(
            clean_rule=clean_rule,
            town_name=town_name,
            lead=lead_prof["name"],
            friend=friend_prof["name"],
            elder=elder_prof["name"],
            kid=kid_prof["name"],
            directives=directives,
        )
    else:
        arc = _build_archetype(
            clean_rule=clean_rule,
            town_name=town_name,
            lead=lead_prof["name"],
            lead_honorific=lead_prof["honorific"],
            friend=friend_prof["name"],
            elder=elder_prof["name"],
            kid=kid_prof["name"],
            world=world,
            directives=directives,
        )

    cpack = _cinema_pack_for_kind(arc["kind"], town_name, lead_prof["name"], clean_rule)

    if bgm_override and bgm_override in ("mysterious", "tense", "quirky", "eerie"):
        arc["bgm_mood"] = bgm_override
    if house_style_override and house_style_override in (
        "colorful_suburb",
        "tiered_wealth",
        "dense_street",
        "quiet_barrio",
    ):
        world["house_style"] = house_style_override
        if house_style_override == "tiered_wealth":
            arc["house_height_mode"] = "tiered_extreme"
            world["biome"] = "metro_city"

    cast = [
        CharacterConfig(
            id="lead",
            name=lead_prof["name"],
            gender=lead_prof["gender"],
            shirt_color=shirts[0],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[0],
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=lead_prof["hair_style"],
            outfit="jacket" if arc["kind"] == "bunker_apocalypse" else lead_prof["outfit"],
            accessory=lead_prof["accessory"] if lead_prof["accessory"] != "none" else "backpack_scarf",
            facial_hair=lead_prof["facial_hair"],
            glasses=lead_prof["glasses"],
            scale=0.97 if lead_prof["gender"] == "female" else 1.02,
        ),
        CharacterConfig(
            id="friend",
            name=friend_prof["name"],
            gender=friend_prof["gender"],
            shirt_color=shirts[1],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[1],
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=friend_prof["hair_style"],
            outfit=friend_prof["outfit"],
            accessory=friend_prof["accessory"],
            glasses=friend_prof["glasses"],
            scale=0.96 if friend_prof["gender"] == "female" else 1.01,
        ),
        CharacterConfig(
            id="elder",
            name=elder_prof["name"],
            gender=elder_prof["gender"],
            shirt_color=shirts[2],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[2],
            skin_color=rng.choice(SKIN_TONES),
            hair_color="#111827" if arc["kind"] == "superhero_saviour" else "#9ca3af",
            hair_style=elder_prof["hair_style"],
            outfit="labcoat" if arc["kind"] == "bunker_apocalypse" else elder_prof["outfit"],
            accessory=elder_prof["accessory"],
            facial_hair=elder_prof["facial_hair"],
            glasses=elder_prof["glasses"],
            scale=1.14 if arc["kind"] == "superhero_saviour" else 1.0,
        ),
        CharacterConfig(
            id="kid",
            name=kid_prof["name"],
            gender=kid_prof["gender"],
            shirt_color=shirts[3],
            pants_color=rng.choice(PANTS_COLORS),
            accent_color=accents[3],
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=kid_prof["hair_style"],
            outfit=kid_prof["outfit"],
            accessory=kid_prof["accessory"],
            scale=0.79,
        ),
    ]
    _apply_research_to_cast(cast, research_dossier)

    town = TownConfig(
        seed=seed,
        biome=world["biome"],
        house_style=world["house_style"],
        house_height_mode=arc["house_height_mode"],
        road_layout="main_street",
        streetlight_color=arc["streetlight_color"],
        has_cars=True,
        has_trees=True,
        palette=palette,
    )
    _apply_research_to_town(town, research_dossier, house_style_override)

    # Dedicated vibrant outdoor Creatory Superhero / Intense Fight Storyboard (zero dark bunker rooms!)
    if arc["kind"] == "superhero_saviour":
        use_power_throw = bool(directives.get("prop_item") == "basketball" or directives.get("power_visual_type") in ("fire", "golden_aura"))
        hero_scenes: list[SceneConfig] = [
            SceneConfig(
                id="s01_hero_awakening",
                beat="hook",
                location="main_street",
                duration=7.6,
                mood="day",
                fog_density=0.04,
                narration=arc["cold_open"],
                camera=CameraConfig(shot="push_in", target_character="lead", distance=6.2, height=2.5),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 1.2), rotation_y=0, start_expression="curious", expression="happy", reaction_at=0.3, action="power_charge", look_at="camera", power_active=True),
                ],
                props=[],
                sfx=["whoosh", "thunder"],
                transition="cut",
                crowd_mode="townsfolk_cheer",
            ),
            SceneConfig(
                id="s02_town_under_threat",
                beat="hook",
                location="town_plaza",
                duration=7.4,
                mood="sunset",
                fog_density=0.05,
                narration=arc["hook_intro"],
                camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="friend", distance=7.8, height=3.0),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.25, 0.0, 0.8), rotation_y=28, start_expression="curious", expression="shocked", reaction_at=0.35, action="look_up", look_at="camera"),
                    SceneCharacterState(id="friend", position=(1.35, 0.0, 0.7), rotation_y=-35, start_expression="scared", expression="panic", reaction_at=0.25, action="warn", look_at="lead", speaking=True),
                ],
                props=[],
                sfx=["riser"],
                transition="whip_pan",
                crowd_mode="civilians_run",
            ),
            SceneConfig(
                id="s03_rooftop_power_surge",
                beat="normal_life",
                location="rooftop",
                duration=7.6,
                mood="sunset",
                fog_density=0.05,
                narration=arc["personal_stake"],
                camera=CameraConfig(shot="wide_establishing", auto_subcuts=False, target_character="lead", distance=8.0, height=3.6),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.5), rotation_y=0, start_expression="curious", expression="angry", reaction_at=0.3, action="levitate_cast", look_at="camera", power_active=True),
                ],
                props=[],
                sfx=["whoosh", "riser"],
                transition="whip_pan",
            ),
            SceneConfig(
                id="s04_friend_warning",
                beat="lore",
                location="night_market",
                duration=7.8,
                mood="sunset",
                fog_density=0.05,
                narration=arc["home_dialogue"],
                camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="friend", distance=7.6, height=2.9),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.3, 0.0, 0.7), rotation_y=36, start_expression="curious", expression="angry", reaction_at=0.32, action="power_charge", look_at="friend", speaking=True, power_active=True),
                    SceneCharacterState(id="friend", position=(1.35, 0.0, 0.7), rotation_y=-42, start_expression="scared", expression="panic", reaction_at=0.25, action="warn", look_at="lead", speaking=True),
                ],
                props=[],
                sfx=["whoosh"],
                transition="zoom_through",
            ),
            SceneConfig(
                id="s05_shield_rescue",
                beat="temptation",
                location="town_plaza",
                duration=8.0,
                mood="night",
                fog_density=0.06,
                narration=arc["elder_lore"],
                camera=CameraConfig(shot="fight_orbit", auto_subcuts=False, target_character="lead", secondary_character="elder", distance=9.5, height=3.1, shake=0.18),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.95, 0.0, 0.7), rotation_y=78, start_expression="angry", expression="angry", reaction_at=0.18, action="guard_counter", look_at="elder", power_active=True),
                    SceneCharacterState(id="elder", position=(1.95, 0.0, 0.6), rotation_y=-78, start_expression="angry", expression="angry", reaction_at=0.2, action="villain_barrage", look_at="lead", power_active=True),
                    SceneCharacterState(id="kid", position=(-3.1, 0.0, -0.5), rotation_y=35, expression="scared", action="crouch_hide", look_at="lead"),
                ],
                props=[],
                sfx=["vine_boom", "whoosh"],
                transition="flash",
            ),
            SceneConfig(
                id="s06_aerial_flight",
                beat="escalation",
                location="park_bridge",
                duration=7.6,
                mood="sunset",
                fog_density=0.05,
                narration=arc["rooftop_clue"],
                camera=CameraConfig(shot="fight_orbit", auto_subcuts=False, target_character="lead", secondary_character="elder", distance=9.6, height=4.1, shake=0.16),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.75, 0.0, 0.5), rotation_y=80, expression="angry", action="aerial_clash", look_at="elder", power_active=True),
                    SceneCharacterState(id="elder", position=(1.75, 0.0, 0.5), rotation_y=-80, expression="angry", action="aerial_clash", look_at="lead", power_active=True),
                ],
                props=[],
                sfx=["whoosh", "thunder"],
                transition="whip_pan",
            ),
            SceneConfig(
                id="s07_ground_slam_impact",
                beat="escalation",
                location="main_street",
                duration=7.8,
                mood="night",
                fog_density=0.06,
                narration=arc["bridge_clue"],
                camera=CameraConfig(shot="fight_orbit", auto_subcuts=False, target_character="lead", secondary_character="elder", distance=9.4, height=3.2, shake=0.22),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.6, 0.0, 0.6), rotation_y=80, expression="angry", action="dash_punch_combo", look_at="elder", power_active=True),
                    SceneCharacterState(id="elder", position=(1.45, 0.0, 0.55), rotation_y=-80, start_expression="angry", expression="shocked", reaction_at=0.26, action="hit_knockback", look_at="lead", power_active=True),
                ],
                props=[],
                sfx=["vine_boom", "thunder"],
                transition="flash",
                crowd_mode="civilians_run",
            ),
            SceneConfig(
                id="s08_teleport_ambush",
                beat="chase",
                location="harbor_pier",
                duration=7.4,
                mood="night",
                fog_density=0.06,
                narration=arc["curfew_panic"],
                camera=CameraConfig(shot="fight_orbit", auto_subcuts=False, target_character="lead", secondary_character="elder", distance=8.6, height=3.0),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.45, 0.0, 0.65), rotation_y=74, expression="angry", action="teleport_blink", look_at="elder", power_active=True),
                    SceneCharacterState(id="elder", position=(1.55, 0.0, 0.5), rotation_y=-74, start_expression="angry", expression="shocked", reaction_at=0.38, action="villain_barrage", look_at="lead", power_active=True),
                ],
                props=[],
                sfx=["whoosh", "gasp_sting"],
                transition="whip_pan",
            ),
            SceneConfig(
                id="s09_ultimate_beam_climax",
                beat="climax",
                location="town_plaza",
                duration=8.2,
                mood="storm",
                fog_density=0.06,
                narration=arc["alley_sneak"],
                camera=CameraConfig(shot="fight_orbit", auto_subcuts=False, target_character="lead", secondary_character="elder", distance=9.8, height=3.3, shake=0.24),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.8, 0.0, 0.65), rotation_y=82, start_expression="angry", expression="angry", reaction_at=0.18, action="power_throw" if use_power_throw else "cast_beam", look_at="elder", power_active=True),
                    SceneCharacterState(id="elder", position=(1.8, 0.0, 0.5), rotation_y=-82, start_expression="angry", expression="panic", reaction_at=0.58 if use_power_throw else 0.34, action="hit_knockback", look_at="lead", power_active=True),
                ],
                props=[],
                sfx=["thunder", "vine_boom"],
                transition="flash",
            ),
            SceneConfig(
                id="s10_town_victory_and_tease",
                beat="outro",
                location="main_street",
                duration=8.4,
                mood="day",
                fog_density=0.04,
                narration=arc["friend_warn"],
                camera=CameraConfig(shot="wide_establishing", auto_subcuts=False, target_character="lead", distance=7.6, height=2.9),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.9), rotation_y=0, expression="happy", action="celebrate", look_at="camera", power_active=True),
                    SceneCharacterState(id="friend", position=(-1.65, 0.0, 0.3), rotation_y=24, expression="laugh", action="point_cheer", look_at="lead"),
                    SceneCharacterState(id="kid", position=(1.6, 0.0, 0.4), rotation_y=-24, expression="happy", action="wave", look_at="lead"),
                ],
                props=[],
                sfx=["chime", "whoosh"],
                transition="cross_dissolve",
                crowd_mode="townsfolk_cheer",
            ),
            SceneConfig(
                id="s11_rooftop_part2_cliffhanger",
                beat="outro",
                location="rooftop",
                duration=8.2,
                mood="sunset",
                fog_density=0.05,
                narration=arc["kid_danger"],
                camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=5.4, height=2.5),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.5), rotation_y=0, start_expression="happy", expression="suspicious", reaction_at=0.45, action="power_charge", look_at="camera", power_active=True),
                ],
                props=[],
                sfx=["riser", "thunder"],
                transition="fade",
            ),
        ]
        if 0 < target_duration <= 45:
            scenes = [hero_scenes[0], hero_scenes[4], hero_scenes[8], hero_scenes[9]]
        elif 45 < target_duration <= 105:
            scenes = [hero_scenes[0], hero_scenes[2], hero_scenes[4], hero_scenes[5], hero_scenes[6], hero_scenes[8], hero_scenes[9], hero_scenes[10]]
        else:
            scenes = hero_scenes
    else:
        # Ensure every short-rule story uses Roblox-Cinema camera choreography AND visuals that match its OWN plot!
        is_bunker_visual = arc["kind"] == "bunker_apocalypse" or lang == "en"
        outdoor_drone_loc = "main_street" if (is_bunker_visual or world["cold_open_loc"] in ("dark_alley", "school_classroom", "house_interior")) else world["cold_open_loc"]
        showcase_a_loc = "underwater_dome" if is_bunker_visual else world["indoor_loc"]
        showcase_b_loc = "luxury_mansion" if (is_bunker_visual or arc["kind"] == "timer") else world["hub_loc"]
        is_dome_a = showcase_a_loc == "underwater_dome"
        is_mansion_b = showcase_b_loc == "luxury_mansion"

        scenes = [
            # === ACT 1: DRONE CITY DIVE, BEHIND-TO-FRONT HERO REVEAL, CHAOS & CUTAWAY / CHASE ===
            SceneConfig(
                id="s01_drone_opening",
                beat="hook",
                location=outdoor_drone_loc,
                duration=7.6,
                mood=arc["hook_mood"],
                fog_density=0.22,
                narration=arc["cold_open"],
                camera=CameraConfig(shot="drone_dive", target=(0.0, 2.2, -12.0), distance=18.0, height=16.0),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 2.0), rotation_y=180, expression="neutral", action="walk", move_to=(0.0, 0.0, -4.0)),
                ],
                props=[],
                sfx=["whoosh", "riser"],
                transition="cut",
            ),
            SceneConfig(
                id="s02_hero_reveal_and_chaos",
                beat="hook",
                location="main_street",
                duration=8.2,
                mood=arc["hook_mood"],
                fog_density=0.14,
                narration=arc["hook_intro"],
                camera=CameraConfig(shot="back_to_front_hero", target_character="lead", distance=6.5, height=2.6),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 2.5), rotation_y=0, start_expression="neutral", expression="curious", reaction_at=0.45, action="walk_and_stop", move_to=(0.0, 0.0, 0.0), look_at="camera"),
                    SceneCharacterState(id="friend", position=(-3.0, 0.0, -2.5), rotation_y=70, expression="scared", action="idle", look_at="lead"),
                ],
                props=[SceneProp(type=arc["prop_type"], position=(-3.6, 0.0, -7.5), scale=1.05, label=arc["prop_label"])],
                sfx=["clock_toll"],
                transition="cut",
                crowd_mode="civilians_run",
            ),
            SceneConfig(
                id="s03_underground_cutaway",
                beat="normal_life",
                location="cutaway_underground" if is_bunker_visual else world["stake_loc"],
                duration=8.4,
                mood=arc["hook_mood"],
                fog_density=0.06,
                narration=arc["personal_stake"],
                camera=CameraConfig(
                    shot="elevator_descend" if is_bunker_visual else "dutch_overhead",
                    target=(0.0, -6.0, -4.0) if is_bunker_visual else (0.0, 2.0, -2.0),
                    target_character=None if is_bunker_visual else "lead",
                    distance=15.0 if is_bunker_visual else 10.5,
                    height=3.4 if is_bunker_visual else 5.0,
                ),
                characters=[
                    SceneCharacterState(id="lead", position=(-1.1, 0.0, 0.6), rotation_y=70, start_expression="neutral", expression="suspicious", reaction_at=0.28, action="idle", look_at="friend"),
                    SceneCharacterState(id="friend", position=(1.2, 0.0, 0.6), rotation_y=-70, start_expression="curious", expression="scared", reaction_at=0.35, action="idle", look_at="lead"),
                ],
                props=[],
                sfx=["chime", "whoosh"],
                transition="cross_dissolve",
            ),

            # === ACT 2: HIGH-CONCEPT WORLD MONTAGE (MATCHED TO THIS STORY'S PLOT!) ===
            SceneConfig(
                id="s04_world_showcase_a",
                beat="normal_life",
                location=showcase_a_loc,
                duration=8.8,
                mood="day" if is_dome_a else ("warm_indoor" if showcase_a_loc in ("house_interior", "school_classroom") else arc["day_mood"]),
                fog_density=0.05,
                narration=arc["home_dialogue"],
                camera=CameraConfig(
                    shot="orbit" if is_dome_a else "two_shot_interaction",
                    target=(0.0, 3.6, -3.5) if is_dome_a else (0.0, 1.8, 0.0),
                    target_character=None if is_dome_a else "friend",
                    secondary_character=None if is_dome_a else "lead",
                    distance=22.0 if is_dome_a else 8.2,
                    height=7.2 if is_dome_a else 3.5,
                ),
                characters=[
                    SceneCharacterState(id="friend", position=(1.4, 0.9 if is_dome_a else 0.0, -2.8 if is_dome_a else 0.6), rotation_y=-75, start_expression="scared", expression="panic", reaction_at=0.25, action="warn", look_at="lead", speaking=True),
                    SceneCharacterState(id="lead", position=(-1.4, 0.9 if is_dome_a else 0.0, -2.8 if is_dome_a else 0.6), rotation_y=75, start_expression="curious", expression="angry", reaction_at=0.45, action="talk", look_at="friend", speaking=True),
                ],
                props=[],
                sfx=["whoosh"],
                transition="cross_dissolve",
            ),
            SceneConfig(
                id="s05_world_showcase_b",
                beat="lore",
                location=showcase_b_loc,
                duration=8.8,
                mood="warm_indoor" if is_mansion_b else arc["dusk_mood"],
                fog_density=0.06,
                narration=arc["elder_lore"],
                camera=CameraConfig(
                    shot="wide_establishing" if is_mansion_b else "two_shot_interaction",
                    target=(0.0, 3.6, -3.5) if is_mansion_b else (0.0, 2.0, -2.0),
                    target_character=None if is_mansion_b else "elder",
                    secondary_character=None if is_mansion_b else "lead",
                    distance=13.8 if is_mansion_b else 8.6,
                    height=5.2 if is_mansion_b else 3.6,
                ),
                characters=[
                    SceneCharacterState(id="elder", position=(2.9 if is_mansion_b else 1.8, 0.0, -5.8 if is_mansion_b else 0.6), rotation_y=-35 if is_mansion_b else -65, start_expression="happy", expression="suspicious", reaction_at=0.35, action="talk", look_at="lead", speaking=True),
                    SceneCharacterState(id="lead", position=(-1.8 if is_mansion_b else -1.8, 0.0, -6.4 if is_mansion_b else 0.6), rotation_y=25 if is_mansion_b else 65, start_expression="curious", expression="shocked", reaction_at=0.4, action="idle", look_at="elder"),
                    SceneCharacterState(id="kid", position=(1.2 if is_mansion_b else 0.0, 0.0, -7.2 if is_mansion_b else -1.4), rotation_y=-15, expression="happy", action="idle", look_at="elder"),
                ],
                props=[],
                sfx=["chime"],
                transition="cut",
            ),
            SceneConfig(
                id="s06_mystery_corridor_or_clue",
                beat="lore",
                location="vault_corridor" if is_bunker_visual else world["clue_loc"],
                duration=8.4,
                mood="night" if is_bunker_visual else arc["dusk_mood"],
                fog_density=0.14,
                narration=arc["rooftop_clue"],
                camera=CameraConfig(shot="corridor_push" if is_bunker_visual else "dutch_overhead", target_character="lead", distance=8.8, height=3.5),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 1.0), rotation_y=180, start_expression="curious", expression="shocked", reaction_at=0.32, action="walk_and_stop", move_to=(0.0, 0.0, -5.0)),
                ],
                props=[],
                sfx=["riser"],
                transition="cross_dissolve",
                vault_label=cpack["vault_label"] if is_bunker_visual else None,
            ),
            SceneConfig(
                id="s07_lonely_hideout",
                beat="lore",
                location="abandoned_station" if is_bunker_visual else world["kid_loc"],
                duration=8.6,
                mood="night" if is_bunker_visual else arc["dusk_mood"],
                fog_density=0.18,
                narration=arc["bridge_clue"],
                camera=CameraConfig(
                    shot="high_angle_town" if is_bunker_visual else "two_shot_interaction",
                    target_character="lead" if is_bunker_visual else "kid",
                    secondary_character=None if is_bunker_visual else "lead",
                    distance=7.2 if is_bunker_visual else 8.0,
                    height=4.8 if is_bunker_visual else 3.4,
                ),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.4), rotation_y=0, expression="scared", action="lie_down"),
                ] if is_bunker_visual else [
                    SceneCharacterState(id="kid", position=(-1.4, 0.0, 0.8), rotation_y=70, expression="scared", action="talk", look_at="lead", speaking=True),
                    SceneCharacterState(id="lead", position=(1.4, 0.0, 0.8), rotation_y=-70, expression="curious", action="kneel", look_at="kid"),
                ],
                props=[],
                sfx=["heartbeat"],
                transition="cross_dissolve",
            ),

            # === ACT 3: WINDOW DISCOVERY / CURFEW PANIC, CROWD CHASE & EERIE FREEZE-STARE ===
            SceneConfig(
                id="s08_window_discovery",
                beat="temptation",
                location="abandoned_station" if is_bunker_visual else world["rush_loc"],
                duration=8.4,
                mood="night" if is_bunker_visual else arc["dusk_mood"],
                fog_density=0.22,
                narration=arc["curfew_panic"],
                camera=CameraConfig(shot="over_shoulder" if is_bunker_visual else "front_chase_pullback", target_character="lead", distance=6.5, height=2.6),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, -1.2 if is_bunker_visual else 0.0), rotation_y=180 if is_bunker_visual else 0, start_expression="scared", expression="shocked", reaction_at=0.35, action="peek_counter" if is_bunker_visual else "sprint_camera"),
                ],
                props=[],
                sfx=["footsteps", "clock_toll"],
                transition="cut",
                crowd_mode="none" if is_bunker_visual else "civilians_run",
            ),
            SceneConfig(
                id="s09_crowd_chase_anomaly",
                beat="temptation",
                location="main_street",
                duration=8.6,
                mood=arc["hook_mood"] if arc["kind"] == "bunker_apocalypse" else arc["night_mood"],
                fog_density=0.26,
                narration=arc["alley_sneak"],
                camera=CameraConfig(shot="crowd_part_track", target_character="lead", distance=7.8, height=2.8),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, -2.5), rotation_y=0, start_expression="scared", expression="shocked", reaction_at=0.35, action="sprint_camera", move_to=(0.0, 0.0, 3.8)),
                ],
                props=[],
                sfx=["footsteps", "heartbeat"],
                transition="cross_dissolve",
                crowd_mode=cpack["crowd_chase"],
            ),
            SceneConfig(
                id="s10_they_freeze_and_stare",
                beat="temptation",
                location="main_street",
                duration=8.8,
                mood=arc["hook_mood"] if arc["kind"] == "bunker_apocalypse" else arc["night_mood"],
                fog_density=0.28,
                narration=arc["friend_warn"],
                camera=CameraConfig(shot="closeup_reaction" if is_bunker_visual else "two_shot_interaction", target_character="lead", secondary_character=None if is_bunker_visual else "friend", distance=5.6 if is_bunker_visual else 7.6, height=2.6 if is_bunker_visual else 3.2),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.6), rotation_y=0, start_expression="curious", expression="shocked", reaction_at=0.28, action="stare_freeze", look_at="camera"),
                ] if is_bunker_visual else [
                    SceneCharacterState(id="friend", position=(-1.4, 0.0, 0.8), rotation_y=75, start_expression="scared", expression="panic", reaction_at=0.2, action="warn", look_at="lead", speaking=True),
                    SceneCharacterState(id="lead", position=(1.4, 0.0, 0.8), rotation_y=-75, start_expression="shocked", expression="angry", reaction_at=0.45, action="talk", look_at="friend", speaking=True),
                ],
                props=[],
                sfx=["gasp_sting", "heartbeat"],
                transition="cut",
                crowd_mode=cpack["crowd_stare"],
            ),

            # === ACT 4: GIANT VAULT DOOR OPENING IN BLINDING WHITE LIGHT ===
            SceneConfig(
                id="s11_leading_to_vault",
                beat="temptation",
                location="vault_corridor",
                duration=8.6,
                mood="night",
                fog_density=0.22,
                narration=arc["kid_danger"],
                camera=CameraConfig(shot="corridor_push", target_character="lead", distance=8.0, height=2.9),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 2.0), rotation_y=180, expression="curious", action="walk", move_to=(0.0, 0.0, -7.5)),
                ],
                props=[],
                sfx=["footsteps", "riser"],
                transition="cross_dissolve",
                vault_label=cpack["vault_label"],
            ),
            SceneConfig(
                id="s12_vault_door_opens",
                beat="escalation",
                location="vault_corridor",
                duration=8.6,
                mood="night",
                fog_density=0.18,
                narration=arc["eruption"],
                camera=CameraConfig(shot="corridor_push", target_character="lead", distance=6.5, height=2.8, shake=0.22),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, -9.2), rotation_y=180, start_expression="curious", expression="shocked", reaction_at=0.4, action="touch_door"),
                ],
                props=[],
                sfx=["vault_open", "riser"],
                transition="cut",
                door_open=True,
                vault_label=cpack["vault_label"],
            ),

            # === ACT 5: CIRCULAR 48-SCREEN COMMAND CENTER -> LIVE NAME SEARCH -> RED ALERT LOCKDOWN! ===
            SceneConfig(
                id="s13_enter_monitor_room",
                beat="escalation",
                location="monitor_command",
                duration=8.6,
                mood="night",
                fog_density=0.12,
                narration=arc["rescue"],
                camera=CameraConfig(shot="screen_tilt_reveal", target_character="lead", distance=8.0, height=3.0),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 1.8), rotation_y=180, expression="shocked", action="walk_and_stop", move_to=(0.0, 0.0, -0.5)),
                ],
                props=[],
                sfx=["chime", "whoosh"],
                transition="flash",
                screen_text=cpack["scr_live"],
                screen_alert=False,
            ),
            SceneConfig(
                id="s14_search_name_terminal",
                beat="escalation",
                location="monitor_command",
                duration=8.8,
                mood="night",
                fog_density=0.12,
                narration=arc["violation"],
                camera=CameraConfig(shot="screen_tilt_reveal", target_character="lead", distance=6.4, height=2.8),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, -0.8), rotation_y=180, expression="suspicious", action="type_console"),
                ],
                props=[],
                sfx=["typing_clicks", "riser"],
                transition="cut",
                screen_text=cpack["scr_search"],
                screen_alert=False,
            ),
            SceneConfig(
                id="s15_red_alert_twist",
                beat="escalation",
                location="monitor_command",
                duration=8.8,
                mood="red_alert",
                fog_density=0.18,
                narration=arc["closeup_terror"],
                camera=CameraConfig(shot="screen_tilt_reveal", target_character="lead", distance=5.8, height=2.6, shake=0.35),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.0), rotation_y=0, start_expression="shocked", expression="panic", reaction_at=0.22, action="step_back", look_at="camera"),
                ],
                props=[],
                sfx=["red_klaxon", "vine_boom"],
                transition="flash",
                screen_text=cpack["scr_alert"],
                screen_alert=True,
            ),

            # === ACT 6: SURROUNDED, RECORDING FLASHBACK, BOWING CROWD & COUNTDOWN CLIFFHANGER ===
            SceneConfig(
                id="s16_surrounded_waiting",
                beat="chase",
                location="monitor_command",
                duration=9.0,
                mood="red_alert",
                fog_density=0.18,
                narration=arc["loophole"],
                camera=CameraConfig(shot="crowd_part_track", target_character="lead", distance=7.2, height=2.8),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, -0.4), rotation_y=0, expression="panic", action="head_turn", look_at="camera"),
                ],
                props=[],
                sfx=["heartbeat", "riser"],
                transition="cut",
                screen_text=cpack["scr_lock"],
                screen_alert=True,
                crowd_mode=cpack["crowd_stare"],
            ),
            SceneConfig(
                id="s17_recording_flashback",
                beat="chase",
                location="school_classroom",
                duration=9.0,
                mood="warm_indoor",
                fog_density=0.1,
                narration=arc["chamber_reveal"],
                camera=CameraConfig(shot="closeup_reaction", target_character="elder", distance=5.4, height=2.6),
                characters=[
                    SceneCharacterState(id="elder", position=(0.0, 0.0, 0.6), rotation_y=0, start_expression="scared", expression="shocked", reaction_at=0.3, action="talk", look_at="camera", speaking=True),
                ],
                props=[],
                sfx=["vine_boom", "gasp_sting"],
                transition="flash",
            ),
            SceneConfig(
                id="s18_truth_realization",
                beat="chase",
                location="monitor_command",
                duration=9.2,
                mood="red_alert",
                fog_density=0.18,
                narration=arc["confession"],
                camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=4.9, height=2.5),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.2), rotation_y=0, start_expression="shocked", expression="scared", reaction_at=0.25, action="idle", look_at="camera"),
                ],
                props=[],
                sfx=["riser", "heartbeat"],
                transition="cross_dissolve",
                screen_text=cpack["scr_truth"],
                screen_alert=True,
                crowd_mode=cpack["crowd_stare"],
            ),
            SceneConfig(
                id="s19_bow_and_countdown",
                beat="climax",
                location="monitor_command",
                duration=9.2,
                mood="red_alert",
                fog_density=0.2,
                narration=arc["climax_sky"],
                camera=CameraConfig(shot="screen_tilt_reveal", target_character="lead", distance=7.5, height=3.0, shake=0.28),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, -0.4), rotation_y=0, expression="shocked", action="idle", look_at="camera"),
                ],
                props=[],
                sfx=["countdown_beep", "vine_boom"],
                transition="cut",
                screen_text=cpack["scr_count"],
                screen_alert=True,
                crowd_mode=cpack["crowd_bow"],
            ),
            SceneConfig(
                id="s20_phase_two_cliffhanger",
                beat="outro",
                location="monitor_command",
                duration=9.4,
                mood="red_alert",
                fog_density=0.22,
                narration=arc["outro_cta"],
                camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=4.8, height=2.5, shake=0.0),
                characters=[
                    SceneCharacterState(id="lead", position=(0.0, 0.0, 0.4), rotation_y=0, start_expression="shocked", expression="suspicious", reaction_at=0.35, action="idle", look_at="camera"),
                ],
                props=[],
                sfx=["gasp_sting", "red_klaxon"],
                transition="fade",
                screen_text=cpack["scr_outro"],
                screen_alert=True,
                crowd_mode=cpack["crowd_bow"],
            ),
        ]

        if 0 < target_duration <= 45:
            scenes = [scenes[0], scenes[3], scenes[15], scenes[19]]
        elif 45 < target_duration <= 105:
            scenes = [scenes[0], scenes[2], scenes[3], scenes[6], scenes[11], scenes[15], scenes[17], scenes[19]]

    # Intelligent film-direction pass
    prev_loc = None
    for idx, sc in enumerate(scenes):
        has_quote = "'" in sc.narration or '"' in sc.narration
        for ch in sc.characters:
            if not has_quote:
                ch.speaking = False
            if not ch.speaking and ch.action == "talk" and not has_quote:
                ch.action = "idle"
        if idx == 0:
            sc.transition = "cut"
        elif sc.transition not in ("fade", "flash"):
            if sc.location == prev_loc:
                sc.transition = "cut"
            elif idx % 2 == 1:
                sc.transition = "whip_pan"
            else:
                sc.transition = "zoom_through"
        if sc.beat not in ("escalation", "climax") and sc.camera.shake > 0:
            sc.camera.shake = 0.0
        prev_loc = sc.location

    title_prefix = "In This Town" if lang == "en" else "Sa Bayang Ito"
    story_title = clean_rule[:58] if (arc["kind"] == "superhero_saviour" and lead_prof["name"].lower() in clean_rule.lower()) else f"{title_prefix} ({town_name}): {clean_rule[:44]}"
    eff_kind: Any = story_kind if story_kind in ("daily_life", "mystery", "scary", "explainer") else "mystery"
    built_story = StoryConfig(
        slug=story_slug,
        title=story_title,
        rule=clean_rule,
        language=lang,
        voice=voice,
        voice_rate="+4%",
        bgm_mood=arc["bgm_mood"],
        visual_style=eff_vstyle,
        story_kind=eff_kind,
        target_duration=target_duration,
        town=town,
        cast=cast,
        scenes=scenes,
        research_brief=_compact_research_brief(research_dossier),
    )
    built_story = _enforce_sa_bayang_ito_and_quality(built_story, visual_notes=visual_notes)
    try:
        learn_from_story(built_story.model_dump(mode="json"))
    except Exception:
        pass
    return built_story


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate a 3-minute multi-location Roblox-Cinema storyboard JSON from a rule."
    )
    parser.add_argument("--rule", required=True, help="Story premise/rule for the town.")
    parser.add_argument("--out", help="Output JSON path (defaults to stories/<slug>.json).")
    parser.add_argument("--slug", help="Optional custom slug.")
    parser.add_argument("--language", default="tl", choices=["tl", "en"], help="Story language: tl or en.")
    parser.add_argument("--duration", type=float, default=180.0, help="Target duration in seconds (default: 180).")
    parser.add_argument(
        "--voice",
        default="creatory-free-tl-male",
        help="Voice profile (default: creatory-free-tl-male).",
    )
    args = parser.parse_args()

    story = generate_story_from_rule(
        args.rule,
        slug=args.slug,
        voice=args.voice,
        language=args.language,
        target_duration=args.duration,
    )
    out_path = Path(args.out) if args.out else Path("stories") / f"{story.slug}.json"
    save_story(story, out_path)
    print(f"Generated storyboard ({len(story.scenes)} scenes, biome={story.town.biome}): {out_path}")


if __name__ == "__main__":
    main()
