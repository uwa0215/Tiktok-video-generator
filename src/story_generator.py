"""Generate a complete 3-minute (20-scene, 6-Act) Tagalog 'Sa Bayang Ito...' storyboard JSON.

Every generated story gets its own unique procedural town (biome, palette, architecture),
a brand-new cast of diverse Filipino characters, multi-location staging across 8 indoor
and outdoor 3D environments, story-accurate actions, and lively cinema transitions.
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
from typing import Optional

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
]

REGIONAL_PALETTES = [
    ["#e76f51", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#52b788"],
    ["#38bdf8", "#fb7185", "#fde047", "#34d399", "#a78bfa", "#fb923c"],
    ["#d97706", "#b45309", "#0f766e", "#be123c", "#4338ca", "#15803d"],
    ["#ef4444", "#3b82f6", "#eab308", "#10b981", "#8b5cf6", "#f97316"],
    ["#ec4899", "#06b6d4", "#84cc16", "#f59e0b", "#6366f1", "#14b8a6"],
]

LEAD_NAMES = ["Rafael", "Enzo", "Gabby", "Mateo", "Carlo", "Nico", "Dino", "Cedric", "Rico", "Liam"]
FRIEND_NAMES = ["Cheska", "Yna", "Mika", "Nadine", "Sofia", "Camille", "Gwen", "Kyla", "Aira", " Denise"]
ELDER_NAMES = [
    ("Mang Kardo", "straw_hat"),
    ("Lolo Efren", "cap"),
    ("Aling Minda", "bun"),
    ("Mang Pilo", "straw_hat"),
    ("Lola Ising", "bun"),
    ("Kapitan Berto", "cap"),
    ("Tito Nestor", "short"),
]
KID_NAMES = ["Toto", "Baste", "Pipoy", "Kulit", "Makisig", "Tisoy", "Jun", "Popoy"]

SHIRT_COLORS = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#db2777", "#0891b2", "#4f46e5", "#ea580c", "#0d9488"]
PANTS_COLORS = ["#1e293b", "#1d3557", "#374151", "#27272a", "#312e81", "#3f3f46"]
SKIN_TONES = ["#f5d0a9", "#f1c27d", "#e8b88a", "#e0ac69", "#d4a373", "#c68642"]
HAIR_COLORS = ["#18181b", "#27140d", "#3d2314", "#1f2937", "#451a03"]


def slugify_tagalog(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9\s]+", "", text.lower()).strip()
    words = [w for w in cleaned.split() if len(w) > 1][:5]
    return "_".join(words) or "bagong_bayan"


def _seed_from_text(text: str) -> int:
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    return int(digest[:8], 16) % 99999


def _detect_theme(rule: str, rng: random.Random) -> dict:
    r = rule.lower()
    biomes = ["mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"]
    picked_biome = rng.choice(biomes)

    if any(k in r for k in ["anino", "shadow", "hatinggabi", "multo", "gabi", "dilim", "manika"]):
        return {
            "biome": picked_biome,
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
            "house_style": "quiet_barrio",
            "house_height_mode": "varied",
            "streetlight_color": "#ff9e64",
            "climax_light": "#c084fc",
            "clue_phrase": "gumagalaw nang mag-isa ang mga anino sa ilalim ng tulay kahit walang tao",
            "danger_entity": "mga aninong may nagbabagang mata na humihiwalay sa semento",
        }
    if any(k in r for k in ["langit", "tumingala", "bituin", "buwan", "ulap", "ulan", "asul"]):
        return {
            "biome": picked_biome,
            "bgm_mood": "eerie",
            "hook_mood": "sunset",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "night",
            "alert_mood": "eerie",
            "sky_anomaly": "giant_eye",
            "prop_type": "clock_tower",
            "prop_label": "6:00 PM",
            "secret_loc": "control_room",
            "house_style": "colorful_suburb",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": "#38bdf8",
            "clue_phrase": "kakaibang ugong ng makina na nagmumula mismo sa likod ng makakapal na ulap",
            "danger_entity": "higanteng liwanag sa kalangitan na sumusuri sa bawat nakatingala",
        }
    if any(k in r for k in ["yaman", "pera", "bahay", "taas", "mayaman", "mahirap", "ginto", "numero"]):
        return {
            "biome": "metro_city",
            "bgm_mood": "quirky",
            "hook_mood": "day",
            "day_mood": "day",
            "dusk_mood": "sunset",
            "night_mood": "storm",
            "alert_mood": "storm",
            "sky_anomaly": "storm_flash",
            "prop_type": "gold_tower",
            "prop_label": "VIP 100F",
            "secret_loc": "underground_vault",
            "house_style": "tiered_wealth",
            "house_height_mode": "tiered_extreme",
            "streetlight_color": "#ffe066",
            "climax_light": "#facc15",
            "clue_phrase": "malalim na bitak sa ilalim ng pinakamatataas na gintong gusali sa bayan",
            "danger_entity": "malakas na unos at pagyanig na nagpapabagsak sa mga palalong tore",
        }
    if any(k in r for k in ["magsalita", "tahimik", "red", "pula", "ilaw", "poste", "ingay", "ngiti", "tawa"]):
        return {
            "biome": picked_biome,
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
            "house_style": "dense_street",
            "house_height_mode": "varied",
            "streetlight_color": "#ffd98a",
            "climax_light": "#ff1e1e",
            "clue_phrase": "itinatagong mikropono at lente sa bawat poste ng ilaw sa plasa",
            "danger_entity": "pulang sinag na humahabol sa sinumang lumabag sa katahimikan",
        }
    return {
        "biome": picked_biome,
        "bgm_mood": "mysterious",
        "hook_mood": "sunset",
        "day_mood": "day",
        "dusk_mood": "sunset",
        "night_mood": "night",
        "alert_mood": "eerie",
        "sky_anomaly": "purple_rift",
        "prop_type": "warning_sign",
        "prop_label": "BAWAL!",
        "secret_loc": "control_room",
        "house_style": "colorful_suburb",
        "house_height_mode": "varied",
        "streetlight_color": "#ffd98a",
        "climax_light": "#c084fc",
        "clue_phrase": "lumang mapa at susi na nakatago sa ilalim ng tulay sa parke",
        "danger_entity": "misteryosong liwanag na bumabalot sa buong plasa pagsapit ng dilim",
    }


def _try_gemini_screenwriter(
    clean_rule: str,
    story_slug: str,
    voice: str,
    target_duration: float,
    api_key: str,
) -> Optional[StoryConfig]:
    """Use Gemini 2.5 Flash to author a bespoke 20-scene Cold-Open + Loophole Tagalog StoryConfig."""
    n_scenes = 4 if (0 < target_duration <= 45) else (8 if target_duration <= 105 else 20)
    prompt = f"""Ikaw ay isang viral Pinoy TikTok / YouTube Shorts 3D animation screenwriter ('Sa Bayang Ito...' genre).
