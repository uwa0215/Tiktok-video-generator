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
from typing import Any, Optional

from src.story_schema import (
    CameraConfig,
    CharacterConfig,
    SceneCharacterState,
    SceneConfig,
    SceneProp,
    StoryConfig,
    TownConfig,
    save_story,
)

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


def _scan_existing_stories_usage(exclude_slug: str) -> tuple[set[str], set[str], set[str]]:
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
            if data.get("slug") == exclude_slug:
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


def _pick_fresh(pool: list[Any], used_keys: set[str], key_fn, rng: random.Random) -> Any:
    fresh = [item for item in pool if key_fn(item).lower() not in used_keys]
    candidates = fresh if fresh else pool
    return rng.choice(candidates)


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
) -> dict[str, Any]:
    """Build a premise-specific narrative bible aligned with the story's unique cast & world."""
    r = clean_rule.lower()
    is_law = _is_prohibition_rule(clean_rule)
    hub_tagalog = {
        "night_market": "pamilihan",
        "town_plaza": "plasa",
        "harbor_pier": "pantalan",
        "forest_shrine": "gubat",
    }.get(world["hub_loc"], "bayan")

    # 0. BUNKER / ZOMBIE APOCALYPSE / SUBJECT ZERO (Viral Roblox-Blender Cinema Flagship!)
    if any(k in r for k in ["bunker", "zombie", "apocalypse", "subject zero", "silong", "ilalim ng lupa"]):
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

    # 1. LIVING SHADOWS / MIDNIGHT DOPPELGANGERS
    if any(k in r for k in ["anino", "shadow", "hatinggabi"]):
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
    if any(k in r for k in ["numero", "oras", "ulo", "mabubuhay", "edad", "taon"]):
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
    if any(k in r for k in ["manika", "ngiti", "ngumiti", "tawa", "tumawa", "tindahan"]):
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
    if any(k in r for k in ["ulan", "asul", "langit", "tumingala", "ulap", "buwan", "bituin"]):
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
    if any(k in r for k in ["magsalita", "tahimik", "boses", "ingay", "pula", "red", "ilaw"]):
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


def _try_gemini_screenwriter(
    clean_rule: str,
    story_slug: str,
    voice: str,
    target_duration: float,
    api_key: str,
) -> Optional[StoryConfig]:
    """Use Gemini 2.5 Flash to author a unique 20-scene Tagalog StoryConfig with fresh cast & locations."""
    n_scenes = 4 if (0 < target_duration <= 45) else (8 if target_duration <= 105 else 20)
    prompt = f"""Ikaw ay isang premyadong Pinoy film/TikTok mystery screenwriter ('Sa Bayang Ito...' genre).
Sumulat ng kumpletong, nakaka-hook, at parang TOTOONG PELIKULA na JSON storyboard para sa premise na ito:
PREMISE: "Sa bayang ito, {clean_rule}"

MAHALAGANG BATAS:
1. Gumawa ng eksaktong {n_scenes} scenes (target {int(target_duration)}s total, ~20-26 natural Tagalog words bawat scene).
2. NATATANGING CAST AT BIDA: Gumawa ng bagong bida (babae o lalaki), ibang kasama, at ibang outfits ("casual","jacket","uniform","hoodie","dress","apron","vest"), accessories ("none","backpack","scarf","badge"), at hair_style ("short","spiky","long","cap","bun","ponytail","curly","straw_hat","twin_buns","bob","side_part","beret","bandana").
3. IBA'T IBANG LOKASYON: Gumamit ng halo ng mga lokasyong babagay sa kwento mula sa 12 sets na ito: ["main_street", "town_plaza", "house_interior", "dark_alley", "rooftop", "control_room", "underground_vault", "park_bridge", "school_classroom", "night_market", "harbor_pier", "forest_shrine"].
4. COLD OPEN, TWO-SPEAKER DIALOGUE ('Linya 1!' ... 'Linya 2!' na may `"speaking": true`), PREMISE-SPECIFIC LOOPHOLE, at CLIFFHANGER!
5. Moods: ["day", "sunset", "night", "eerie", "storm", "red_alert", "warm_indoor"].
6. camera.shot: ["wide_establishing", "push_in", "pull_out", "orbit", "over_shoulder", "closeup_reaction", "low_angle_sky", "high_angle_town", "dolly_track", "dramatic_tilt_up", "two_shot_interaction"].
7. expression: ["neutral", "happy", "laugh", "curious", "talking", "shocked", "scared", "panic", "suspicious", "angry", "whisper"].
8. action: ["idle", "walk", "walk_and_stop", "talking_walk", "run", "talk", "warn", "startle_jump", "step_back", "peek", "crouch_hide", "sit", "kneel", "knock_door", "inspect", "look_up", "point_up", "cover_mouth", "wave", "shiver", "freeze", "head_turn"].
9. props.type: ["clock_tower", "red_signal_beam", "gold_tower", "tiny_shack", "warning_sign", "glowing_shadow", "spotlight", "glowing_key", "telescope", "treasure_chest"].
10. sfx: ["whoosh", "vine_boom", "heartbeat", "siren_beep", "gasp_sting", "thunder", "chime", "riser", "clock_toll", "footsteps"].
11. town.biome: ["mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"].

Return ONLY valid JSON matching StoryConfig (slug="{story_slug}", voice="{voice}", target_duration={target_duration})."""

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
        return StoryConfig.model_validate(parsed)
    except Exception as exc:
        print(f"  [StoryGen] Gemini API fallback to local Anthology Screenwriter ({exc})", flush=True)
        return None


