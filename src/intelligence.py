"""Self-Learning Web Research, Live Trend Intelligence & Adaptive Visual Memory Engine.

Gives the 3D Story Studio genuine online research, live trending awareness, and persistent
self-learning memory (`data/story_brain.sqlite`):

1. Live Multi-Source Web Research (Zero API Key Required):
   - Wikipedia API (English + Tagalog) for factual real-world places, professions, cultures, & figures
   - DuckDuckGo Lite Web Search for real-world outfits, visual appearances, landmarks, & memes
   - Google News RSS Search for real-time news & viral context on the user's exact topic
   - Google Trends Daily RSS (PH + Global) for what's trending TODAY

2. Visual Grounding (Accurate Character Appearance + 3D World/Background):
   - Translates online findings + learned SQLite memory into exact schema-valid:
     * Character appearance (`outfit`, `shirt_color`, `pants_color`, `accent_color`, `hair_style`,
       `accessory`, `glasses`, `facial_hair`, `skin_color`, `gender`)
     * 3D World & Background (`biome`, `house_style`, `palette`, `preferred_locations`,
       `preferred_mood`, `signage`, `props_hints`)

3. True Continuous Self-Learning (`data/story_brain.sqlite`):
   - Learns & caches every researched topic and visual attribute discovered online
   - Learns & reinforces keyword -> visual/background weights from EVERY generated story
   - Learns directly from USER EDITS (diffs between AI storyboard and user-edited cast/locations)
   - Supports explicit user teaching (`/api/brain/teach`) so the brain improves forever!
"""

from __future__ import annotations

import html
import json
import re
import sqlite3
import threading
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
DB_PATH = DATA_DIR / "story_brain.sqlite"
_DB_LOCK = threading.Lock()

USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) StoryCinemaStudio/2.0"

# =============================================================================
# 1. VISUAL SEMANTIC VOCABULARY (Maps Researched Real-World Text -> 3D Assets!)
# =============================================================================

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "about", "when", "where",
    "what", "which", "who", "will", "have", "been", "were", "their", "there", "they", "them",
    "then", "than", "also", "just", "only", "over", "under", "after", "before", "while",
    "story", "town", "people", "everyone", "every", "someone", "attempt", "gain", "make",
    "create", "write", "generate", "give", "parody", "parady", "issue", "issues", "today",
    "viral", "trend", "trending", "craze", "ordinary", "local", "caught", "middle", "twist",
    "surprising", "discovers", "behind", "talking", "stop", "can't", "cant", "real", "news",
    "video", "related", "tiktok", "right", "now", "funny", "comedy", "please", "want", "like",
    "ang", "mga", "sa", "ng", "na", "ay", "at", "ni", "si", "ko", "mo", "ka", "ito", "iyan",
    "iyon", "para", "dahil", "kapag", "tuwing", "bawat", "isang", "bayang", "bayan", "kwento",
    "kung", "pero", "kasi", "lang", "naman", "talaga", "yung", "nung", "dito", "doon", "wala",
    "may", "hindi", "bawal", "lahat", "tao", "siya", "niya", "sila", "nila", "kami", "tayo",
    "ngayong", "araw", "usap", "usapan", "buong", "residente", "biglang", "nasangkot", "gitna",
    "kasikatan", "nadiskubre", "nakakagulat", "likod", "gumising", "balitang", "saksi", "nagbunyag",
    "in", "on", "of", "to", "a", "an", "is", "are", "was", "be", "by", "as", "or", "it", "his", "her", "me",
}

ACRONYM_EXPANSIONS: dict[str, str] = {
    "pbb": "Pinoy Big Brother",
    "pba": "Philippine Basketball Association",
    "nbl": "National Basketball League",
    "nba": "NBA Basketball",
    "uaap": "UAAP Philippines",
    "bgc": "Bonifacio Global City",
    "mpl": "Mobile Legends MPL",
    "mlbb": "Mobile Legends",
    "sb19": "SB19 P-pop",
    "bini": "BINI P-pop",
    "pagasa": "PAGASA weather typhoon",
    "mmda": "MMDA Manila traffic",
    "mrt": "Manila MRT train",
    "lrt": "Manila LRT train",
}

# Profession / Archetype Visual Grounding Dictionary (expanded continuously by SQLite learned_patterns!)
ROLE_VISUAL_CATALOG: list[dict[str, Any]] = [
    {
        "triggers": ["firefighter", "fireman", "bumbero", "fire truck", "firefighter's", "burning building", "fire rescue"],
        "label": "Firefighter Rescue Gear",
        "outfit": "jacket",
        "shirt_color": "#dc2626",
        "pants_color": "#1e293b",
        "accent_color": "#facc15",
        "hair_style": "cap",
        "accessory": "badge",
        "locations": ["main_street", "rooftop", "dark_alley", "control_room"],
        "mood": "sunset",
    },
    {
        "triggers": ["police", "pulis", "cop", "officer", "detective", "investigator", "security guard", "enforcer", "mmda", "nbi"],
        "label": "Law Enforcement / Detective",
        "outfit": "uniform",
        "shirt_color": "#1d4ed8",
        "pants_color": "#0f172a",
        "accent_color": "#facc15",
        "hair_style": "cap",
        "accessory": "badge",
        "locations": ["main_street", "dark_alley", "control_room", "school_classroom"],
        "mood": "night",
    },
    {
        "triggers": ["doctor", "doktor", "nurse", "nars", "hospital", "clinic", "scientist", "researcher", "chemist", "surgeon", "medical", "virus", "vaccine", "laboratory", "lab"],
        "label": "Medical / Lab Specialist",
        "outfit": "labcoat",
        "shirt_color": "#f8fafc",
        "pants_color": "#0f766e",
        "accent_color": "#38bdf8",
        "hair_style": "side_part",
        "accessory": "badge",
        "glasses": True,
        "locations": ["control_room", "monitor_command", "house_interior", "main_street"],
        "mood": "warm_indoor",
    },
    {
        "triggers": ["chef", "cook", "kusinero", "baker", "barista", "carinderia", "tindera", "vendor", "street food", "kwek", "fishball", "taho", "jollibee", "restaurant", "cafe", "coffee", "ramen", "sushi", "bakery"],
        "label": "Chef / Food Vendor",
        "outfit": "apron",
        "shirt_color": "#dc2626",
        "pants_color": "#1f2937",
        "accent_color": "#facc15",
        "hair_style": "cap",
        "accessory": "none",
        "locations": ["night_market", "house_interior", "main_street", "town_plaza"],
        "mood": "day",
        "prop_hint": "carinderia_stall",
    },
    {
        "triggers": ["surfer", "fisherman", "mangingisda", "sailor", "diver", "lifeguard", "island", "siargao", "boracay", "palawan", "beach", "ocean", "tsunami", "bangka", "pearl", "coral", "sea"],
        "label": "Coastal / Island Explorer",
        "outfit": "vest",
        "shirt_color": "#0284c7",
        "pants_color": "#f59e0b",
        "accent_color": "#fef08a",
        "hair_style": "curly",
        "accessory": "none",
        "biome": "coastal_bay",
        "house_style": "quiet_barrio",
        "palette": ["#0284c7", "#38bdf8", "#f59e0b", "#fb7185", "#10b981", "#fef3c7", "#0ea5e9", "#f97316"],
        "locations": ["harbor_pier", "underwater_dome", "town_plaza", "park_bridge"],
        "mood": "day",
    },
    {
        "triggers": ["farmer", "magsasaka", "provincial", "probinsya", "bukid", "rice field", "harvest", "barrio", "kalabaw", "carabao", "rural", "mountain", "hiker", "mountaineer", "baguio", "sagada", "cordillera", "igorot"],
        "label": "Highland / Barrio Local",
        "outfit": "casual",
        "shirt_color": "#15803d",
        "pants_color": "#78350f",
        "accent_color": "#f59e0b",
        "hair_style": "straw_hat",
        "accessory": "backpack",
        "biome": "mountain_valley",
        "house_style": "quiet_barrio",
        "palette": ["#15803d", "#22c55e", "#d97706", "#b45309", "#f59e0b", "#0d9488", "#65a30d", "#92400e"],
        "locations": ["forest_shrine", "park_bridge", "town_plaza", "house_interior"],
        "mood": "day",
    },
    {
        "triggers": ["ceo", "billionaire", "millionaire", "businessman", "lawyer", "abogado", "politician", "mayor", "president", "senator", "banker", "executive", "corporate", "office", "makati", "bgc", "wall street", "startup", "founder", "tycoon"],
        "label": "Executive / Suit",
        "outfit": "suit",
        "shirt_color": "#1e293b",
        "pants_color": "#0f172a",
        "accent_color": "#ef4444",
        "hair_style": "side_part",
        "accessory": "none",
        "biome": "metro_city",
        "house_style": "tiered_wealth",
        "palette": ["#334155", "#1e3a8a", "#0f766e", "#f59e0b", "#475569", "#0284c7", "#6366f1", "#64748b"],
        "locations": ["luxury_mansion", "school_classroom", "main_street", "monitor_command"],
        "mood": "day",
        "prop_hint": "office_counter",
    },
    {
        "triggers": ["pbb", "pinoy big brother", "big brother", "housemate", "housemates", "eviction", "confession room", "reality show", "bahay ni kuya"],
        "label": "Reality TV House / PBB Collab",
        "outfit": "jacket",
        "shirt_color": "#eab308",
        "pants_color": "#1e3a8a",
        "accent_color": "#ef4444",
        "accessory": "none",
        "biome": "heritage_pueblo",
        "house_style": "colorful_suburb",
        "palette": ["#facc15", "#2563eb", "#ef4444", "#ec4899", "#10b981", "#fb923c", "#38bdf8", "#a855f7"],
        "locations": ["luxury_mansion", "control_room", "rooftop", "vault_corridor", "monitor_command", "town_plaza"],
        "mood": "warm_indoor",
    },
    {
        "triggers": ["streamer", "vlogger", "youtuber", "gamer", "esports", "hacker", "programmer", "coder", "developer", "crypto", "podcast"],
        "label": "Tech Creator / Gamer",
        "outfit": "hoodie",
        "shirt_color": "#0ea5e9",
        "pants_color": "#1e293b",
        "accent_color": "#f43f5e",
        "hair_style": "spiky",
        "accessory": "backpack",
        "biome": "metro_city",
        "house_style": "dense_street",
        "palette": ["#0ea5e9", "#6366f1", "#ec4899", "#14b8a6", "#f59e0b", "#3b82f6", "#a855f7", "#22c55e"],
        "locations": ["control_room", "rooftop", "monitor_command", "house_interior"],
        "mood": "warm_indoor",
        "prop_hint": "livestream_rig",
    },
    {
        "triggers": ["student", "estudyante", "high school", "college", "university", "teacher", "guro", "professor", "classroom", "exam", "campus", "up diliman", "ateneo", "la salle", "ust", "scholarship"],
        "label": "Student / Campus",
        "outfit": "uniform",
        "shirt_color": "#f8fafc",
        "pants_color": "#1e3a8a",
        "accent_color": "#dc2626",
        "hair_style": "short",
        "accessory": "backpack",
        "locations": ["school_classroom", "main_street", "park_bridge", "house_interior"],
        "mood": "day",
    },
    {
        "triggers": ["rider", "delivery", "grab", "foodpanda", "lalamove", "angkas", "joyride", "jeepney", "tricycle", "driver", "commuter", "traffic", "edsa", "mrt", "lrt"],
        "label": "Delivery Rider / Commuter",
        "outfit": "jacket",
        "shirt_color": "#16a34a",
        "pants_color": "#1f2937",
        "accent_color": "#facc15",
        "hair_style": "cap",
        "accessory": "backpack",
        "biome": "metro_city",
        "house_style": "dense_street",
        "locations": ["main_street", "night_market", "town_plaza", "house_interior"],
        "mood": "day",
    },
    {
        "triggers": ["basketball", "pba", "nba", "nbl", "nbl27", "gilas", "squad", "athlete", "boxer", "boxing", "pacquiao", "gymnast", "yulo", "volleyball", "runner", "marathon", "olympics", "champion", "tournament", "coach", "jersey"],
        "label": "Athlete / Champion",
        "outfit": "vest",
        "shirt_color": "#1d4ed8",
        "pants_color": "#dc2626",
        "accent_color": "#facc15",
        "hair_style": "bandana",
        "accessory": "none",
        "locations": ["town_plaza", "main_street", "monitor_command", "house_interior"],
        "mood": "day",
    },
    {
        "triggers": ["singer", "pop star", "idol", "kpop", "ppop", "bini", "sb19", "concert", "musician", "band", "dancer", "actress", "actor", "celebrity", "artist", "painter"],
        "label": "Performer / Artist",
        "outfit": "jacket",
        "shirt_color": "#ec4899",
        "pants_color": "#1e1b4b",
        "accent_color": "#facc15",
        "hair_style": "beret",
        "accessory": "scarf",
        "locations": ["monitor_command", "town_plaza", "luxury_mansion", "main_street"],
        "mood": "day",
    },
    {
        "triggers": ["soldier", "army", "military", "survivor", "apocalypse", "zombie", "bunker", "post-apocalyptic", "wasteland", "fallout", "nuclear", "scavenger"],
        "label": "Apocalypse Survivor",
        "outfit": "tattered",
        "shirt_color": "#4d7c0f",
        "pants_color": "#292524",
        "accent_color": "#dc2626",
        "hair_style": "spiky",
        "accessory": "backpack_scarf",
        "locations": ["main_street", "cutaway_underground", "vault_corridor", "abandoned_station", "monitor_command"],
        "mood": "sunset",
    },
    {
        "triggers": ["ghost", "multo", "aswang", "manananggal", "kapre", "tikbalang", "white lady", "balete", "haunted", "cemetery", "horror", "paranormal", "folklore", "spirit", "curse", "sumpa", "diwata", "enganto", "engkanto"],
        "label": "Folklore / Paranormal Investigator",
        "outfit": "jacket",
        "shirt_color": "#312e81",
        "pants_color": "#0f172a",
        "accent_color": "#c084fc",
        "hair_style": "short",
        "accessory": "backpack_scarf",
        "biome": "forest_barrio",
        "house_style": "quiet_barrio",
        "palette": ["#334155", "#4c1d95", "#1e293b", "#0f766e", "#7f1d1d", "#3f3f46", "#1e3a8a", "#581c87"],
        "locations": ["forest_shrine", "dark_alley", "abandoned_station", "underground_vault"],
        "mood": "eerie",
    },
]