Sumulat ng kumpletong JSON storyboard na sumusunod sa eksaktong schema sa ibaba para sa patakarang ito:
RULE: "Sa bayang ito, {clean_rule}"

MAHALAGANG BATAS SA PAGSULAT:
1. Gumawa ng eksaktong {n_scenes} scenes (target {int(target_duration)} seconds total, ~18-24 natural conversational Tagalog words bawat scene).
2. COLD OPEN SA SCENE 1: Magsimula AGAD sa gitna ng matinding panganib na may sinasabing linya sa loob ng single quotes ('...'), bago mag-flashback sa Scene 2 ('Dalawampu't apat na oras bago mangyari ito...').
3. MULTI-VOICE DIALOGUE: Gumamit ng single quotes ('...') para sa direktang linya ng karakter sa hindi bababa sa kalahati ng mga eksena, at ilagay ang `"speaking": true` sa karakter na nagsasalita ng quote na iyon!
4. CLEVER LOOPHOLE TWIST: Huwag lang tumakbo—dapat gumamit ang bida ng matalinong loophole sa patakaran ng bayan bago matuklasan ang mas malaking twist sa dulo!
5. Gumamit ng iba't ibang locations mula sa listahang ito lamang: ["main_street", "town_plaza", "house_interior", "dark_alley", "rooftop", "control_room", "underground_vault", "park_bridge"].
6. Allowed moods: ["day", "sunset", "night", "eerie", "storm", "red_alert", "warm_indoor"].
7. Allowed camera.shot: ["wide_establishing", "push_in", "pull_out", "orbit", "over_shoulder", "closeup_reaction", "low_angle_sky", "high_angle_town", "dolly_track", "dramatic_tilt_up", "two_shot_interaction"].
8. Allowed character expression: ["neutral", "happy", "laugh", "curious", "talking", "shocked", "scared", "panic", "suspicious", "angry", "whisper"].
9. Allowed character action: ["idle", "walk", "walk_and_stop", "talking_walk", "run", "talk", "warn", "startle_jump", "step_back", "peek", "crouch_hide", "sit", "kneel", "knock_door", "inspect", "look_up", "point_up", "cover_mouth", "wave", "shiver", "freeze", "head_turn"].
10. Allowed props.type: ["clock_tower", "red_signal_beam", "gold_tower", "tiny_shack", "warning_sign", "glowing_shadow", "spotlight", "glowing_key", "telescope", "treasure_chest"].
11. Allowed sfx: ["whoosh", "vine_boom", "heartbeat", "siren_beep", "gasp_sting", "thunder", "chime", "riser", "clock_toll", "footsteps"].
12. Allowed town.biome: ["mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"].

Return ONLY valid JSON matching StoryConfig:
{{
  "slug": "{story_slug}",
  "title": "Sa Bayang Ito: ...",
  "rule": "{clean_rule}",
  "voice": "{voice}",
  "voice_rate": "+4%",
  "bgm_mood": "eerie",
  "target_duration": {target_duration},
  "town": {{"seed": 777, "biome": "mountain_valley", "house_style": "colorful_suburb", "house_height_mode": "varied", "streetlight_color": "#ffd98a"}},
  "cast": [
    {{"id": "lead", "name": "...", "shirt_color": "#2563eb", "pants_color": "#1e293b", "skin_color": "#e8b88a", "hair_color": "#18181b", "hair_style": "spiky"}},
    {{"id": "friend", "name": "...", "shirt_color": "#e11d48", "pants_color": "#27272a", "skin_color": "#f1c27d", "hair_color": "#27140d", "hair_style": "ponytail"}},
    {{"id": "elder", "name": "...", "shirt_color": "#059669", "pants_color": "#1f2937", "skin_color": "#d4a373", "hair_color": "#6b7280", "hair_style": "straw_hat", "glasses": true}},
    {{"id": "kid", "name": "...", "shirt_color": "#f59e0b", "pants_color": "#3d5a80", "skin_color": "#f1c27d", "hair_color": "#18181b", "hair_style": "short", "scale": 0.8}}
  ],
  "scenes": [ ... ]
}}"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key.strip()}"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.85,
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
        print(f"  [StoryGen] Gemini API fallback to local Cold-Open engine ({exc})", flush=True)
        return None


def generate_story_from_rule(
    rule: str,
    slug: Optional[str] = None,
    voice: str = "fil-PH-AngeloNeural",
    target_duration: float = 180.0,
    bgm_override: Optional[str] = None,
    house_style_override: Optional[str] = None,
    gemini_api_key: Optional[str] = None,
) -> StoryConfig:
    """Turn any Tagalog town rule into a unique 20-scene Cold-Open + Loophole 3-minute storyboard."""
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
    theme = _detect_theme(clean_rule, rng)

    if bgm_override and bgm_override in ("mysterious", "tense", "quirky", "eerie"):
        theme["bgm_mood"] = bgm_override
    if house_style_override and house_style_override in (
        "colorful_suburb",
        "tiered_wealth",
        "dense_street",
        "quiet_barrio",
    ):
        theme["house_style"] = house_style_override
        if house_style_override == "tiered_wealth":
            theme["house_height_mode"] = "tiered_extreme"
            theme["biome"] = "metro_city"

    # Pick unique town name, palette & diverse cast for THIS specific story!
    town_name = rng.choice(TOWN_NAMES)
    palette = rng.choice(REGIONAL_PALETTES)
    shirts = rng.sample(SHIRT_COLORS, 4)

    lead_name = rng.choice(LEAD_NAMES).strip()
    friend_name = rng.choice(FRIEND_NAMES).strip()
    elder_name, elder_hat = rng.choice(ELDER_NAMES)
    kid_name = rng.choice(KID_NAMES).strip()

    cast = [
        CharacterConfig(
            id="lead",
            name=lead_name,
            shirt_color=shirts[0],
            pants_color=rng.choice(PANTS_COLORS),
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=rng.choice(["spiky", "short", "curly"]),
            glasses=rng.random() < 0.25,
        ),
        CharacterConfig(
            id="friend",
            name=friend_name,
            shirt_color=shirts[1],
            pants_color=rng.choice(PANTS_COLORS),
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=rng.choice(["long", "ponytail", "bun"]),
        ),
        CharacterConfig(
            id="elder",
            name=elder_name,
            shirt_color=shirts[2],
            pants_color=rng.choice(PANTS_COLORS),
            skin_color=rng.choice(SKIN_TONES),
            hair_color="#6b7280",
            hair_style=elder_hat,
            glasses=rng.random() < 0.45,
        ),
        CharacterConfig(
            id="kid",
            name=kid_name,
            shirt_color=shirts[3],
            pants_color=rng.choice(PANTS_COLORS),
            skin_color=rng.choice(SKIN_TONES),
            hair_color=rng.choice(HAIR_COLORS),
            hair_style=rng.choice(["short", "curly", "cap"]),
            scale=0.80,
        ),
    ]

    town = TownConfig(
        seed=seed,
        biome=theme["biome"],
        house_style=theme["house_style"],
        house_height_mode=theme["house_height_mode"],
        road_layout="main_street",
        streetlight_color=theme["streetlight_color"],
        has_cars=True,
        has_trees=True,
        palette=palette,
    )

    scenes: list[SceneConfig] = [
        # === ACT 1: COLD OPEN IN MEDIA RES + 24-HOUR FLASHBACK HOOK ===
        SceneConfig(
            id="s01_cold_open",
            beat="hook",
            location="dark_alley",
            duration=7.8,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.45,
            narration=(
                f"'Huwag kang gagawa ng ingay, {kid_name}—nakatutok na sila sa eskinita!' "
                f"pabulong na babala ni {lead_name} habang nagtatago sa dilim."
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="kid", distance=7.8, height=3.1, shake=0.2),
            characters=[
                SceneCharacterState(id="lead", position=(-1.2, 0.0, -1.2), rotation_y=75, expression="panic", action="crouch_hide", look_at="kid", speaking=True),
                SceneCharacterState(id="kid", position=(1.0, 0.0, -1.4), rotation_y=-75, expression="panic", action="cover_mouth", look_at="lead"),
            ],
            props=[SceneProp(type="red_signal_beam", position=(0.0, 0.0, -4.5), scale=1.2, color=theme["climax_light"])],
            sfx=["heartbeat", "riser"],
            transition="cut",
        ),
        SceneConfig(
            id="s02_flashback_rule",
            beat="hook",
            location="town_plaza",
            duration=8.6,
            mood=theme["hook_mood"],
            fog_density=0.12,
            narration=(
                f"Dalawampu't apat na oras bago mangyari ang gabing iyon, payapa pa ang bayan ng {town_name}. "
                f"Pero may isang batas dito na bawal suwayin: {clean_rule}."
            ),
            camera=CameraConfig(shot="wide_establishing", target=(0.0, 2.8, -2.0), distance=20.0, height=9.5),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 2.8), rotation_y=180, expression="curious", action="walk_and_stop", move_to=(0.0, 0.0, -0.5), look_at="friend"),
                SceneCharacterState(id="friend", position=(-2.8, 0.0, 0.2), rotation_y=75, expression="scared", action="idle", look_at="lead"),
                SceneCharacterState(id="elder", position=(3.4, 0.0, 0.8), rotation_y=-85, expression="suspicious", action="idle", look_at="lead"),
            ],
            props=[SceneProp(type=theme["prop_type"], position=(0.0, 0.0, -9.5), scale=1.1, label=theme["prop_label"])],
            sfx=["whoosh", "clock_toll"],
            transition="fade",
        ),
        SceneConfig(
            id="s03_park_bridge_question",
            beat="normal_life",
            location="park_bridge",
            duration=8.5,
            mood=theme["day_mood"],
            fog_density=0.05,
            narration=(
                f"Habang tumatawid sa tulay ng parke, hindi maiwasan ni {lead_name} na magtanong. "
                "Bagong lipat lang kasi sila rito, kaya hindi siya basta naniniwala sa takot ng iba."
            ),
            camera=CameraConfig(shot="dolly_track", target_character="lead", distance=9.5, height=3.8),
            characters=[
                SceneCharacterState(id="lead", position=(-0.8, 0.0, 2.2), rotation_y=180, expression="curious", action="walk_and_stop", move_to=(-0.8, 0.0, -1.8), emote="question"),
                SceneCharacterState(id="friend", position=(1.2, 0.0, 2.0), rotation_y=180, expression="scared", action="walk_and_stop", move_to=(1.2, 0.0, -1.8), look_at="lead"),
            ],
            props=[],
            sfx=["footsteps"],
            transition="cross_dissolve",
        ),

        # === ACT 2: HOUSE INTERIOR LORE & ROOFTOP CLUE ===
        SceneConfig(
            id="s04_house_interior_warning",
            beat="normal_life",
            location="house_interior",
            duration=8.8,
            mood="warm_indoor",
            fog_density=0.05,
            narration=(
                f"Pagpasok nila sa loob ng bahay, agad na isinara ni {friend_name} ang pinto at bintana. "
                f"'Nakikiusap ako sa iyo, {lead_name}, huwag mong susubukang labagin ang batas ng bayan!'"
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="friend", distance=8.2, height=3.4),
            characters=[
                SceneCharacterState(id="lead", position=(-1.4, 0.0, 1.0), rotation_y=75, expression="curious", action="idle", look_at="friend"),
                SceneCharacterState(id="friend", position=(1.4, 0.0, 1.0), rotation_y=-75, expression="scared", action="warn", look_at="lead", speaking=True),
            ],
            props=[],
            sfx=["whoosh"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s05_elder_story_indoor",
            beat="lore",
            location="house_interior",
            duration=9.2,
            mood="warm_indoor",
            fog_density=0.08,
            narration=(
                f"Pumasok din si {elder_name} at seryosong nagkwento sa kanila. "
                "Sampung taon na raw ang nakalipas nang may isang sumuway—at bigla na lang itong naglaho sa dilim."
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="elder", secondary_character="lead", distance=8.5, height=3.5),
            characters=[
                SceneCharacterState(id="elder", position=(1.6, 0.0, 0.8), rotation_y=-80, expression="suspicious", action="talk", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(-1.5, 0.0, 0.8), rotation_y=80, expression="curious", action="idle", look_at="elder"),
                SceneCharacterState(id="friend", position=(-4.2, 0.0, -3.8), rotation_y=20, expression="scared", action="sit", look_at="elder"),
            ],
            props=[],
            sfx=["clock_toll"],
            transition="cut",
        ),
        SceneConfig(
            id="s06_rooftop_clue",
            beat="lore",
            location="rooftop",
            duration=8.8,
            mood=theme["dusk_mood"],
            fog_density=0.16,
            narration=(
                f"Umakyat nang palihim si {lead_name} sa bubong ng gusali para pagmasdan ang buong {town_name}. "
                f"At mula sa itaas, napansin niya ang {theme['clue_phrase']}!"
            ),
            camera=CameraConfig(shot="orbit", target_character="lead", distance=9.2, height=3.6),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.5), rotation_y=170, start_expression="neutral", expression="curious", reaction_at=0.25, action="inspect", look_at="prop", emote="question"),
            ],
            props=[SceneProp(type="telescope", position=(0.0, 0.0, -1.8), scale=1.1)],
            sfx=["riser"],
            transition="zoom_through",
        ),
        SceneConfig(
            id="s07_kid_at_bridge",
            beat="lore",
            location="park_bridge",
            duration=8.6,
            mood=theme["dusk_mood"],
            fog_density=0.18,
            narration=(
                f"Sa may tulay, nakita niya ang batang si {kid_name} na nagtatago ng isang lumang susi. "
                f"Sabi ng bata, 'Napulot ko po ito malapit sa plasa kaninang umaga!'"
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="kid", distance=8.2, height=3.3),
            characters=[
                SceneCharacterState(id="kid", position=(-1.1, 0.0, 0.8), rotation_y=75, expression="curious", action="talk", look_at="lead", emote="question", speaking=True),
                SceneCharacterState(id="lead", position=(1.2, 0.0, 0.8), rotation_y=-75, expression="shocked", action="kneel", look_at="kid", emote="shock"),
            ],
            props=[SceneProp(type="glowing_key", position=(0.0, 0.2, 0.8), scale=0.8)],
            sfx=["chime"],
            transition="whip_pan",
        ),

        # === ACT 3: SUNSET CURFEW & ALLEY SNEAK ===
        SceneConfig(
            id="s08_curfew_rush",
            beat="temptation",
            location="main_street",
            duration=8.6,
            mood=theme["dusk_mood"],
            fog_density=0.24,
            narration=(
                "Nang magsimulang lumubog ang araw, nagtakbuhan na pauwi ang lahat ng tao sa kalsada. "
                "Sa loob lang ng ilang segundo, naging parang abandonadong bayan ang paligid."
            ),
            camera=CameraConfig(shot="wide_establishing", target=(0.0, 2.5, -2.0), distance=19.0, height=8.8),
            characters=[
                SceneCharacterState(id="friend", position=(-2.8, 0.0, 2.0), rotation_y=180, expression="scared", action="run", move_to=(-4.5, 0.0, -5.5)),
                SceneCharacterState(id="elder", position=(3.0, 0.0, 1.5), rotation_y=180, expression="scared", action="run", move_to=(4.8, 0.0, -5.0)),
                SceneCharacterState(id="lead", position=(0.0, 0.0, 2.8), rotation_y=180, expression="suspicious", action="idle", look_at="friend"),
            ],
            props=[],
            sfx=["footsteps", "whoosh"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s09_alley_investigation",
            beat="temptation",
            location="dark_alley",
            duration=8.8,
            mood=theme["night_mood"],
            fog_density=0.3,
            narration=(
                f"Sa halip na umuwi, dumaan si {lead_name} sa makipot at madilim na eskinita sa likod ng mga gusali. "
                "Sinundan niya ang kakaibang tunog na narinig niya kanina."
            ),
            camera=CameraConfig(shot="dolly_track", target_character="lead", distance=8.6, height=3.4),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 3.2), rotation_y=180, expression="suspicious", action="walk_and_stop", move_to=(0.0, 0.0, -1.5)),
            ],
            props=[SceneProp(type="spotlight", position=(0.0, 0.0, -1.8), scale=1.0, color="#38bdf8")],
            sfx=["footsteps", "heartbeat"],
            transition="wipe_diagonal",
        ),
        SceneConfig(
            id="s10_friend_catches_up",
            beat="temptation",
            location="dark_alley",
            duration=8.6,
            mood=theme["night_mood"],
            fog_density=0.32,
            narration=(
                f"Biglang sumulpot si {friend_name} sa eskinita, hinihingal at hinila ang braso niya! "
                f"'{lead_name}, bumalik na tayo! Magsisimula na ang patakaran ngayon din!'"
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="friend", secondary_character="lead", distance=8.0, height=3.3),
            characters=[
                SceneCharacterState(id="friend", position=(-1.6, 0.0, 2.2), rotation_y=90, expression="panic", action="run", move_to=(-0.9, 0.0, 0.8), look_at="lead", emote="shock", speaking=True),
                SceneCharacterState(id="lead", position=(1.0, 0.0, 0.8), rotation_y=-90, start_expression="curious", expression="shocked", reaction_at=0.35, action="head_turn", look_at="friend"),
            ],
            props=[],
            sfx=["heartbeat"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s11_kid_trapped_plaza",
            beat="temptation",
            location="town_plaza",
            duration=9.0,
            mood=theme["night_mood"],
            fog_density=0.36,
            narration=(
                f"Paglabas nila sa plasa, narinig nila ang malakas na iyak sa tabi ng fountain! "
                f"Nadapa pala roon ang batang si {kid_name} at hindi makatayo sa takot!"
            ),
            camera=CameraConfig(shot="over_shoulder", target_character="lead", distance=8.8, height=3.5, shake=0.14),
            characters=[
                SceneCharacterState(id="lead", position=(-0.8, 0.0, 2.5), rotation_y=180, expression="shocked", action="startle_jump", look_at="kid", emote="shock"),
                SceneCharacterState(id="friend", position=(1.2, 0.0, 2.6), rotation_y=180, expression="panic", action="cover_mouth", look_at="kid", emote="sweat"),
                SceneCharacterState(id="kid", position=(0.0, 0.0, -2.5), rotation_y=0, expression="panic", action="kneel", look_at="lead", emote="sweat"),
            ],
            props=[],
            sfx=["gasp_sting", "heartbeat"],
            transition="whip_pan",
        ),

        # === ACT 4: ESCALATION & RULE BROKEN ===
        SceneConfig(
            id="s12_phenomenon_erupts",
            beat="escalation",
            location="town_plaza",
            duration=8.8,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.45,
            sky_anomaly=theme["sky_anomaly"],
            narration=(
                "Sa isang kisap-mata, nag-iba ang kulay ng kalangitan at kumislap ang lahat ng ilaw sa plasa! "
                f"Dumating na ang kinatatakutang oras sa buong {town_name}!"
            ),
            camera=CameraConfig(shot="low_angle_sky", target_character="lead", distance=9.5, height=2.2, shake=0.26),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 1.5), rotation_y=180, start_expression="shocked", expression="panic", reaction_at=0.2, action="look_up", look_at="sky", emote="shock"),
                SceneCharacterState(id="kid", position=(0.0, 0.0, -2.5), rotation_y=0, expression="panic", action="cover_mouth", emote="sweat"),
            ],
            props=[SceneProp(type=theme["prop_type"], position=(0.0, 0.0, -8.5), scale=1.3, color=theme["climax_light"], label=theme["prop_label"])],
            sfx=["siren_beep", "riser", "thunder"],
            transition="flash",
        ),
        SceneConfig(
            id="s13_brave_rescue",
            beat="escalation",
            location="town_plaza",
            duration=8.8,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.48,
            sky_anomaly=theme["sky_anomaly"],
            narration=(
                f"Hindi nagdalawang-isip si {lead_name}! Kahit delikado, "
                f"buong tapang siyang sumugod sa gitna ng plasa upang buhatin at iligtas si {kid_name}!"
            ),
            camera=CameraConfig(shot="dolly_track", target_character="lead", distance=8.5, height=3.4, shake=0.24),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 2.8), rotation_y=180, expression="angry", action="run", move_to=(0.0, 0.0, -2.0)),
                SceneCharacterState(id="kid", position=(0.0, 0.0, -2.6), rotation_y=0, expression="scared", action="kneel", look_at="lead"),
                SceneCharacterState(id="friend", position=(-3.4, 0.0, 2.4), rotation_y=160, expression="panic", action="warn", look_at="lead", emote="shock"),
            ],
            props=[],
            sfx=["footsteps", "heartbeat"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s14_rule_violated",
            beat="escalation",
            location="main_street",
            duration=9.0,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.52,
            sky_anomaly=theme["sky_anomaly"],
            narration=(
                f"Dahil sa ginawa niya, tuluyang nalabag ang batas na {clean_rule}! "
                f"Mula sa dilim ng kalsada, lumitaw ang {theme['danger_entity']}!"
            ),
            camera=CameraConfig(shot="dramatic_tilt_up", target_character="lead", distance=9.2, height=2.6, shake=0.36),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.8), rotation_y=180, start_expression="shocked", expression="panic", reaction_at=0.18, action="startle_jump", look_at="prop", emote="shock"),
                SceneCharacterState(id="kid", position=(-1.2, 0.0, 1.0), rotation_y=180, expression="panic", action="cover_mouth", look_at="prop", emote="sweat"),
            ],
            props=[
                SceneProp(type="glowing_shadow", position=(0.0, 0.0, -4.8), scale=1.45, color=theme["climax_light"]),
                SceneProp(type="spotlight", position=(0.0, 0.0, 0.8), scale=1.25, color=theme["climax_light"]),
            ],
            sfx=["vine_boom", "gasp_sting"],
            transition="flash",
        ),
        SceneConfig(
            id="s15_intense_closeup",
            beat="escalation",
            location="main_street",
            duration=8.8,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.55,
            sky_anomaly=theme["sky_anomaly"],
            narration=(
                f"Nanlamig ang buong katawan ni {lead_name} nang dahan-dahan itong lumapit sa kanila! "
                "Bawat hakbang ay may kasamang malakas na pagyanig sa semento!"
            ),
            camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=5.3, height=2.6, shake=0.38),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.5), rotation_y=0, start_expression="shocked", expression="panic", reaction_at=0.2, action="step_back", look_at="camera", emote="sweat"),
            ],
            props=[SceneProp(type="spotlight", position=(0.0, 0.0, 0.0), scale=1.3, color=theme["climax_light"])],
            sfx=["heartbeat", "riser"],
            transition="zoom_through",
        ),

        # === ACT 5: ALLEY HIDING & SECRET CONTROL ROOM / VAULT REVEAL ===
        SceneConfig(
            id="s16_loophole_outsmart",
            beat="chase",
            location="dark_alley",
            duration=9.2,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.42,
            narration=(
                f"Pero nakaisip ng matalinong paraan si {lead_name}! "
                "'Hindi natin kailangang suwayin nang direkta ang batas—gagamitin natin ang repleksyon ng salamin para malinlang ang bantay!'"
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="friend", distance=8.2, height=3.3),
            characters=[
                SceneCharacterState(id="lead", position=(-1.2, 0.0, -1.2), rotation_y=75, expression="suspicious", action="talk", look_at="friend", speaking=True),
                SceneCharacterState(id="friend", position=(1.2, 0.0, -1.2), rotation_y=-75, expression="shocked", action="idle", look_at="lead"),
                SceneCharacterState(id="kid", position=(0.0, 0.0, -2.4), rotation_y=0, expression="curious", action="crouch_hide"),
            ],
            props=[SceneProp(type="glowing_key", position=(0.0, 0.4, -1.6), scale=0.9)],
            sfx=["riser", "chime"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s17_secret_chamber_reveal",
            beat="chase",
            location=theme["secret_loc"],
            duration=9.4,
            mood="night",
            fog_density=0.18,
            narration=(
                f"Pagbukas ng lihim na pinto, namangha silang lahat sa tumambad sa ilalim ng {town_name}! "
                f"Naroon mismo si {elder_name} sa harap ng isang higanteng kontrol at sinaunang mekanismo!"
            ),
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="elder", distance=8.6, height=3.6, shake=0.12),
            characters=[
                SceneCharacterState(id="lead", position=(-1.6, 0.0, 1.2), rotation_y=70, start_expression="panic", expression="shocked", reaction_at=0.25, action="point_up", look_at="elder", emote="shock"),
                SceneCharacterState(id="elder", position=(1.8, 0.0, 1.0), rotation_y=-80, start_expression="suspicious", expression="shocked", reaction_at=0.3, action="startle_jump", look_at="lead", emote="sweat"),
                SceneCharacterState(id="friend", position=(-2.8, 0.0, 2.0), rotation_y=60, expression="shocked", action="cover_mouth", look_at="elder"),
            ],
            props=[],
            sfx=["vine_boom", "chime"],
            transition="iris_open",
        ),
        SceneConfig(
            id="s18_truth_confession",
            beat="chase",
            location=theme["secret_loc"],
            duration=9.4,
            mood="night",
            fog_density=0.15,
            narration=(
                f"Napaluhod si {elder_name} at ipinagtapat ang buong katotohanan: "
                "'Ginawa namin ang patakaran hindi para saktan kayo—kundi para hindi tayo matunton ng tunay na halimaw sa labas ng bayan!'"
            ),
            camera=CameraConfig(shot="closeup_reaction", target_character="elder", distance=5.6, height=2.6, shake=0.1),
            characters=[
                SceneCharacterState(id="elder", position=(0.0, 0.0, 0.6), rotation_y=0, expression="scared", action="kneel", look_at="camera", emote="sweat", speaking=True),
            ],
            props=[],
            sfx=["riser", "heartbeat"],
            transition="cross_dissolve",
        ),

        # === ACT 6: ROOFTOP CLIMAX & VIEWER HOOK ===
        SceneConfig(
            id="s19_rooftop_awakening",
            beat="climax",
            location="rooftop",
            duration=9.2,
            mood=theme["alert_mood"],
            streetlight_color=theme["climax_light"],
            fog_density=0.42,
            sky_anomaly=theme["sky_anomaly"],
            narration=(
                f"Pag-akyat nila sa bubong, nakita nilang napapalibutan na ng dambuhalang liwanag ang buong {town_name}! "
                f"At tanging ang susing hawak ni {lead_name} ang makakapagligtas sa kanila!"
            ),
            camera=CameraConfig(shot="low_angle_sky", target_character="lead", distance=8.8, height=2.2, shake=0.38),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.8), rotation_y=180, expression="angry", action="point_up", look_at="sky", emote="shock"),
                SceneCharacterState(id="friend", position=(-2.2, 0.0, 1.5), rotation_y=165, expression="panic", action="step_back", look_at="sky", emote="sweat"),
                SceneCharacterState(id="kid", position=(2.0, 0.0, 1.6), rotation_y=-165, expression="scared", action="look_up", look_at="sky"),
            ],
            props=[SceneProp(type="glowing_key", position=(0.0, 0.6, -0.8), scale=1.1)],
            sfx=["thunder", "vine_boom"],
            transition="flash",
        ),
        SceneConfig(
            id="s20_cliffhanger_outro",
            beat="outro",
            location="rooftop",
            duration=9.5,
            mood=theme["dusk_mood"],
            fog_density=0.22,
            narration=(
                f"Ngayon, nakasalalay kay {lead_name} ang kapalaran ng buong {town_name}! "
                "Kung ikaw ang nasa lugar niya, isasara mo ba muli ang bayan o lalaban ka? I-comment mo sa baba at abangan ang Part 2!"
            ),
            camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=5.4, height=2.6, shake=0.0),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.4), rotation_y=0, start_expression="shocked", expression="suspicious", reaction_at=0.35, action="idle", look_at="camera"),
            ],
            props=[SceneProp(type="spotlight", position=(0.0, 0.0, 0.4), scale=1.2, color=theme["climax_light"])],
            sfx=["gasp_sting", "chime"],
            transition="fade",
        ),
    ]

    if 0 < target_duration <= 45:
        scenes = [scenes[0], scenes[3], scenes[13], scenes[19]]
    elif 45 < target_duration <= 105:
        scenes = [scenes[0], scenes[3], scenes[5], scenes[8], scenes[11], scenes[13], scenes[16], scenes[19]]

    # Intelligent film-direction pass: restrained acting, dialogue-accurate lip movement,
    # clean cuts within the same location, and smooth dissolves across location changes.
    prev_loc = None
    for idx, sc in enumerate(scenes):
        has_quote = "'" in sc.narration or '"' in sc.narration
        speaker_assigned = False
        for ch in sc.characters:
            ch.emote = "none"
            if not has_quote:
                ch.speaking = False
            elif ch.speaking:
                if speaker_assigned:
                    ch.speaking = False
                else:
                    speaker_assigned = True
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
        bgm_mood=theme["bgm_mood"],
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
        default="fil-PH-AngeloNeural",
        help="Filipino TTS voice (default: fil-PH-AngeloNeural).",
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