def generate_story_from_rule(
    rule: str,
    slug: Optional[str] = None,
    voice: str = "gtl-pinay-kwento",
    target_duration: float = 180.0,
    bgm_override: Optional[str] = None,
    house_style_override: Optional[str] = None,
    gemini_api_key: Optional[str] = None,
) -> StoryConfig:
    """Turn any Tagalog premise/rule into a unique movie-grade storyboard with a fresh cast & setting."""
    clean_rule = rule.strip().rstrip(".!")
    clean_rule = re.sub(r"^sa bayang ito[,:\s]+", "", clean_rule, flags=re.IGNORECASE).strip()

    story_slug = slug or f"story_{slugify_tagalog(clean_rule)}"
    active_key = (gemini_api_key or os.environ.get("GEMINI_API_KEY") or "").strip()
    if active_key:
        ai_story = _try_gemini_screenwriter(
            clean_rule=clean_rule,
            story_slug=story_slug,
            voice=voice,
            target_duration=target_duration,
            api_key=active_key,
        )
        if ai_story is not None:
            return ai_story

    seed = _seed_from_text(clean_rule)
    rng = random.Random(seed)
    used_leads, used_towns, used_biomes = _scan_existing_stories_usage(exclude_slug=story_slug)

    # Pick a brand-new protagonist, contrasting friend, elder, kid, town & regional world setting!
    lead_prof = _pick_fresh(PROTAGONIST_ROSTER, used_leads, lambda x: x["name"], rng)
    contrasting_friends = [f for f in FRIEND_ROSTER if f["gender"] != lead_prof["gender"]]
    friend_prof = rng.choice(contrasting_friends if contrasting_friends else FRIEND_ROSTER)
    elder_prof = rng.choice(ELDER_ROSTER)
    kid_prof = rng.choice(KID_ROSTER)

    town_name = _pick_fresh(TOWN_NAMES, used_towns, lambda x: x, rng)
    r_low = clean_rule.lower()
    if re.search(r"\b(manika|tindahan|ngiti|ngumiti|tawa|tumawa|palengke)\b", r_low):
        world = dict(WORLD_SETTINGS[2])  # heritage_market (night_market stalls & lanterns!)
    elif re.search(r"\b(dagat|isla|ulan|umuulan|asul|mangingisda|baybayin)\b", r_low):
        world = dict(WORLD_SETTINGS[0])  # coastal_harbor (harbor_pier & bangka boats!)
    elif re.search(r"\b(numero|oras|yaman|paaralan|eskwela|mabubuhay)\b", r_low):
        world = dict(WORLD_SETTINGS[3])  # metro_academy (school_classroom & skyscrapers!)
    elif re.search(r"\b(anino|hatinggabi|gubat|multo|engkanto|sumpa)\b", r_low):
        world = dict(WORLD_SETTINGS[1])  # mountain_shrine (forest_shrine & lanterns!)
    else:
        world = dict(_pick_fresh(WORLD_SETTINGS, used_biomes, lambda x: x["biome"], rng))

    palette = rng.choice(REGIONAL_PALETTES)
    shirts = rng.sample(SHIRT_COLORS, 4)
    accents = rng.sample(ACCENT_COLORS, 4)

    arc = _build_archetype(
        clean_rule=clean_rule,
        town_name=town_name,
        lead=lead_prof["name"],
        lead_honorific=lead_prof["honorific"],
        friend=friend_prof["name"],
        elder=elder_prof["name"],
        kid=kid_prof["name"],
        world=world,
    )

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
            accessory="backpack_scarf" if arc["kind"] == "bunker_apocalypse" else lead_prof["accessory"],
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
            hair_color="#9ca3af",
            hair_style=elder_prof["hair_style"],
            outfit="labcoat" if arc["kind"] == "bunker_apocalypse" else elder_prof["outfit"],
            accessory=elder_prof["accessory"],
            facial_hair=elder_prof["facial_hair"],
            glasses=elder_prof["glasses"],
            scale=1.0,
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

    scenes: list[SceneConfig] = [
        # === ACT 1: DRONE CITY DIVE, HERO REVEAL, CHASE & UNDERGROUND CUTAWAY ===
        SceneConfig(
            id="s01_drone_opening",
            beat="hook",
            location="main_street" if arc["kind"] == "bunker_apocalypse" else world["cold_open_loc"],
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
            location="main_street" if arc["kind"] == "bunker_apocalypse" else world["hub_loc"],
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
            crowd_mode="civilians_run" if arc["kind"] == "bunker_apocalypse" else "none",
        ),
        SceneConfig(
            id="s03_underground_cutaway",
            beat="normal_life",
            location="cutaway_underground" if arc["kind"] in ("bunker_apocalypse", "timer", "custom") else world["stake_loc"],
            duration=8.4,
            mood=arc["hook_mood"],
            fog_density=0.06,
            narration=arc["personal_stake"],
            camera=CameraConfig(
                shot="elevator_descend" if arc["kind"] in ("bunker_apocalypse", "timer", "custom") else "front_chase_pullback",
                target=(0.0, -6.0, -4.0),
                distance=15.0,
                height=3.4,
            ),
            characters=[
                SceneCharacterState(id="lead", position=(-1.1, 0.0, 0.6), rotation_y=70, start_expression="neutral", expression="suspicious", reaction_at=0.28, action="idle", look_at="friend"),
                SceneCharacterState(id="friend", position=(1.2, 0.0, 0.6), rotation_y=-70, start_expression="curious", expression="scared", reaction_at=0.35, action="idle", look_at="lead"),
            ],
            props=[],
            sfx=["chime", "whoosh"],
            transition="cross_dissolve",
            crowd_mode="none" if arc["kind"] in ("bunker_apocalypse", "timer", "custom") else "civilians_run",
        ),

        # === ACT 2: HIGH-CONCEPT WORLD MONTAGE (UNDERWATER DOME, GOLD MANSION, VAULT CORRIDOR) ===
        SceneConfig(
            id="s04_world_showcase_a",
            beat="normal_life",
            location="underwater_dome" if arc["kind"] == "bunker_apocalypse" else world["indoor_loc"],
            duration=8.8,
            mood="day" if arc["kind"] == "bunker_apocalypse" else "warm_indoor",
            fog_density=0.05,
            narration=arc["home_dialogue"],
            camera=CameraConfig(
                shot="orbit" if arc["kind"] == "bunker_apocalypse" else "two_shot_interaction",
                target=(0.0, 3.6, -3.5) if arc["kind"] == "bunker_apocalypse" else (0.0, 1.8, 0.0),
                target_character=None if arc["kind"] == "bunker_apocalypse" else "friend",
                secondary_character=None if arc["kind"] == "bunker_apocalypse" else "lead",
                distance=22.0 if arc["kind"] == "bunker_apocalypse" else 8.2,
                height=7.2 if arc["kind"] == "bunker_apocalypse" else 3.6,
            ),
            characters=[
                SceneCharacterState(id="friend", position=(1.4, 0.9 if arc["kind"] == "bunker_apocalypse" else 0.0, -2.8 if arc["kind"] == "bunker_apocalypse" else 1.0), rotation_y=-75, start_expression="scared", expression="panic", reaction_at=0.25, action="warn", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(-1.4, 0.9 if arc["kind"] == "bunker_apocalypse" else 0.0, -2.8 if arc["kind"] == "bunker_apocalypse" else 1.0), rotation_y=75, start_expression="curious", expression="angry", reaction_at=0.45, action="talk", look_at="friend", speaking=True),
            ],
            props=[],
            sfx=["whoosh"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s05_world_showcase_b",
            beat="lore",
            location="luxury_mansion" if arc["kind"] in ("bunker_apocalypse", "timer") else world["indoor_loc"],
            duration=8.8,
            mood="warm_indoor",
            fog_density=0.06,
            narration=arc["elder_lore"],
            camera=CameraConfig(
                shot="wide_establishing" if arc["kind"] in ("bunker_apocalypse", "timer") else "two_shot_interaction",
                target=(0.0, 3.6, -3.5) if arc["kind"] in ("bunker_apocalypse", "timer") else (0.0, 1.8, 0.0),
                target_character=None if arc["kind"] in ("bunker_apocalypse", "timer") else "elder",
                secondary_character=None if arc["kind"] in ("bunker_apocalypse", "timer") else "lead",
                distance=13.8 if arc["kind"] in ("bunker_apocalypse", "timer") else 8.6,
                height=5.2 if arc["kind"] in ("bunker_apocalypse", "timer") else 3.6,
            ),
            characters=[
                SceneCharacterState(id="elder", position=(2.9, 0.0, -5.8), rotation_y=-35, start_expression="happy", expression="suspicious", reaction_at=0.35, action="talk", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(-1.8, 0.0, -6.4), rotation_y=25, start_expression="curious", expression="shocked", reaction_at=0.4, action="idle", look_at="elder"),
                SceneCharacterState(id="kid", position=(1.2, 0.0, -7.2), rotation_y=-15, expression="happy", action="idle", look_at="elder"),
            ],
            props=[],
            sfx=["chime"],
            transition="cut",
        ),
        SceneConfig(
            id="s06_mystery_corridor_or_clue",
            beat="lore",
            location="vault_corridor" if arc["kind"] == "bunker_apocalypse" else world["clue_loc"],
            duration=8.4,
            mood="night" if arc["kind"] == "bunker_apocalypse" else arc["dusk_mood"],
            fog_density=0.14,
            narration=arc["rooftop_clue"],
            camera=CameraConfig(shot="corridor_push" if arc["kind"] == "bunker_apocalypse" else "dutch_overhead", target_character="lead", distance=8.8, height=3.5),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 1.0), rotation_y=180, start_expression="curious", expression="shocked", reaction_at=0.32, action="walk_and_stop", move_to=(0.0, 0.0, -5.0)),
            ],
            props=[],
            sfx=["riser"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s07_lonely_hideout",
            beat="lore",
            location="abandoned_station" if arc["kind"] == "bunker_apocalypse" else world["kid_loc"],
            duration=8.6,
            mood="night" if arc["kind"] == "bunker_apocalypse" else arc["dusk_mood"],
            fog_density=0.18,
            narration=arc["bridge_clue"],
            camera=CameraConfig(
                shot="high_angle_town" if arc["kind"] == "bunker_apocalypse" else "two_shot_interaction",
                target_character="lead" if arc["kind"] == "bunker_apocalypse" else "kid",
                secondary_character=None if arc["kind"] == "bunker_apocalypse" else "lead",
                distance=7.2,
                height=4.8,
            ),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.4), rotation_y=0, expression="scared", action="lie_down" if arc["kind"] == "bunker_apocalypse" else "kneel", look_at="camera"),
                SceneCharacterState(id="kid", position=(-1.4, 0.0, 1.2), rotation_y=75, expression="scared", action="talk", look_at="lead", speaking=True),
            ] if arc["kind"] != "bunker_apocalypse" else [
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.4), rotation_y=0, expression="scared", action="lie_down"),
            ],
            props=[],
            sfx=["heartbeat"],
            transition="cross_dissolve",
        ),

        # === ACT 3: DISCOVERING THE ANOMALY & STARING CROWD ===
        SceneConfig(
            id="s08_window_discovery",
            beat="temptation",
            location="abandoned_station" if arc["kind"] == "bunker_apocalypse" else world["rush_loc"],
            duration=8.4,
            mood="night" if arc["kind"] == "bunker_apocalypse" else arc["dusk_mood"],
            fog_density=0.22,
            narration=arc["curfew_panic"],
            camera=CameraConfig(shot="over_shoulder" if arc["kind"] == "bunker_apocalypse" else "front_chase_pullback", target_character="lead", distance=6.5, height=2.6),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, -1.2), rotation_y=180, start_expression="scared", expression="shocked", reaction_at=0.35, action="peek_counter" if arc["kind"] == "bunker_apocalypse" else "head_turn"),
            ],
            props=[],
            sfx=["footsteps", "clock_toll"],
            transition="cut",
            crowd_mode="civilians_run" if arc["kind"] != "bunker_apocalypse" else "none",
        ),
        SceneConfig(
            id="s09_crowd_chase_anomaly",
            beat="temptation",
            location="main_street" if arc["kind"] == "bunker_apocalypse" else world["sneak_loc"],
            duration=8.6,
            mood=arc["hook_mood"] if arc["kind"] == "bunker_apocalypse" else arc["night_mood"],
            fog_density=0.26,
            narration=arc["alley_sneak"],
            camera=CameraConfig(shot="crowd_part_track", target_character="lead", distance=7.8, height=2.8),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, -2.5), rotation_y=0, start_expression="scared", expression="shocked", reaction_at=0.35, action="walk", move_to=(0.0, 0.0, 3.8)),
            ],
            props=[],
            sfx=["footsteps", "heartbeat"],
            transition="cross_dissolve",
            crowd_mode="zombies_chase",
        ),
        SceneConfig(
            id="s10_they_freeze_and_stare",
            beat="temptation",
            location="main_street" if arc["kind"] == "bunker_apocalypse" else world["sneak_loc"],
            duration=8.8,
            mood=arc["hook_mood"] if arc["kind"] == "bunker_apocalypse" else arc["night_mood"],
            fog_density=0.28,
            narration=arc["friend_warn"],
            camera=CameraConfig(shot="closeup_reaction" if arc["kind"] == "bunker_apocalypse" else "two_shot_interaction", target_character="lead", secondary_character="friend", distance=5.6, height=2.6),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.6), rotation_y=0, start_expression="curious", expression="shocked", reaction_at=0.28, action="stare_freeze", look_at="camera"),
            ] if arc["kind"] == "bunker_apocalypse" else [
                SceneCharacterState(id="friend", position=(-1.4, 0.0, 0.8), rotation_y=80, start_expression="scared", expression="panic", reaction_at=0.2, action="warn", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(1.2, 0.0, 0.8), rotation_y=-80, start_expression="shocked", expression="angry", reaction_at=0.45, action="talk", look_at="friend", speaking=True),
            ],
            props=[],
            sfx=["gasp_sting", "heartbeat"],
            transition="cut",
            crowd_mode="zombies_stare",
        ),

        # === ACT 4: GIANT VAULT DOOR (BUNKER 100) OPENING IN BLINDING WHITE LIGHT ===
        SceneConfig(
            id="s11_leading_to_bunker_100",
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
        ),

        # === ACT 5: CIRCULAR 48-SCREEN COMMAND CENTER -> SEARCHING NAME -> RED ALERT LOCKDOWN! ===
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
            screen_text=f"{town_name}\nLIVE MONITOR",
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
            screen_text=f"SEARCH NAME:\n{lead_prof['name'].upper()}",
            screen_alert=False,
        ),
        SceneConfig(
            id="s15_red_alert_subject_zero",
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
            screen_text="SUBJECT ZERO\nHAS RETURNED",
            screen_alert=True,
        ),

        # === ACT 6: SURROUNDED, MIND-BLOWING IDENTITY TWIST & PHASE 2 COUNTDOWN CLIFFHANGER ===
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
            screen_text="ALL BUNKERS:\nLOCKDOWN",
            screen_alert=True,
            crowd_mode="zombies_stare",
        ),
        SceneConfig(
            id="s17_recording_flashback",
            beat="chase",
            location="school_classroom" if arc["kind"] == "bunker_apocalypse" else arc["secret_loc"],
            duration=9.0,
            mood="warm_indoor" if arc["kind"] == "bunker_apocalypse" else "night",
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
            id="s18_protect_them_from_me",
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
            screen_text="THE FIRST\nINFECTED",
            screen_alert=True,
            crowd_mode="zombies_stare",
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
            screen_text="10  •  9  •  8\nACTIVATED",
            screen_alert=True,
            crowd_mode="zombies_bow",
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
            screen_text="PHASE 2\nHAS BEGUN",
            screen_alert=True,
            crowd_mode="zombies_bow",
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
            ch.emote = "none"
            if not has_quote:
                ch.speaking = False
            if not ch.speaking and ch.action in ("talk", "warn") and not has_quote:
                ch.action = "idle"
        if idx == 0:
            sc.transition = "cut"
        elif sc.transition not in ("fade", "flash"):
            sc.transition = "cut" if sc.location == prev_loc else "cross_dissolve"
        if sc.beat not in ("escalation", "climax") and sc.camera.shake > 0:
            sc.camera.shake = 0.0
        prev_loc = sc.location

    return StoryConfig(
        slug=story_slug,
        title=f"Sa Bayang Ito ({town_name}): {clean_rule[:44]}",
        rule=clean_rule,
        voice=voice,
        voice_rate="+4%",
        bgm_mood=arc["bgm_mood"],
        target_duration=target_duration,
        town=town,
        cast=cast,
        scenes=scenes,
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate a 3-minute multi-location Tagalog storyboard JSON from a rule."
    )
    parser.add_argument("--rule", required=True, help="Tagalog premise/rule for the town.")
    parser.add_argument("--out", help="Output JSON path (defaults to stories/<slug>.json).")
    parser.add_argument("--slug", help="Optional custom slug.")
    parser.add_argument("--duration", type=float, default=180.0, help="Target duration in seconds (default: 180).")
    parser.add_argument(
        "--voice",
        default="gtl-pinay-kwento",
        help="Filipino TTS voice profile (default: gtl-pinay-kwento).",
    )
    args = parser.parse_args()

    story = generate_story_from_rule(
        args.rule,
        slug=args.slug,
        voice=args.voice,
        target_duration=args.duration,
    )
    out_path = Path(args.out) if args.out else Path("stories") / f"{story.slug}.json"
    save_story(story, out_path)
    print(f"Generated storyboard ({len(story.scenes)} scenes, biome={story.town.biome}): {out_path}")


if __name__ == "__main__":
    main()