# Real-world Geography / Biome Grounding
BIOME_TRIGGERS: dict[str, list[str]] = {
    "metro_city": [
        "manila", "bgc", "makati", "quezon city", "taguig", "pasig", "ortigas", "edsa", "cebu city",
        "tokyo", "shibuya", "seoul", "gangnam", "new york", "manhattan", "singapore", "hong kong",
        "london", "paris", "dubai", "skyscraper", "tower", "condo", "subway", "mrt", "lrt", "mall",
        "sm mall", "cyberpunk", "futuristic", "tech", "startup", "corporate", "city", "urban", "downtown",
    ],
    "coastal_bay": [
        "boracay", "siargao", "palawan", "el nido", "coron", "bohol", "panglao", "batangas", "subic",
        "la union", "elyu", "baler", "zambales", "cebu", "davao gulf", "manila bay", "pier", "port",
        "harbor", "beach", "island", "ocean", "sea", "coast", "coastal", "bay", "lighthouse", "ship",
        "boat", "bangka", "surfing", "diving", "coral", "whale", "shark", "tsunami", "tropical", "resort",
    ],
    "mountain_valley": [
        "baguio", "sagada", "tagaytay", "taal", "mayon", "bicol", "benguet", "cordillera", "banaue",
        "mt apo", "pulag", "volcano", "mountain", "highland", "pine", "foggy", "ridge", "cliff",
        "valley", "alps", "himalayas", "everest", "snow", "winter", "cold", "hike", "hiking", "camp",
    ],
    "heritage_pueblo": [
        "vigan", "intramuros", "iloilo", "taal heritage", "pueblo", "plaza", "church", "simbahan",
        "fiesta", "barrio", "barangay", "probinsya", "provincial", "vintage", "spanish", "colonial",
        "calle crisologo", "ancestral", "cobblestone", "festival", "sinulog", "ati-atihan", "pahiyas",
    ],
    "forest_barrio": [
        "forest", "jungle", "woods", "gubat", "balete", "shrine", "cave", "kuweba", "river", "ilog",
        "waterfall", "talon", "sierra madre", "amazon", "mythical", "enchanted", "diwata", "engkanto",
        "aswang", "wilderness", "village", "hut", "kubo", "camping", "cabin",
    ],
}

COLOR_NAME_HEX: dict[str, str] = {
    "red": "#dc2626", "crimson": "#b91c1c", "scarlet": "#ef4444", "pula": "#dc2626",
    "blue": "#2563eb", "navy": "#1e3a8a", "cobalt": "#1d4ed8", "cyan": "#06b6d4", "asul": "#2563eb",
    "green": "#16a34a", "emerald": "#059669", "olive": "#4d7c0f", "luntian": "#16a34a",
    "yellow": "#eab308", "gold": "#f59e0b", "golden": "#f59e0b", "dilaw": "#eab308",
    "orange": "#ea580c", "kahel": "#ea580c",
    "purple": "#7c3aed", "violet": "#6d28d9", "lavender": "#a855f7", "lila": "#7c3aed",
    "pink": "#ec4899", "rose": "#f43f5e", "magenta": "#db2777",
    "white": "#f8fafc", "puti": "#f8fafc", "silver": "#94a3b8",
    "black": "#111827", "itim": "#111827", "dark": "#1e293b", "gray": "#475569", "grey": "#475569",
    "brown": "#78350f", "tan": "#b45309", "beige": "#d6b88d", "teal": "#0d9488", "maroon": "#7f1d1d",
}

FEMALE_CUES = {
    "she", "her", "hers", "woman", "girl", "lady", "sister", "mother", "mom", "nanay", "ate",
    "queen", "princess", "actress", "waitress", "hostess", "female", "dalaga", "babae", "tita",
    "lola", "girlfriend", "wife", "bride", "heroine", "miss", "ms", "mrs", "bini",
}
MALE_CUES = {
    "he", "him", "his", "man", "boy", "guy", "brother", "father", "dad", "tatay", "kuya",
    "king", "prince", "actor", "male", "lalaki", "tito", "lolo", "boyfriend", "husband", "mr",
}

VALID_SPECIES = {
    "human", "giant", "monster", "robot", "alien", "ghost", "shadow", "angel", "demon", "knight", "zombie",
}

