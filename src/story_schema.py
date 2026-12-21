"""Storyboard schema and validation for Tagalog 3D Story Videos."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator


SpeciesType = Literal[
    "human",
    "giant",
    "monster",
    "robot",
    "alien",
    "ghost",
    "shadow",
    "angel",
    "demon",
    "knight",
    "zombie",
]
SuperpowerType = Literal[
    "none",
    "lightning",
    "fire",
    "telekinesis",
    "energy_beam",
    "flight",
    "ice",
    "shadow_aura",
    "golden_aura",
    "time_freeze",
    "shield_dome",
]
VisualStyleType = Literal[
    "retro_horror_3d",
    "cinematic_blocks",
    "stickman_v2",
    "stickman_v3",
    "cinematic_craft",
    "amber_noir_2d",
]
MoodType = Literal["day", "sunset", "night", "eerie", "storm", "red_alert", "warm_indoor"]
LocationType = Literal[
    "main_street",
    "town_plaza",
    "house_interior",
    "dark_alley",
    "rooftop",
    "control_room",
    "underground_vault",
    "park_bridge",
    "school_classroom",
    "night_market",
    "harbor_pier",
    "forest_shrine",
    "cutaway_underground",
    "underwater_dome",
    "luxury_mansion",
    "vault_corridor",
    "monitor_command",
    "abandoned_station",
]
TransitionType = Literal[
    "cut",
    "cross_dissolve",
    "whip_pan",
    "zoom_through",
    "wipe_diagonal",
    "iris_open",
    "flash",
    "fade",
]
ExpressionType = Literal[
    "neutral",
    "happy",
    "laugh",
    "curious",
    "talking",
    "shocked",
    "scared",
    "panic",
    "suspicious",
    "angry",
    "whisper",
]
ActionType = Literal[
    "idle",
    "walk",
    "walk_and_stop",
    "talking_walk",
    "run",
    "sprint_camera",
    "talk",
    "warn",
    "startle_jump",
    "step_back",
    "peek",
    "peek_counter",
    "crouch_hide",
    "lie_down",
    "sit",
    "kneel",
    "bow_kneel",
    "touch_door",
    "type_console",
    "stare_freeze",
    "film_phone",
    "facepalm",
    "point_cheer",
    "eat_lunch",
    "mic_drop",
    "knock_door",
    "inspect",
    "celebrate",
    "look_up",
    "point_up",
    "cover_mouth",
    "wave",
    "shiver",
    "freeze",
    "head_turn",
    "power_charge",
    "cast_beam",
    "levitate_cast",
    "hero_fly",
    "ground_slam",
    "sword_slash",
    "teleport_blink",
    "summon_shield",
    "dash_punch_combo",
    "aerial_clash",
    "power_throw",
    "guard_counter",
    "villain_barrage",
    "hit_knockback",
]
EmoteType = Literal[
    "none", "shock", "question", "sweat", "chat", "silence", "angry", "heart", "cry"
]
ShotType = Literal[
    "wide_establishing",
    "drone_dive",
    "dutch_overhead",
    "back_to_front_hero",
    "front_chase_pullback",
    "elevator_descend",
    "corridor_push",
    "screen_tilt_reveal",
    "crowd_part_track",
    "push_in",
    "pull_out",
    "orbit",
    "over_shoulder",
    "closeup_reaction",
    "low_angle_sky",
    "high_angle_town",
    "dolly_track",
    "dramatic_tilt_up",
    "two_shot_interaction",
    "fight_orbit",
]
SfxType = Literal[
    "whoosh",
    "vine_boom",
    "heartbeat",
    "siren_beep",
    "gasp_sting",
    "thunder",
    "chime",
    "riser",
    "clock_toll",
    "footsteps",
    "vault_open",
    "typing_clicks",
    "red_klaxon",
    "countdown_beep",
]
SkyAnomalyType = Literal[
    "none", "giant_eye", "red_moon", "purple_rift", "falling_stars", "storm_flash"
]
PropType = Literal[
    "clock_tower",
    "sky_eye",
    "sky_rift",
    "red_signal_beam",
    "gold_tower",
    "tiny_shack",
    "warning_sign",
    "glowing_shadow",
    "speech_bubble_x",
    "street_car",
    "spotlight",
    "glowing_key",
    "telescope",
    "treasure_chest",
    "livestream_rig",
    "carinderia_stall",
    "office_counter",
    "viral_billboard",
]


class TownConfig(BaseModel):
    seed: int = Field(default=42, ge=0)
    biome: Literal[
        "auto",
        "mountain_valley",
        "coastal_bay",
        "metro_city",
        "heritage_pueblo",
        "forest_barrio",
    ] = "auto"
    house_style: Literal[
        "colorful_suburb", "tiered_wealth", "dense_street", "quiet_barrio"
    ] = "colorful_suburb"
    house_height_mode: Literal["uniform", "varied", "tiered_extreme"] = "varied"
    road_layout: Literal["main_street", "crossroads", "plaza"] = "main_street"
    streetlight_color: str = "#ffd98a"
    has_cars: bool = True
    has_trees: bool = True
    palette: list[str] = Field(
        default_factory=lambda: [
            "#e76f51",
            "#2a9d8f",
            "#e9c46a",
            "#f4a261",
            "#457b9d",
            "#8d99ae",
            "#6d597a",
            "#52b788",
        ]
    )


class CharacterConfig(BaseModel):
    id: str
    name: str
    species: SpeciesType = "human"
    gender: Literal["male", "female"] = "male"
    shirt_color: str = "#3a86ff"
    pants_color: str = "#2b2d42"
    accent_color: str = "#ffffff"
    skin_color: str = "#f1c27d"
    hair_color: str = "#1d1d1f"
    hair_style: Literal[
        "short",
        "spiky",
        "long",
        "cap",
        "beanie",
        "crown",
        "bun",
        "ponytail",
        "curly",
        "straw_hat",
        "twin_buns",
        "bob",
        "side_part",
        "beret",
        "bandana",
        "none",
    ] = "short"
    outfit: Literal[
        "casual", "jacket", "uniform", "hoodie", "dress", "apron", "vest", "suit", "labcoat", "tattered", "superhero", "mage", "jersey"
    ] = "casual"
    accessory: Literal["none", "backpack", "scarf", "badge", "backpack_scarf", "satchel"] = "none"
    prop_item: Optional[str] = None
    superpower: SuperpowerType = "none"
    power_color: Optional[str] = None
    cape: bool = False
    facial_hair: Literal["none", "mustache", "beard"] = "none"
    glasses: bool = False
    is_zombie: bool = False
    scale: float = Field(default=1.0, ge=0.5, le=4.0)


class SceneCharacterState(BaseModel):
    id: str
    position: tuple[float, float, float] = (0.0, 0.0, 0.0)
    rotation_y: float = 0.0
    expression: ExpressionType = "neutral"
    start_expression: Optional[ExpressionType] = None
    reaction_at: float = Field(default=0.28, ge=0.0, le=0.95)
    action: ActionType = "idle"
    move_to: Optional[tuple[float, float, float]] = None
    look_at: Optional[str] = None
    emote: EmoteType = "none"
    speaking: bool = False
    speech_window: Optional[tuple[float, float]] = None  # (start_ratio, end_ratio) for exact lip-sync
    power_active: bool = False
    power_override: Optional[SuperpowerType] = None


class SceneProp(BaseModel):
    type: PropType
    position: tuple[float, float, float] = (0.0, 0.0, 0.0)
    scale: float = Field(default=1.0, ge=0.2, le=5.0)
    color: Optional[str] = None
    label: Optional[str] = None


class CameraConfig(BaseModel):
    shot: ShotType = "wide_establishing"
    auto_subcuts: bool = True
    target: tuple[float, float, float] = (0.0, 2.2, 0.0)
    target_character: Optional[str] = None
    secondary_character: Optional[str] = None
    distance: float = Field(default=16.0, ge=3.0, le=60.0)
    height: float = Field(default=7.0, ge=0.8, le=45.0)
    shake: float = Field(default=0.0, ge=0.0, le=1.0)


class SceneConfig(BaseModel):
    id: str
    beat: Literal[
        "hook",
        "normal_life",
        "lore",
        "temptation",
        "escalation",
        "chase",
        "climax",
        "outro",
    ] = "normal_life"
    location: LocationType = "main_street"
    duration: float = Field(default=8.0, ge=1.5, le=35.0)
    mood: MoodType = "day"
    streetlight_color: Optional[str] = None
    fog_density: float = Field(default=0.0, ge=0.0, le=1.0)
    sky_anomaly: SkyAnomalyType = "none"
    narration: str = Field(..., min_length=3)
    caption_override: Optional[str] = None
    camera: CameraConfig = Field(default_factory=CameraConfig)
    characters: list[SceneCharacterState] = Field(default_factory=list)
    props: list[SceneProp] = Field(default_factory=list)
    sfx: list[SfxType] = Field(default_factory=list)
    transition: TransitionType = "cross_dissolve"
    screen_text: Optional[str] = None
    screen_alert: bool = False
    door_open: bool = False
    vault_label: Optional[str] = None
    board_label: Optional[str] = None
    voice_audio_path: Optional[str] = None
    crowd_mode: Literal[
        "none",
        "civilians_run",
        "townsfolk_cheer",
        "zombies_chase",
        "zombies_stare",
        "zombies_bow",
        "townsfolk_stare",
        "townsfolk_bow",
        "shadows_chase",
        "shadows_stare",
        "shadows_bow",
    ] = "none"


class StoryConfig(BaseModel):
    slug: str = Field(..., min_length=2)
    title: str
    rule: str
    language: Literal["tl", "en"] = "tl"
    story_kind: Literal["daily_life", "mystery", "scary", "explainer"] = "mystery"
    aspect_format: Literal["9:16", "3:4", "16:9"] = "9:16"
    voice: str = "creatory-free-tl-male"
    voice_rate: str = "+2%"
    voice_speed: float = Field(default=1.0, ge=0.8, le=1.4)
    trim_pauses: bool = True
    music_db: float = Field(default=0.0, ge=-18.0, le=6.0)
    custom_voice_audio: Optional[str] = None
    custom_lead_id: Optional[str] = None
    bgm_mood: Literal["mysterious", "tense", "quirky", "eerie"] = "mysterious"
    visual_style: VisualStyleType = "cinematic_blocks"
    target_duration: float = Field(default=120.0, ge=0.0, le=600.0)
    fps: int = Field(default=30, ge=24, le=60)
    width: int = 1080
    height: int = 1920
    town: TownConfig = Field(default_factory=TownConfig)
    cast: list[CharacterConfig] = Field(..., min_length=1)
    scenes: list[SceneConfig] = Field(..., min_length=3)
    post_caption: Optional[str] = None
    caption_settings: Optional[dict[str, Any]] = None
    watermark_settings: Optional[dict[str, Any]] = None
    research_brief: Optional[dict[str, Any]] = None

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str) -> str:
        cleaned = "".join(c if (c.isalnum() or c in "_-") else "_" for c in v.strip().lower())
        return cleaned.strip("_") or "tagalog_story"


def load_story(path: str | Path) -> StoryConfig:
    """Load and validate a storyboard JSON file."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return StoryConfig.model_validate(data)


def save_story(story: StoryConfig, path: str | Path) -> Path:
    """Save a validated StoryConfig to formatted JSON."""
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(story.model_dump(mode="json"), indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    return out