SPECIES_CATALOG: list[dict[str, Any]] = [
    {
        "species": "giant",
        "triggers": ["giant", "giants", "titan", "titans", "higante", "higanteng", "dambuhala", "dambuhalang", "colossus", "colossal", "taller than buildings", "kapre", "kapreng", "behemoth"],
        "default_scale": 2.9,
        "shirt_color": "#57534e",
        "accent_color": "#f59e0b",
    },
    {
        "species": "robot",
        "triggers": ["robot", "robots", "cyborg", "android", "mecha", "mech", "automaton", "iron giant", "metal titan", "mechanical"],
        "default_scale": 1.18,
        "giant_scale": 2.85,
        "shirt_color": "#64748b",
        "accent_color": "#38bdf8",
    },
    {
        "species": "monster",
        "triggers": ["monster", "monsters", "halimaw", "beast", "kaiju", "aswang", "dragon", "mutant", "werewolf", "creature", "manananggal", "man-eating"],
        "default_scale": 1.65,
        "giant_scale": 2.75,
        "shirt_color": "#365314",
        "accent_color": "#facc15",
    },
    {
        "species": "alien",
        "triggers": ["alien", "aliens", "ufo", "extraterrestrial", "martian", "spaceship", "invader"],
        "default_scale": 1.08,
        "shirt_color": "#1e293b",
        "accent_color": "#22d3ee",
    },
    {
        "species": "ghost",
        "triggers": ["ghost", "ghosts", "multo", "multong", "white lady", "spirit", "phantom", "specter", "poltergeist"],
        "default_scale": 1.06,
        "shirt_color": "#e0f2fe",
        "accent_color": "#38bdf8",
    },
    {
        "species": "shadow",
        "triggers": ["shadow", "shadows", "anino", "aninong", "void creature", "dark entity", "shadow person"],
        "default_scale": 1.15,
        "shirt_color": "#09090b",
        "accent_color": "#9333ea",
    },
    {
        "species": "angel",
        "triggers": ["angel", "angels", "anghel", "diwata", "diwatang", "seraph", "guardian angel", "winged"],
        "default_scale": 1.12,
        "shirt_color": "#f8fafc",
        "accent_color": "#facc15",
    },
    {
        "species": "demon",
        "triggers": ["demon", "demons", "demonyo", "demonyong", "devil", "engkanto", "engkantong", "underworld", "hellhound", "fiend"],
        "default_scale": 1.42,
        "shirt_color": "#7f1d1d",
        "accent_color": "#ef4444",
    },
    {
        "species": "knight",
        "triggers": ["knight", "knights", "warrior", "mandirigma", "mandirigmang", "paladin", "armored", "samurai", "sword"],
        "default_scale": 1.14,
        "shirt_color": "#94a3b8",
        "accent_color": "#dc2626",
    },
    {
        "species": "zombie",
        "triggers": ["zombie", "zombies", "infected", "undead", "walker"],
        "default_scale": 1.02,
        "shirt_color": "#52525b",
        "accent_color": "#84cc16",
    },
]

VALID_OUTFITS = {"casual", "jacket", "uniform", "hoodie", "dress", "apron", "vest", "suit", "labcoat", "tattered"}
VALID_HAIRSTYLES = {
    "short", "spiky", "long", "cap", "bun", "ponytail", "curly",
    "straw_hat", "twin_buns", "bob", "side_part", "beret", "bandana", "none",
}
VALID_ACCESSORIES = {"none", "backpack", "scarf", "badge", "backpack_scarf"}
VALID_BIOMES = {"mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"}
VALID_HOUSE_STYLES = {"colorful_suburb", "tiered_wealth", "dense_street", "quiet_barrio"}
VALID_LOCATIONS = {
    "main_street", "town_plaza", "house_interior", "dark_alley", "rooftop", "control_room",
    "underground_vault", "park_bridge", "school_classroom", "night_market", "harbor_pier",
    "forest_shrine", "cutaway_underground", "underwater_dome", "luxury_mansion",
    "vault_corridor", "monitor_command", "abandoned_station",
}


# =============================================================================
# 2. PERSISTENT SQLITE SELF-LEARNING MEMORY (`data/story_brain.sqlite`)
# =============================================================================

def _connect_db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    return conn


def init_brain_db() -> None:
    """Create persistent self-learning tables on first startup."""
    with _DB_LOCK:
        conn = _connect_db()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS research_memory (
                    topic_key TEXT PRIMARY KEY,
                    query TEXT NOT NULL,
                    facts_json TEXT NOT NULL,
                    sources_json TEXT NOT NULL,
                    visual_json TEXT NOT NULL,
                    trend_angle TEXT DEFAULT '',
                    times_used INTEGER DEFAULT 1,
                    confidence REAL DEFAULT 0.75,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS learned_patterns (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    keyword TEXT NOT NULL,
                    attr_type TEXT NOT NULL,
                    attr_value TEXT NOT NULL,
                    weight REAL DEFAULT 1.0,
                    source TEXT DEFAULT 'research',
                    updated_at TEXT NOT NULL,
                    UNIQUE(keyword, attr_type, attr_value)
                );

                CREATE TABLE IF NOT EXISTS story_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    slug TEXT NOT NULL,
                    title TEXT NOT NULL,
                    topic_tokens TEXT NOT NULL,
                    biome TEXT DEFAULT '',
                    locations_json TEXT NOT NULL,
                    cast_json TEXT NOT NULL,
                    user_edited INTEGER DEFAULT 0,
                    rating INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS trend_snapshots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    geo TEXT NOT NULL,
                    title TEXT NOT NULL,
                    traffic TEXT DEFAULT '',
                    news_headline TEXT DEFAULT '',
                    news_url TEXT DEFAULT '',
                    suggested_rule_en TEXT DEFAULT '',
                    suggested_rule_tl TEXT DEFAULT '',
                    fetched_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS video_reviews (
                    filename TEXT PRIMARY KEY,
                    slug TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    grade TEXT NOT NULL,
                    report_json TEXT NOT NULL,
                    reviewed_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_lp_keyword ON learned_patterns(keyword);
                CREATE INDEX IF NOT EXISTS idx_trends_geo ON trend_snapshots(geo, fetched_at);
                """
            )
            conn.commit()
        finally:
            conn.close()


init_brain_db()


def _now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _extract_tokens(text: str) -> list[str]:
    """Extract clean meaningful topic keywords (unigrams + high-signal bigrams)."""
    clean = re.sub(r"[^a-zA-Z0-9\s\-]", " ", text.lower())
    words = [w.strip("-") for w in clean.split() if len(w.strip("-")) >= 3 and w.strip("-") not in STOPWORDS]
    seen: set[str] = set()
    out: list[str] = []
    for w in words:
        if w not in seen:
            seen.add(w)
            out.append(w)
    # Add adjacent bigrams for multi-word real places/roles (e.g. "fire fighter", "bgc manila", "street food")
    for i in range(len(words) - 1):
        bg = f"{words[i]} {words[i + 1]}"
        if bg not in seen:
            seen.add(bg)
            out.append(bg)
    return out[:28]


def _has_phrase(text_lower: str, phrases: list[str]) -> bool:
    for p in phrases:
        if " " in p:
            if p in text_lower:
                return True
        elif re.search(rf"\b{re.escape(p)}\b", text_lower):
            return True
    return False


# =============================================================================
# 3. LIVE ONLINE SEARCH & REAL-TIME TRENDS (Wikipedia + DDG + Google News/Trends)
# =============================================================================

def _http_get(url: str, timeout: float = 6.5) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept-Language": "en-US,en;q=0.9,tl;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def _clean_html_snippet(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", raw or "")
    txt = html.unescape(txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def _build_search_queries(raw_prompt: str) -> tuple[str, str]:
    """Build laser-focused factual topic/place query + visual appearance query (with PH acronym expansion!)."""
    prompt_l = raw_prompt.lower()
    expanded_terms: list[str] = []
    # 0. Expand popular PH/Global acronyms & alphanumeric league tags (e.g., "pbb" -> "Pinoy Big Brother", "NBL27" -> "National Basketball League")
    for acr, full_name in ACRONYM_EXPANSIONS.items():
        if re.search(rf"\b{re.escape(acr)}\d*\b", prompt_l):
            if full_name not in expanded_terms:
                expanded_terms.append(full_name)

    # 1. Detect real-world geographic / landmark terms first so Wikipedia nails the real setting!
    known_places: list[str] = []
    for trigs in BIOME_TRIGGERS.values():
        for t in trigs:
            if len(t) >= 4 and _has_phrase(prompt_l, [t]) and t not in known_places:
                known_places.append(t)

    # 2. Detect real-world professions / roles / cultural topics
    known_roles: list[str] = []
    for spec in ROLE_VISUAL_CATALOG:
        for t in spec["triggers"]:
            if _has_phrase(prompt_l, [t]) and t not in known_roles:
                known_roles.append(t)
                break

    # 3. Multi-word capitalized proper nouns (real public figures / brands / places like "Emma Watson", "NBL27 Squad Update")
    multi_proper = re.findall(r"\b[A-Z][a-zA-Z0-9]{1,}\s+[A-Z][a-zA-Z0-9]{2,}(?:\s+[A-Z][a-zA-Z0-9]{2,})?\b", raw_prompt)
    ignore_start = {"The", "This", "That", "When", "Every", "Meet", "Until", "Even", "While", "After", "Before", "Suddenly", "One", "Day", "Today", "Ngayong", "Isang", "Create", "Make", "Write"}
    entities = [p for p in multi_proper if p.split()[0] not in ignore_start][:2]

    tokens = [t for t in _extract_tokens(raw_prompt) if " " not in t]
    parts: list[str] = []
    for item in (expanded_terms[:2] + known_places[:2] + entities[:2] + known_roles[:1]):
        if item.lower() not in " ".join(parts).lower():
            parts.append(item)
    if len(parts) < 2:
        lead_match = re.match(r"^\s*([A-Z][a-z]{2,})\s+(?:is|was|works|drives|lives|tries|wants|paddles|walks)\b", raw_prompt)
        skip_first = lead_match.group(1).lower() if lead_match else ""
        for tok in tokens:
            if tok != skip_first and tok not in " ".join(parts).lower():
                parts.append(tok)
            if len(parts) >= 3:
                break

    main_q = " ".join(parts[:3]).strip() or " ".join(tokens[:4]) or raw_prompt[:60]
    visual_subject = (expanded_terms[0] if expanded_terms else "") or (known_roles[0] if known_roles else "") + " " + (known_places[0] if known_places else "")
    visual_q = f"{(visual_subject.strip() or main_q)} appearance uniform scenery"
    return main_q[:90], visual_q[:110]


def _search_wikipedia(query: str, lang_code: str = "en", limit: int = 3) -> list[dict[str, str]]:
    if not query.strip():
        return []
    try:
        q = urllib.parse.quote(query)
        url = (
            f"https://{lang_code}.wikipedia.org/w/api.php?"
            f"action=query&list=search&srsearch={q}&format=json&srlimit={limit}&utf8=1"
        )
        data = json.loads(_http_get(url, timeout=5.5))
        hits = data.get("query", {}).get("search", [])
        results: list[dict[str, str]] = []
        titles = [h.get("title", "") for h in hits[:2] if h.get("title")]
        extracts: dict[str, str] = {}
        if titles:
            t_param = urllib.parse.quote("|".join(titles))
            ext_url = (
                f"https://{lang_code}.wikipedia.org/w/api.php?"
                f"action=query&prop=extracts&exintro=1&explaintext=1&exsentences=3&titles={t_param}&format=json"
            )
            ext_data = json.loads(_http_get(ext_url, timeout=5.5))
            for page in ext_data.get("query", {}).get("pages", {}).values():
                if page.get("title") and page.get("extract"):
                    extracts[page["title"]] = page["extract"].strip()

        for h in hits[:limit]:
            title = h.get("title", "").strip()
            snippet = extracts.get(title) or _clean_html_snippet(h.get("snippet", ""))
            if title and snippet:
                results.append(
                    {
                        "source": f"Wikipedia ({lang_code.upper()})",
                        "title": title,
                        "snippet": snippet[:340],
                        "url": f"https://{lang_code}.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}",
                    }
                )
        return results
    except Exception:
        return []


def _search_duckduckgo_lite(query: str, limit: int = 4) -> list[dict[str, str]]:
    if not query.strip():
        return []
    try:
        url = "https://lite.duckduckgo.com/lite/?q=" + urllib.parse.quote(query)
        body = _http_get(url, timeout=6.0)
        links = re.findall(
            r"<a[^>]+class=['\"]result-link['\"][^>]+href=['\"]([^'\"]+)['\"][^>]*>(.*?)</a>",
            body,
            flags=re.IGNORECASE | re.DOTALL,
        )
        snippets = re.findall(
            r"<td[^>]+class=['\"]result-snippet['\"][^>]*>(.*?)</td>",
            body,
            flags=re.IGNORECASE | re.DOTALL,
        )
        results: list[dict[str, str]] = []
        for idx, (href, raw_title) in enumerate(links[:limit]):
            title = _clean_html_snippet(raw_title)
            snip = _clean_html_snippet(snippets[idx]) if idx < len(snippets) else ""
            # Unwrap DDG redirect URL if present
            if "uddg=" in href:
                m = re.search(r"uddg=([^&]+)", href)
                if m:
                    href = urllib.parse.unquote(m.group(1))
            if title and (snip or len(title) > 10):
                results.append(
                    {
                        "source": "Web Search",
                        "title": title[:120],
                        "snippet": (snip or title)[:300],
                        "url": href if href.startswith("http") else "",
                    }
                )
        return results
    except Exception:
        return []


def _search_google_news_rss(query: str, geo: str = "PH", limit: int = 4) -> list[dict[str, str]]:
    if not query.strip():
        return []
    try:
        q = urllib.parse.quote(query)
        url = f"https://news.google.com/rss/search?q={q}&hl=en-{geo}&gl={geo}&ceid={geo}:en"
        xml_txt = _http_get(url, timeout=5.5)
        root = ET.fromstring(xml_txt)
        results: list[dict[str, str]] = []
        for item in root.findall(".//item")[:limit]:
            title = _clean_html_snippet(item.findtext("title") or "")
            link = (item.findtext("link") or "").strip()
            pub = (item.findtext("pubDate") or "").strip()
            if title:
                results.append(
                    {
                        "source": "Live News",
                        "title": title[:140],
                        "snippet": f"{title} ({pub[:16]})" if pub else title,
                        "url": link,
                    }
                )
        return results
    except Exception:
        return []


def fetch_live_trends(geo: str = "PH", force_refresh: bool = False, limit: int = 10) -> list[dict[str, Any]]:
    """Fetch TODAY's live trending topics from Google Trends RSS (+ News fallback) and cache in SQLite."""
    geo_clean = "US" if str(geo).upper() == "US" else "PH"

    if not force_refresh:
        with _DB_LOCK:
            conn = _connect_db()
            try:
                rows = conn.execute(
                    "SELECT * FROM trend_snapshots WHERE geo = ? ORDER BY id DESC LIMIT ?",
                    (geo_clean, limit),
                ).fetchall()
                if rows:
                    last_ts = datetime.strptime(rows[0]["fetched_at"], "%Y-%m-%d %H:%M:%S")
                    if (datetime.now() - last_ts).total_seconds() < 900:  # 15-min live cache
                        return [dict(r) for r in reversed(rows)]
            except Exception:
                pass
            finally:
                conn.close()

    items: list[dict[str, Any]] = []
    try:
        url = f"https://trends.google.com/trending/rss?geo={geo_clean}"
        xml_txt = _http_get(url, timeout=6.5)
        root = ET.fromstring(xml_txt)
        ns = {"ht": "https://trends.google.com/trending/rss"}
        for item in root.findall(".//item")[:limit]:
            title = _clean_html_snippet(item.findtext("title") or "")
            traffic = _clean_html_snippet(item.findtext("ht:approx_traffic", namespaces=ns) or "Trending")
            news_el = item.find("ht:news_item", namespaces=ns)
            news_title = ""
            news_url = ""
            if news_el is not None:
                news_title = _clean_html_snippet(news_el.findtext("ht:news_item_title", namespaces=ns) or "")
                news_url = (news_el.findtext("ht:news_item_url", namespaces=ns) or "").strip()
            if not title:
                continue
            context_bit = f" — {news_title[:90]}" if news_title else ""
            rule_en = (
                f"Sa bayang ito, everyone can't stop talking about today's viral trend {title}{context_bit}. "
                f"One ordinary resident gets caught right in the middle of the craze and uncovers a hilarious, unexpected twist behind {title}!"
            )
            rule_tl = (
                f"Sa bayang ito, usap-usapan ng lahat ang trending na {title}{context_bit}. "
                f"Isang ordinaryong residente ang biglang nasangkot sa gitna ng kasikatan at nadiskubre ang nakakagulat na kwento sa likod ng {title}!"
            )
            items.append(
                {
                    "geo": geo_clean,
                    "title": title,
                    "traffic": traffic,
                    "news_headline": news_title or f"Trending now in {geo_clean}",
                    "news_url": news_url,
                    "suggested_rule_en": rule_en,
                    "suggested_rule_tl": rule_tl,
                    "fetched_at": _now_iso(),
                }
            )
    except Exception:
        pass

    # Fallback to Google News PH headlines if Trends RSS ever rate-limits
    if not items:
        try:
            url = f"https://news.google.com/rss?hl=en-{geo_clean}&gl={geo_clean}&ceid={geo_clean}:en"
            xml_txt = _http_get(url, timeout=6.5)
            root = ET.fromstring(xml_txt)
            for item in root.findall(".//item")[:limit]:
                raw_t = _clean_html_snippet(item.findtext("title") or "")
                title = raw_t.split(" - ")[0].strip()[:65]
                link = (item.findtext("link") or "").strip()
                if not title:
                    continue
                items.append(
                    {
                        "geo": geo_clean,
                        "title": title,
                        "traffic": "Live News",
                        "news_headline": raw_t[:120],
                        "news_url": link,
                        "suggested_rule_en": f"Sa bayang ito, everyone wakes up talking about {title}—until one eyewitness reveals the real story behind what happened!",
                        "suggested_rule_tl": f"Sa bayang ito, gumising ang lahat dahil sa viral na balitang {title}—hanggang sa may isang saksi na nagbunyag ng totoong nangyari!",
                        "fetched_at": _now_iso(),
                    }
                )
        except Exception:
            pass

    if items:
        with _DB_LOCK:
            conn = _connect_db()
            try:
                conn.execute("DELETE FROM trend_snapshots WHERE geo = ?", (geo_clean,))
                for it in items:
                    conn.execute(
                        """
                        INSERT INTO trend_snapshots
                        (geo, title, traffic, news_headline, news_url, suggested_rule_en, suggested_rule_tl, fetched_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            it["geo"], it["title"], it["traffic"], it["news_headline"],
                            it["news_url"], it["suggested_rule_en"], it["suggested_rule_tl"], it["fetched_at"],
                        ),
                    )
                conn.commit()
            finally:
                conn.close()

    return items


# =============================================================================
# 4. LEARNED PATTERN RETRIEVAL & REINFORCEMENT (THE SELF-LEARNING CORE!)
# =============================================================================

def _reinforce_pattern(
    conn: sqlite3.Connection,
    keyword: str,
    attr_type: str,
    attr_value: str,
    delta: float = 1.0,
    source: str = "research",
) -> None:
    kw = keyword.strip().lower()[:48]
    val = str(attr_value).strip()[:120]
    if not kw or not val:
        return
    conn.execute(
        """
        INSERT INTO learned_patterns (keyword, attr_type, attr_value, weight, source, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(keyword, attr_type, attr_value)
        DO UPDATE SET
            weight = MIN(50.0, learned_patterns.weight + excluded.weight),
            source = CASE WHEN excluded.source IN ('user_edit', 'user_teach') THEN excluded.source ELSE learned_patterns.source END,
            updated_at = excluded.updated_at
        """,
        (kw, attr_type, val, delta, source, _now_iso()),
    )


def recall_learned_patterns(tokens: list[str]) -> dict[str, Any]:
    """Query SQLite learned_patterns for all visual & background rules previously learned for these keywords."""
    if not tokens:
        return {"hits": [], "best": {}}
    with _DB_LOCK:
        conn = _connect_db()
        try:
            placeholders = ",".join("?" for _ in tokens)
            rows = conn.execute(
                f"""
                SELECT keyword, attr_type, attr_value, weight, source
                FROM learned_patterns
                WHERE keyword IN ({placeholders})
                  AND source IN ('user_teach', 'user_edit', 'video_review')
                ORDER BY
                    CASE WHEN source IN ('user_teach', 'user_edit') THEN 0 ELSE 1 END,
                    weight DESC
                """,
                tokens,
            ).fetchall()
        finally:
            conn.close()

    scores: dict[str, dict[str, float]] = {}
    hits: list[dict[str, Any]] = []
    for r in rows:
        at = r["attr_type"]
        av = r["attr_value"]
        boost = 2.6 if r["source"] in ("user_teach", "user_edit") else 1.0
        w = float(r["weight"]) * boost
        scores.setdefault(at, {})[av] = scores.get(at, {}).get(av, 0.0) + w
        hits.append(
            {
                "keyword": r["keyword"],
                "attr_type": at,
                "attr_value": av,
                "weight": round(float(r["weight"]), 2),
                "source": r["source"],
            }
        )

    best: dict[str, Any] = {}
    for at, vals in scores.items():
        ranked = sorted(vals.items(), key=lambda kv: kv[1], reverse=True)
        if at == "location":
            best["preferred_locations"] = [k for k, _ in ranked[:5] if k in VALID_LOCATIONS]
        elif at == "palette":
            try:
                best["palette"] = json.loads(ranked[0][0])
            except Exception:
                pass
        else:
            best[at] = ranked[0][0]
    return {"hits": hits[:18], "best": best}


def _recall_cached_research(topic_key: str) -> Optional[dict[str, Any]]:
    with _DB_LOCK:
        conn = _connect_db()
        try:
            row = conn.execute(
                "SELECT * FROM research_memory WHERE topic_key = ?", (topic_key,)
            ).fetchone()
            if not row:
                return None
            # Cache fresh for 24h while keeping permanent learned_patterns forever
            updated = datetime.strptime(row["updated_at"], "%Y-%m-%d %H:%M:%S")
            if (datetime.now() - updated).total_seconds() > 86400:
                return None
            conn.execute(
                "UPDATE research_memory SET times_used = times_used + 1 WHERE topic_key = ?",
                (topic_key,),
            )
            conn.commit()
            return {
                "topic_key": row["topic_key"],
                "query": row["query"],
                "facts": json.loads(row["facts_json"]),
                "sources": json.loads(row["sources_json"]),
                "visual": json.loads(row["visual_json"]),
                "trend_angle": row["trend_angle"],
                "times_used": row["times_used"] + 1,
                "from_memory": True,
            }
        except Exception:
            return None
        finally:
            conn.close()


# =============================================================================
# 5. VISUAL EXTRACTION ENGINE (Web Research + Learned Memory -> Accurate 3D Config!)
# =============================================================================

def _extract_visual_grounding(
    raw_prompt: str,
    research_text: str,
    tokens: list[str],
    learned: dict[str, Any],
    trends: list[dict[str, Any]],
) -> dict[str, Any]:
    """Synthesize accurate character appearance + 3D world/background from online research & learned memory."""
    prompt_l = raw_prompt.lower()
    combined_l = f"{prompt_l}\n{research_text.lower()}"
    best_learned = learned.get("best", {})

    # 1. Match Role / Profession / Cultural Appearance
    role_match: Optional[dict[str, Any]] = None
    best_role_score = 0
    for spec in ROLE_VISUAL_CATALOG:
        score = 0
        for trig in spec["triggers"]:
            if _has_phrase(prompt_l, [trig]):
                score += 4  # Direct user prompt mention has highest weight
            elif _has_phrase(combined_l, [trig]):
                score += 1  # Confirmed by online research context
        if score > best_role_score:
            best_role_score = score
            role_match = spec

    lead_look: dict[str, Any] = {}
    world_look: dict[str, Any] = {}
    reasons: list[str] = []

    if role_match and best_role_score >= 2:
        for k in ("outfit", "shirt_color", "pants_color", "accent_color", "hair_style", "accessory", "glasses"):
            if k in role_match:
                lead_look[k] = role_match[k]
        for k in ("biome", "house_style", "palette", "mood", "prop_hint"):
            if k in role_match:
                world_look[k] = role_match[k]
        if "locations" in role_match:
            world_look["preferred_locations"] = list(role_match["locations"])
        reasons.append(f"Matched real-world archetype: {role_match['label']}")

    # 2. Extract Explicit Colors mentioned in user prompt or online visual research!
    explicit_colors: list[str] = []
    for cname, chex in COLOR_NAME_HEX.items():
        if re.search(rf"\b{re.escape(cname)}\b", prompt_l):
            explicit_colors.append(chex)
    if not explicit_colors:
        # Check researched outfit/uniform color phrases like "red uniform", "white robe", "blue jersey"
        color_pattern = r"\b(" + "|".join(COLOR_NAME_HEX.keys()) + r")\s+(?:uniform|shirt|jacket|hoodie|suit|dress|jersey|helmet|coat|apron|robe|cape|armor|hat|cap)\b"
        for m in re.finditer(color_pattern, combined_l):
            chex = COLOR_NAME_HEX.get(m.group(1))
            if chex and chex not in explicit_colors:
                explicit_colors.append(chex)
    if explicit_colors:
        lead_look["shirt_color"] = explicit_colors[0]
        if len(explicit_colors) > 1:
            lead_look["accent_color"] = explicit_colors[1]
        reasons.append(f"Grounded outfit color ({explicit_colors[0]}) from topic details")

    # 3. Gender, Glasses, Facial Hair & Headwear cues from prompt + online bio!
    f_score = sum(1 for w in FEMALE_CUES if re.search(rf"\b{re.escape(w)}\b", prompt_l))
    m_score = sum(1 for w in MALE_CUES if re.search(rf"\b{re.escape(w)}\b", prompt_l))
    if f_score > m_score:
        lead_look["gender"] = "female"
        if "hair_style" not in lead_look:
            lead_look["hair_style"] = "ponytail"
    elif m_score > f_score:
        lead_look["gender"] = "male"

    if _has_phrase(combined_l, ["glasses", "spectacles", "eyeglasses", "salamin sa mata", "nerd", "professor"]):
        lead_look["glasses"] = True
    if _has_phrase(combined_l, ["beard", "bearded", "balbas"]):
        lead_look["facial_hair"] = "beard"
    elif _has_phrase(combined_l, ["mustache", "moustache", "bigote"]):
        lead_look["facial_hair"] = "mustache"
    if _has_phrase(combined_l, ["helmet", "cap", "baseball cap", "sumbrero"]):
        lead_look["hair_style"] = "cap"
    elif _has_phrase(combined_l, ["straw hat", "salakot", "sun hat"]):
        lead_look["hair_style"] = "straw_hat"
    elif _has_phrase(combined_l, ["beret", "french", "painter", "paris"]):
        lead_look["hair_style"] = "beret"
    elif _has_phrase(combined_l, ["bandana", "headband", "rapper", "athlete", "pirate"]):
        lead_look["hair_style"] = "bandana"

    # 4. Real-World Geography -> Accurate 3D Biome & Architecture Style
    biome_scores: dict[str, int] = {}
    for bname, trigs in BIOME_TRIGGERS.items():
        s = 0
        for t in trigs:
            if _has_phrase(prompt_l, [t]):
                s += 4
            elif _has_phrase(combined_l, [t]):
                s += 1
        if s > 0:
            biome_scores[bname] = s
    if biome_scores:
        top_biome = max(biome_scores.items(), key=lambda kv: kv[1])[0]
        world_look["biome"] = top_biome
        reasons.append(f"Matched real-world setting biome: {top_biome}")
        if top_biome == "metro_city" and "house_style" not in world_look:
            world_look["house_style"] = "tiered_wealth"
        elif top_biome == "coastal_bay":
            world_look.setdefault("house_style", "quiet_barrio")
            world_look.setdefault("preferred_locations", ["harbor_pier", "underwater_dome", "town_plaza", "main_street"])
        elif top_biome == "mountain_valley":
            world_look.setdefault("house_style", "quiet_barrio")
            world_look.setdefault("preferred_locations", ["forest_shrine", "park_bridge", "town_plaza", "house_interior"])
        elif top_biome == "heritage_pueblo":
            world_look.setdefault("house_style", "colorful_suburb")
            world_look.setdefault("preferred_locations", ["town_plaza", "main_street", "night_market", "house_interior"])
        elif top_biome == "forest_barrio":
            world_look.setdefault("house_style", "quiet_barrio")
            world_look.setdefault("preferred_locations", ["forest_shrine", "park_bridge", "abandoned_station", "house_interior"])

    # 4b. Multi-Species Detection (Giants, Monsters, Robots, Aliens, Ghosts, Shadows, Angels, Demons, Knights, Zombies!)
    detected_species: list[dict[str, Any]] = []
    has_giant_mod = _has_phrase(prompt_l, ["giant", "giants", "higante", "higanteng", "titan", "colossal", "huge", "dambuhala", "dambuhalang", "taller than buildings"])
    for sp_spec in SPECIES_CATALOG:
        if _has_phrase(prompt_l, sp_spec["triggers"]):
            sc = sp_spec.get("giant_scale", sp_spec["default_scale"]) if (has_giant_mod and "giant_scale" in sp_spec) else sp_spec["default_scale"]
            detected_species.append(
                {
                    "species": sp_spec["species"],
                    "scale": sc,
                    "shirt_color": sp_spec["shirt_color"],
                    "accent_color": sp_spec["accent_color"],
                }
            )
    # If user explicitly says "giant robot" or "giant monster", prioritize the scaled robot/monster over generic stone giant!
    if len(detected_species) >= 2 and detected_species[0]["species"] == "giant":
        if any(x["species"] in ("robot", "monster") for x in detected_species[1:]) and not _has_phrase(prompt_l, ["giants", "titan", "higante"]):
            detected_species = [x for x in detected_species if x["species"] != "giant"]

    cast_species: dict[str, dict[str, Any]] = {}
    if detected_species:
        # Classic viral "In this town, everyone is a [X] except me" -> keep lead HUMAN outsider, make town cast the species!
        is_outsider_rule = bool(
            re.search(r"\b(except me|maliban sa akin|hunt|attacks?|chases?|eat|fear|hide|nakatira|kasama ang mga tao)\b", prompt_l)
        )
        lead_is_creature = bool(
            re.search(r"\b(i am a|ako ay isang|is a|ay isang)\s+(?:giant|monster|robot|alien|ghost|angel|demon|knight|cyborg|higante|halimaw)\b", prompt_l)
        ) and not is_outsider_rule

        if lead_is_creature:
            first_sp = detected_species[0]
            lead_look["species"] = first_sp["species"]
            lead_look["scale"] = first_sp["scale"]
            if "shirt_color" not in lead_look:
                lead_look["shirt_color"] = first_sp["shirt_color"]
            lead_look["accent_color"] = first_sp["accent_color"]
            remaining = detected_species[1:]
            for slot, sp_info in zip(["elder", "friend", "kid"], remaining or [first_sp]):
                cast_species[slot] = sp_info
        else:
            # Keep protagonist human (or learned species) and assign detected creatures across elder (main towering entity), friend, kid!
            slots = ["elder", "friend", "kid"]
            for idx_s, sp_info in enumerate(detected_species[:3]):
                cast_species[slots[idx_s]] = sp_info
            # If only 1 creature type was mentioned (e.g. "everyone is a robot" or "giant monsters"), give BOTH elder (boss/giant) & friend that species!
            if len(detected_species) == 1:
                sp0 = dict(detected_species[0])
                cast_species["elder"] = sp0
                sp_small = dict(sp0)
                if sp_small["scale"] > 2.0:
                    sp_small["scale"] = 1.65
                cast_species["friend"] = sp_small
        sp_names = ", ".join(x["species"] for x in detected_species[:4])
        reasons.append(f"Auto-cast 3D creature species for story: {sp_names}")

    # 5. APPLY LEARNED SQLITE MEMORY OVERRIDES (Self-Learning Brain gets Priority!)
    learned_applied: list[str] = []
    if best_learned.get("species") in VALID_SPECIES:
        lead_look["species"] = best_learned["species"]
        learned_applied.append(f"species={best_learned['species']}")
    if best_learned.get("outfit") in VALID_OUTFITS:
        lead_look["outfit"] = best_learned["outfit"]
        learned_applied.append(f"outfit={best_learned['outfit']}")
    if best_learned.get("shirt_color", "").startswith("#"):
        lead_look["shirt_color"] = best_learned["shirt_color"]
        learned_applied.append(f"shirt={best_learned['shirt_color']}")
    if best_learned.get("pants_color", "").startswith("#"):
        lead_look["pants_color"] = best_learned["pants_color"]
    if best_learned.get("accent_color", "").startswith("#"):
        lead_look["accent_color"] = best_learned["accent_color"]
    if best_learned.get("hair_style") in VALID_HAIRSTYLES:
        lead_look["hair_style"] = best_learned["hair_style"]
        learned_applied.append(f"hair={best_learned['hair_style']}")
    if best_learned.get("accessory") in VALID_ACCESSORIES:
        lead_look["accessory"] = best_learned["accessory"]
    if best_learned.get("biome") in VALID_BIOMES:
        world_look["biome"] = best_learned["biome"]
        learned_applied.append(f"biome={best_learned['biome']}")
    if best_learned.get("house_style") in VALID_HOUSE_STYLES:
        world_look["house_style"] = best_learned["house_style"]
    if best_learned.get("mood"):
        world_look["mood"] = best_learned["mood"]
    if best_learned.get("preferred_locations"):
        world_look["preferred_locations"] = best_learned["preferred_locations"]
        learned_applied.append(f"locations={','.join(best_learned['preferred_locations'][:3])}")
    if isinstance(best_learned.get("palette"), list) and len(best_learned["palette"]) >= 4:
        world_look["palette"] = best_learned["palette"]

    if learned_applied:
        reasons.insert(0, f"Applied Brain memory ({', '.join(learned_applied[:4])})")

    # 6. Check Live Trend Alignment
    trend_angle = ""
    matched_trend_title = ""
    for tr in trends:
        tr_title = str(tr.get("title", "")).strip()
        tr_words = [w for w in _extract_tokens(tr_title) if " " not in w]
        if tr_words and any(w in prompt_l or w in research_text.lower() for w in tr_words):
            matched_trend_title = tr_title
            trend_angle = f"Connects with today's live trend: {tr_title} ({tr.get('traffic', 'Trending')})"
            break
    if not trend_angle and trends:
        top_names = ", ".join(t["title"] for t in trends[:3])
        trend_angle = f"Today's PH live trends tracked: {top_names}"

    # Build crisp real-world signage text for 3D billboards, office boards & command screens
    clean_words = [w.upper() for w in re.findall(r"[A-Za-z0-9]+", raw_prompt) if w.lower() not in STOPWORDS][:3]
    hashtag = "#" + "".join(clean_words)[:13] if clean_words else "#VIRALSTORY"
    if matched_trend_title:
        hashtag = "#" + re.sub(r"[^A-Za-z0-9]", "", matched_trend_title).upper()[:13]

    world_look["billboard_label"] = hashtag
    world_look["matched_trend"] = matched_trend_title

    return {
        "lead_appearance": lead_look,
        "cast_species": cast_species,
        "detected_species": [x["species"] for x in detected_species],
        "world": world_look,
        "reasons": reasons or ["Balanced modern Roblox-Blender visual profile"],
        "trend_angle": trend_angle,
        "learned_hits_count": len(learned.get("hits", [])),
    }


def build_local_visual_dossier(raw_prompt: str) -> dict[str, Any]:
    """Offline fallback dossier: extracts 11-species casting, role outfits, colors & biome without network calls."""
    init_brain_db()
    tokens = _extract_tokens(raw_prompt)
    learned = recall_learned_patterns(tokens)
    visual = _extract_visual_grounding(raw_prompt, "", tokens, learned, [])
    return {
        "topic_key": "_".join(tokens[:6])[:80] or "local_story",
        "query": raw_prompt[:80],
        "tokens": tokens[:12],
        "facts": [],
        "sources": [],
        "visual": visual,
        "trend_angle": "",
        "learned_hits": learned.get("hits", [])[:8],
        "from_memory": True,
    }


def research_topic_online(
    raw_prompt: str,
    language: str = "tl",
    force_refresh: bool = False,
) -> dict[str, Any]:
    """Perform fast parallel online research + recall Brain memory + learn newly discovered visual traits."""
    init_brain_db()
    tokens = _extract_tokens(raw_prompt)
    topic_key = "_".join(tokens[:6])[:80] or "general_story"

    # Recall everything the self-learning Brain ALREADY knows about these keywords
    learned = recall_learned_patterns(tokens)

    # Check 24h research cache unless force_refresh is requested
    if not force_refresh:
        cached = _recall_cached_research(topic_key)
        if cached is not None:
            # Re-merge latest learned user edits/teachings on top of cached online facts!
            trends = fetch_live_trends(geo="PH", force_refresh=False, limit=6)
            combined_snips = " ".join(cached.get("facts", []))
            refreshed_visual = _extract_visual_grounding(raw_prompt, combined_snips, tokens, learned, trends)
            cached["visual"] = refreshed_visual
            cached["learned_hits"] = learned.get("hits", [])[:8]
            return cached

    main_q, visual_q = _build_search_queries(raw_prompt)
    wiki_lang = "tl" if language == "tl" else "en"

    # Run all online sources in parallel so total search latency stays ~1.5 - 2.5 seconds!
    results: list[dict[str, str]] = []
    trends: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=5) as ex:
        f_wiki_en = ex.submit(_search_wikipedia, main_q, "en", 3)
        f_wiki_local = ex.submit(_search_wikipedia, main_q, wiki_lang, 2) if wiki_lang != "en" else None
        f_ddg = ex.submit(_search_duckduckgo_lite, visual_q, 4)
        f_news = ex.submit(_search_google_news_rss, main_q, "PH", 3)
        f_trends = ex.submit(fetch_live_trends, "PH", False, 8)

        results.extend(f_wiki_en.result())
        if f_wiki_local is not None:
            results.extend(f_wiki_local.result())
        results.extend(f_ddg.result())
        results.extend(f_news.result())
        trends = f_trends.result()

    # Fallback: if multi-word query yielded 0 results, retry Wikipedia + News on the core 2 keywords!
    if not results and len(main_q.split()) > 2:
        short_q = " ".join(main_q.split()[:2])
        with ThreadPoolExecutor(max_workers=2) as ex2:
            r1 = ex2.submit(_search_wikipedia, short_q, "en", 3)
            r2 = ex2.submit(_search_google_news_rss, short_q, "PH", 3)
            results.extend(r1.result())
            results.extend(r2.result())

    # Deduplicate snippets cleanly
    seen_titles: set[str] = set()
    facts: list[str] = []
    sources: list[dict[str, str]] = []
    for item in results:
        tkey = item["title"].lower()[:50]
        if tkey in seen_titles:
            continue
        seen_titles.add(tkey)
        snip = item["snippet"].strip()
        if snip and len(snip) > 18:
            facts.append(f"{item['title']}: {snip}" if item["title"].lower() not in snip.lower()[:40] else snip)
        sources.append(
            {
                "source": item["source"],
                "title": item["title"],
                "url": item.get("url", ""),
            }
        )

    facts = facts[:6]
    sources = sources[:6]
    research_blob = "\n".join(facts)

    visual = _extract_visual_grounding(raw_prompt, research_blob, tokens, learned, trends)

    dossier: dict[str, Any] = {
        "topic_key": topic_key,
        "query": main_q,
        "tokens": tokens[:12],
        "facts": facts,
        "sources": sources,
        "visual": visual,
        "trend_angle": visual.get("trend_angle", ""),
        "learned_hits": learned.get("hits", [])[:8],
        "from_memory": False,
        "researched_at": _now_iso(),
    }

    # Persist to SQLite Brain & auto-learn visual associations!
    _save_research_and_learn(dossier)
    return dossier


def _save_research_and_learn(dossier: dict[str, Any]) -> None:
    """Store online findings in SQLite AND reinforce learned keyword -> visual rules."""
    visual = dossier.get("visual", {})
    lead = visual.get("lead_appearance", {})
    world = visual.get("world", {})
    tokens = [t for t in dossier.get("tokens", []) if len(t) >= 4][:6]

    with _DB_LOCK:
        conn = _connect_db()
        try:
            conn.execute(
                """
                INSERT INTO research_memory
                (topic_key, query, facts_json, sources_json, visual_json, trend_angle, times_used, confidence, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, 0.8, ?)
                ON CONFLICT(topic_key) DO UPDATE SET
                    facts_json = excluded.facts_json,
                    sources_json = excluded.sources_json,
                    visual_json = excluded.visual_json,
                    trend_angle = excluded.trend_angle,
                    times_used = research_memory.times_used + 1,
                    updated_at = excluded.updated_at
                """,
                (
                    dossier["topic_key"],
                    dossier["query"],
                    json.dumps(dossier.get("facts", []), ensure_ascii=False),
                    json.dumps(dossier.get("sources", []), ensure_ascii=False),
                    json.dumps(visual, ensure_ascii=False),
                    dossier.get("trend_angle", ""),
                    _now_iso(),
                ),
            )
            # Save live online research facts & trend memory cleanly (without locking random outfits onto future unrelated prompts)
            conn.commit()
        finally:
            conn.close()


# =============================================================================
# 6. CONTINUOUS LEARNING FROM GENERATED STORIES, USER EDITS & DIRECT TEACHING!
# =============================================================================

def learn_from_story(story_dict: dict[str, Any], user_edited: bool = False) -> dict[str, Any]:
    """Record every generated story and reinforce its visual/location patterns in SQLite Brain."""
    init_brain_db()
    rule = str(story_dict.get("rule") or story_dict.get("title") or "")
    tokens = [t for t in _extract_tokens(rule) if len(t) >= 4][:8]
    cast = story_dict.get("cast") or []
    scenes = story_dict.get("scenes") or []
    town = story_dict.get("town") or {}
    biome = str(town.get("biome") or "")
    house_style = str(town.get("house_style") or "")
    locs = list(dict.fromkeys(str(sc.get("location", "")) for sc in scenes if sc.get("location")))

    lead = next((c for c in cast if c.get("id") == "lead"), cast[0] if cast else {})
    delta = 2.5 if user_edited else 0.75
    src = "user_edit" if user_edited else "story_gen"
    learned_count = 0

    with _DB_LOCK:
        conn = _connect_db()
        try:
            conn.execute(
                """
                INSERT INTO story_history
                (slug, title, topic_tokens, biome, locations_json, cast_json, user_edited, rating, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (
                    str(story_dict.get("slug", "story")),
                    str(story_dict.get("title", "Untitled"))[:140],
                    json.dumps(tokens, ensure_ascii=False),
                    biome,
                    json.dumps(locs, ensure_ascii=False),
                    json.dumps(cast, ensure_ascii=False),
                    1 if user_edited else 0,
                    _now_iso(),
                ),
            )
            # Only reinforce permanent keyword -> outfit/biome overrides from intentional USER edits
            # so auto-generated stories NEVER clone the previous story's clothes/background!
            if user_edited:
                for kw in tokens:
                    if lead:
                        for k in ("species", "outfit", "shirt_color", "pants_color", "accent_color", "hair_style", "accessory"):
                            if lead.get(k):
                                _reinforce_pattern(conn, kw, k, str(lead[k]), delta=delta, source=src)
                                learned_count += 1
                    if biome and biome in VALID_BIOMES:
                        _reinforce_pattern(conn, kw, "biome", biome, delta=delta, source=src)
                        learned_count += 1
                    if house_style and house_style in VALID_HOUSE_STYLES:
                        _reinforce_pattern(conn, kw, "house_style", house_style, delta=delta, source=src)
                    for loc in locs[:4]:
                        if loc in VALID_LOCATIONS:
                            _reinforce_pattern(conn, kw, "location", loc, delta=delta * 0.7, source=src)
                            learned_count += 1
            conn.commit()
        finally:
            conn.close()

    return {"learned_updates": learned_count, "tokens": tokens, "source": src}


def learn_from_user_edits(
    original_story: Optional[dict[str, Any]],
    edited_story: dict[str, Any],
) -> dict[str, Any]:
    """Compare user's edited storyboard against the initial AI version and strongly learn every correction!"""
    init_brain_db()
    if not original_story:
        return learn_from_story(edited_story, user_edited=True)

    rule = str(edited_story.get("rule") or edited_story.get("title") or "")
    tokens = [t for t in _extract_tokens(rule) if len(t) >= 4][:8]
    diffs: list[str] = []

    orig_cast = {c.get("id"): c for c in (original_story.get("cast") or [])}
    edit_cast = {c.get("id"): c for c in (edited_story.get("cast") or [])}

    with _DB_LOCK:
        conn = _connect_db()
        try:
            # 1. Detect Lead & Cast Appearance edits (species, scale, outfit, colors, hair, accessory)
            for cid in ("lead", "elder", "friend", "kid"):
                oc = orig_cast.get(cid, {})
                ec = edit_cast.get(cid, {})
                if not ec:
                    continue
                for k in ("species", "outfit", "shirt_color", "pants_color", "accent_color", "hair_style", "accessory"):
                    if ec.get(k) and ec.get(k) != oc.get(k):
                        diffs.append(f"{cid}.{k} -> {ec[k]}")
                        if cid == "lead" or k == "species":
                            for kw in tokens:
                                _reinforce_pattern(conn, kw, k, str(ec[k]), delta=4.5, source="user_edit")

            # 2. Detect World / Biome edits
            o_town = original_story.get("town") or {}
            e_town = edited_story.get("town") or {}
            for k in ("biome", "house_style"):
                if e_town.get(k) and e_town.get(k) != o_town.get(k):
                    diffs.append(f"town.{k} -> {e_town[k]}")
                    for kw in tokens:
                        _reinforce_pattern(conn, kw, k, str(e_town[k]), delta=4.0, source="user_edit")

            # 3. Detect Scene Location & Mood edits
            o_scenes = original_story.get("scenes") or []
            e_scenes = edited_story.get("scenes") or []
            for idx, esc in enumerate(e_scenes):
                osc = o_scenes[idx] if idx < len(o_scenes) else {}
                sc_tokens = [t for t in _extract_tokens(str(esc.get("narration", ""))) if len(t) >= 4][:4]
                all_kw = list(dict.fromkeys(tokens[:4] + sc_tokens))
                if esc.get("location") and esc.get("location") != osc.get("location"):
                    diffs.append(f"scene#{idx+1}.location -> {esc['location']}")
                    for kw in all_kw:
                        _reinforce_pattern(conn, kw, "location", str(esc["location"]), delta=3.5, source="user_edit")
                if esc.get("mood") and esc.get("mood") != osc.get("mood"):
                    diffs.append(f"scene#{idx+1}.mood -> {esc['mood']}")
                    for kw in all_kw:
                        _reinforce_pattern(conn, kw, "mood", str(esc["mood"]), delta=3.0, source="user_edit")

            conn.commit()
        finally:
            conn.close()

    # Also log into story_history
    base_res = learn_from_story(edited_story, user_edited=True)
    return {
        "diffs_learned": diffs,
        "learned_updates": base_res["learned_updates"] + len(diffs) * max(1, len(tokens)),
        "tokens": tokens,
    }


def teach_brain(
    keyword: str,
    species: Optional[str] = None,
    outfit: Optional[str] = None,
    shirt_color: Optional[str] = None,
    hair_style: Optional[str] = None,
    accessory: Optional[str] = None,
    biome: Optional[str] = None,
    location: Optional[str] = None,
    mood: Optional[str] = None,
    note: Optional[str] = None,
) -> dict[str, Any]:
    """Explicitly teach the AI Brain permanent species, visual & background preferences for any topic or keyword!"""
    init_brain_db()
    kws = _extract_tokens(keyword) or [keyword.strip().lower()]
    if keyword.strip().lower() not in kws:
        kws.insert(0, keyword.strip().lower())
    kws = kws[:4]

    # Also auto-parse natural-language teaching notes if provided (e.g. "giant robot, red jacket, coastal_bay")
    if note:
        nl = note.lower()
        if not species:
            for sp in VALID_SPECIES:
                if sp != "human" and _has_phrase(nl, [sp]):
                    species = sp
                    break
        if not outfit:
            for o in VALID_OUTFITS:
                if _has_phrase(nl, [o]):
                    outfit = o
                    break
        if not hair_style:
            for h in VALID_HAIRSTYLES:
                if _has_phrase(nl, [h.replace("_", " "), h]):
                    hair_style = h
                    break
        if not biome:
            for b in VALID_BIOMES:
                if _has_phrase(nl, [b.replace("_", " "), b]):
                    biome = b
                    break
        if not location:
            for loc in VALID_LOCATIONS:
                if _has_phrase(nl, [loc.replace("_", " "), loc]):
                    location = loc
                    break
        if not shirt_color:
            for cname, chex in COLOR_NAME_HEX.items():
                if re.search(rf"\b{re.escape(cname)}\b", nl):
                    shirt_color = chex
                    break

    saved: list[str] = []
    with _DB_LOCK:
        conn = _connect_db()
        try:
            for kw in kws:
                if species and species in VALID_SPECIES:
                    _reinforce_pattern(conn, kw, "species", species, delta=6.5, source="user_teach")
                    saved.append(f"{kw}: species={species}")
                if outfit and outfit in VALID_OUTFITS:
                    _reinforce_pattern(conn, kw, "outfit", outfit, delta=6.0, source="user_teach")
                    saved.append(f"{kw}: outfit={outfit}")
                if shirt_color and shirt_color.startswith("#"):
                    _reinforce_pattern(conn, kw, "shirt_color", shirt_color, delta=6.0, source="user_teach")
                    saved.append(f"{kw}: shirt_color={shirt_color}")
                if hair_style and hair_style in VALID_HAIRSTYLES:
                    _reinforce_pattern(conn, kw, "hair_style", hair_style, delta=6.0, source="user_teach")
                    saved.append(f"{kw}: hair_style={hair_style}")
                if accessory and accessory in VALID_ACCESSORIES:
                    _reinforce_pattern(conn, kw, "accessory", accessory, delta=6.0, source="user_teach")
                    saved.append(f"{kw}: accessory={accessory}")
                if biome and biome in VALID_BIOMES:
                    _reinforce_pattern(conn, kw, "biome", biome, delta=6.0, source="user_teach")
                    saved.append(f"{kw}: biome={biome}")
                if location and location in VALID_LOCATIONS:
                    _reinforce_pattern(conn, kw, "location", location, delta=6.0, source="user_teach")
                    saved.append(f"{kw}: location={location}")
                if mood:
                    _reinforce_pattern(conn, kw, "mood", mood, delta=5.0, source="user_teach")
                    saved.append(f"{kw}: mood={mood}")
            conn.commit()
        finally:
            conn.close()

    return {"keywords": kws, "rules_saved": saved}


def learn_from_video_review(
    review_report: dict[str, Any],
    story_dict: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Store automatic post-render video review in SQLite and continuously improve animation & story weights!"""
    init_brain_db()
    fname = str(review_report.get("filename", "video.mp4"))
    slug = str(review_report.get("slug", "story"))
    score = int(review_report.get("score", 70))
    grade = str(review_report.get("grade", "B"))
    reviewed_at = str(review_report.get("reviewed_at") or _now_iso())

    lessons: list[str] = []
    with _DB_LOCK:
        conn = _connect_db()
        try:
            conn.execute(
                """
                INSERT INTO video_reviews (filename, slug, score, grade, report_json, reviewed_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(filename) DO UPDATE SET
                    score = excluded.score,
                    grade = excluded.grade,
                    report_json = excluded.report_json,
                    reviewed_at = excluded.reviewed_at
                """,
                (fname, slug, score, grade, json.dumps(review_report, ensure_ascii=False), reviewed_at),
            )

            # Continuous Self-Learning: reinforce high-scoring shots, actions, and visual traits!
            if story_dict:
                rule = str(story_dict.get("rule") or story_dict.get("title") or "")
                tokens = [t for t in _extract_tokens(rule) if len(t) >= 4][:6]
                scenes = story_dict.get("scenes") or []
                if score >= 85:
                    # Reward effective camera shots & expressive actions globally + per topic!
                    good_shots = list(dict.fromkeys(
                        (sc.get("camera") or {}).get("shot", "") for sc in scenes if (sc.get("camera") or {}).get("shot")
                    ))[:4]
                    good_acts = list(dict.fromkeys(
                        ch.get("action", "") for sc in scenes for ch in (sc.get("characters") or [])
                        if ch.get("action") and ch.get("action") not in ("idle", "freeze")
                    ))[:4]
                    for sh in good_shots:
                        _reinforce_pattern(conn, "__animation_global__", "best_shot", sh, delta=1.2, source="video_review")
                    for act in good_acts:
                        _reinforce_pattern(conn, "__animation_global__", "best_action", act, delta=1.2, source="video_review")
                    for kw in tokens:
                        biome = (story_dict.get("town") or {}).get("biome")
                        if biome in VALID_BIOMES:
                            _reinforce_pattern(conn, kw, "biome", biome, delta=1.5, source="video_review")
                    lessons.append(f"Reinforced high-scoring ({score}/100) camera shots & expressive actions")
                else:
                    # Learn what to improve automatically on future renders
                    for rec in (review_report.get("recommendations") or [])[:3]:
                        _reinforce_pattern(conn, "__animation_global__", "quality_guardrail", rec[:90], delta=1.5, source="video_review")
                        lessons.append(f"Recorded quality guardrail: {rec[:65]}")

            conn.commit()
        finally:
            conn.close()

    return {"stored": True, "score": score, "grade": grade, "lessons": lessons}


def get_video_review(filename: str) -> Optional[dict[str, Any]]:
    init_brain_db()
    with _DB_LOCK:
        conn = _connect_db()
        try:
            row = conn.execute(
                "SELECT report_json FROM video_reviews WHERE filename = ?", (filename,)
            ).fetchone()
            return json.loads(row["report_json"]) if row else None
        except Exception:
            return None
        finally:
            conn.close()


def get_animation_quality_guidance() -> dict[str, Any]:
    """Return learned high-scoring animation actions, shots, and quality guardrails from past video reviews."""
    init_brain_db()
    with _DB_LOCK:
        conn = _connect_db()
        try:
            rows = conn.execute(
                """
                SELECT attr_type, attr_value, weight
                FROM learned_patterns
                WHERE keyword = '__animation_global__'
                ORDER BY weight DESC
                LIMIT 20
                """
            ).fetchall()
        finally:
            conn.close()
    shots = [r["attr_value"] for r in rows if r["attr_type"] == "best_shot"][:5]
    actions = [r["attr_value"] for r in rows if r["attr_type"] == "best_action"][:6]
    guardrails = [r["attr_value"] for r in rows if r["attr_type"] == "quality_guardrail"][:4]
    return {"best_shots": shots, "best_actions": actions, "guardrails": guardrails}


def get_brain_stats() -> dict[str, Any]:
    """Return live summary of everything the Self-Learning Brain has researched, reviewed & learned."""
    init_brain_db()
    with _DB_LOCK:
        conn = _connect_db()
        try:
            topics_n = conn.execute("SELECT COUNT(*) FROM research_memory").fetchone()[0]
            rules_n = conn.execute("SELECT COUNT(*) FROM learned_patterns").fetchone()[0]
            user_rules_n = conn.execute(
                "SELECT COUNT(*) FROM learned_patterns WHERE source IN ('user_edit', 'user_teach')"
            ).fetchone()[0]
            stories_n = conn.execute("SELECT COUNT(*) FROM story_history").fetchone()[0]
            trends_n = conn.execute("SELECT COUNT(*) FROM trend_snapshots").fetchone()[0]
            reviews_n = conn.execute("SELECT COUNT(*) FROM video_reviews").fetchone()[0]
            avg_row = conn.execute("SELECT AVG(score) FROM video_reviews").fetchone()
            avg_score = round(float(avg_row[0]), 1) if avg_row and avg_row[0] is not None else 0.0

            recent_reviews = [
                {
                    "filename": r["filename"],
                    "score": r["score"],
                    "grade": r["grade"],
                    "reviewed_at": r["reviewed_at"],
                }
                for r in conn.execute(
                    "SELECT filename, score, grade, reviewed_at FROM video_reviews ORDER BY reviewed_at DESC LIMIT 6"
                ).fetchall()
            ]
            recent_topics = [
                {
                    "topic": r["query"],
                    "times_used": r["times_used"],
                    "updated_at": r["updated_at"],
                    "trend_angle": r["trend_angle"],
                }
                for r in conn.execute(
                    "SELECT query, times_used, updated_at, trend_angle FROM research_memory ORDER BY updated_at DESC LIMIT 8"
                ).fetchall()
            ]
            top_rules = [
                {
                    "keyword": r["keyword"],
                    "attr_type": r["attr_type"],
                    "attr_value": r["attr_value"],
                    "weight": round(float(r["weight"]), 1),
                    "source": r["source"],
                }
                for r in conn.execute(
                    """
                    SELECT keyword, attr_type, attr_value, weight, source
                    FROM learned_patterns
                    WHERE keyword != '__animation_global__'
                    ORDER BY CASE WHEN source IN ('user_teach', 'user_edit') THEN 0 ELSE 1 END, weight DESC, updated_at DESC
                    LIMIT 14
                    """
                ).fetchall()
            ]
        finally:
            conn.close()

    return {
        "topics_researched": topics_n,
        "visual_rules_learned": rules_n,
        "user_taught_rules": user_rules_n,
        "stories_remembered": stories_n,
        "trends_tracked": trends_n,
        "videos_reviewed": reviews_n,
        "avg_video_score": avg_score,
        "recent_reviews": recent_reviews,
        "recent_topics": recent_topics,
        "top_learned_rules": top_rules,
    }
