"""Build the 3 bespoke 20-scene (3-minute) multi-location Tagalog preset stories."""

from pathlib import Path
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


def cs(id, pos=(0, 0, 0), rot=0, expr="neutral", start_expr=None, react=0.25, act="idle", move=None, look=None, emote="none", speak=False):
    return SceneCharacterState(
        id=id,
        position=pos,
        rotation_y=rot,
        expression=expr,
        start_expression=start_expr,
        reaction_at=react,
        action=act,
        move_to=move,
        look_at=look,
        emote=emote,
        speaking=speak,
    )


def build_story_01() -> StoryConfig:
    # Town 1: San Roque — Mountain Valley Town (snowy/misty peaks, pine trees, warm stucco)
    cast = [
        CharacterConfig(id="miguel", name="Miguel", shirt_color="#2563eb", pants_color="#1d3557", skin_color="#e8b88a", hair_color="#1b1b1e", hair_style="spiky"),
        CharacterConfig(id="aling_nena", name="Aling Nena", shirt_color="#dc2626", pants_color="#2b2d42", skin_color="#f1c27d", hair_color="#3d2314", hair_style="bun", glasses=True),
        CharacterConfig(id="paolo", name="Paolo", shirt_color="#059669", pants_color="#343a40", skin_color="#d9a06c", hair_color="#222222", hair_style="cap"),
        CharacterConfig(id="tala", name="Tala", shirt_color="#f59e0b", pants_color="#3d5a80", skin_color="#f1c27d", hair_color="#27140d", hair_style="ponytail", scale=0.80),
    ]
    scenes = [
        SceneConfig(
            id="s01_cold_open", beat="hook", location="dark_alley", duration=8.0, mood="eerie", streetlight_color="#ef4444", fog_density=0.42, transition="cut",
            narration="'Huwag kang titingala, Tala—nasa tapat na natin ang pulang sinag!' pabulong na babala ni Miguel habang nakayuko sila sa madilim na eskinita.",
            camera=CameraConfig(shot="two_shot_interaction", target_character="miguel", secondary_character="tala", distance=7.8, height=3.1, shake=0.22),
            characters=[cs("miguel", (-1.1, 0, -1.2), 75, "panic", act="crouch_hide", look="tala", speak=True), cs("tala", (1.0, 0, -1.3), -75, "panic", act="cover_mouth", look="miguel")],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, -4.5), scale=1.2, color="#ef4444")], sfx=["heartbeat", "riser"],
        ),
        SceneConfig(
            id="s02_flashback_plaza_rule", beat="hook", location="town_plaza", duration=8.6, mood="sunset", fog_density=0.12, transition="fade",
            narration="Dalawampu't apat na oras bago mangyari ito... sa bayan ng San Roque, bawal na bawal tumingala sa langit pagkatapos ng alas-sais ng gabi.",
            camera=CameraConfig(shot="wide_establishing", target=(0, 2.8, -1.5), distance=20.5, height=9.8),
            characters=[cs("miguel", (0, 0, 2.8), 180, "curious", act="walk_and_stop", move=(0, 0, -0.8), look="aling_nena"), cs("aling_nena", (-2.9, 0, 0.2), 75, "scared", act="idle", look="miguel"), cs("paolo", (3.4, 0, 0.8), -85, "suspicious", act="idle", look="miguel")],
            props=[SceneProp(type="clock_tower", position=(0, 0, -10.5), scale=1.05, label="6:00 PM")], sfx=["clock_toll", "whoosh"],
        ),
        SceneConfig(
            id="s03_street_curfew_prep", beat="normal_life", location="main_street", duration=8.5, mood="sunset", fog_density=0.14, transition="cross_dissolve",
            narration="Pero kapag sumapit na ang alas-singko y medya sa pangunahing kalsada, nagsisimula nang kabahan ang mga residente at nakatitig na lang sa semento.",
            camera=CameraConfig(shot="dolly_track", target_character="paolo", distance=9.5, height=3.8),
            characters=[cs("paolo", (-1.0, 0, 3.2), 180, "scared", act="walk", move=(-1.0, 0, -2.5)), cs("aling_nena", (2.6, 0, 1.8), 180, "scared", act="walk", move=(2.6, 0, -3.0))],
            props=[SceneProp(type="warning_sign", position=(3.8, 0, -1.8), scale=1.0, label="WAG TINGALA")], sfx=["footsteps"],
        ),
        SceneConfig(
            id="s04_home_warning", beat="normal_life", location="house_interior", duration=8.8, mood="warm_indoor", fog_density=0.05, transition="wipe_diagonal",
            narration="Sa loob ng kanilang tahanan, mahigpit na nagpaalala si Aling Nena. 'Miguel, isara mo ang mga kurtina! Huwag mong gagayahin ang nangyari sa tatay mo noon!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="aling_nena", secondary_character="miguel", distance=8.2, height=3.4),
            characters=[cs("aling_nena", (1.4, 0, 1.0), -75, "angry", act="warn", look="miguel", emote="shock", speak=True), cs("miguel", (-1.4, 0, 1.0), 75, "suspicious", "neutral", 0.35, "idle", look="aling_nena"), cs("tala", (-4.2, 0, -3.8), 20, "scared", act="sit", look="aling_nena")],
            props=[], sfx=["whoosh"],
        ),
        SceneConfig(
            id="s05_rooftop_telescope", beat="lore", location="rooftop", duration=9.0, mood="sunset", fog_density=0.16, transition="zoom_through",
            narration="Umakyat nang palihim si Miguel sa bubong kung saan naiwan ang lumang teleskopyo ng kanyang ama na biglang naglaho limang taon na ang nakararaan.",
            camera=CameraConfig(shot="push_in", target_character="miguel", distance=8.5, height=3.4),
            characters=[cs("miguel", (0, 0, 0.6), 175, "curious", act="inspect", look="prop", emote="question")],
            props=[SceneProp(type="telescope", position=(0, 0, -1.6), scale=1.15)], sfx=["riser"],
        ),
        SceneConfig(
            id="s06_rooftop_hum", beat="lore", location="rooftop", duration=8.8, mood="sunset", fog_density=0.2, transition="cross_dissolve",
            narration="Mula sa tuktok ng gusali, napansin ni Miguel na tuwing papalubog ang araw sa likod ng kabundukan, may mahinang ugong ng makina sa ibabaw ng mga ulap!",
            camera=CameraConfig(shot="over_shoulder", target_character="miguel", distance=8.4, height=3.5),
            characters=[cs("miguel", (-0.8, 0, 0.8), 180, "curious", act="head_turn", look="sky", emote="question"), cs("paolo", (1.8, 0, 1.0), -80, "suspicious", act="talk", look="miguel", speak=True)],
            props=[SceneProp(type="telescope", position=(-0.8, 0, -1.5), scale=1.1)], sfx=["heartbeat"],
        ),
        SceneConfig(
            id="s07_bridge_sister_promise", beat="lore", location="park_bridge", duration=8.6, mood="sunset", fog_density=0.22, transition="whip_pan",
            narration="Bumaba agad si Miguel sa tulay para sunduin ang kapatid niyang si Tala. 'Halika na Tala, kailangan na nating makauwi bago tumunog ang kampana!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="miguel", secondary_character="tala", distance=8.2, height=3.3),
            characters=[cs("miguel", (-1.1, 0, 0.8), 75, "happy", act="talking_walk", move=(-1.1, 0, 2.2), look="tala", emote="chat", speak=True), cs("tala", (1.1, 0, 0.8), -75, "happy", act="walk", move=(1.1, 0, 2.2), look="miguel")],
            props=[], sfx=["footsteps"],
        ),
        SceneConfig(
            id="s08_street_five_fifty_nine", beat="temptation", location="main_street", duration=8.6, mood="sunset", fog_density=0.26, transition="whip_pan",
            narration="Eksaktong alas-singko singkwenta'y nuwebe! Nagtakbuhan ang lahat papasok sa mga bahay habang nagmamadaling tinatawid nina Miguel at Tala ang kalsada!",
            camera=CameraConfig(shot="wide_establishing", target=(0, 2.6, -2.0), distance=19.0, height=8.8),
            characters=[cs("aling_nena", (-3.2, 0, 2.0), 180, "panic", act="run", move=(-4.8, 0, -5.5)), cs("paolo", (3.2, 0, 1.5), 180, "panic", act="run", move=(4.8, 0, -5.0)), cs("miguel", (-0.6, 0, 2.8), 180, "scared", act="run", move=(-0.6, 0, -1.2)), cs("tala", (0.8, 0, 3.0), 180, "scared", act="run", move=(0.8, 0, -1.0))],
            props=[], sfx=["footsteps", "clock_toll"],
        ),
        SceneConfig(
            id="s09_plaza_tala_falls", beat="temptation", location="town_plaza", duration=8.8, mood="night", fog_density=0.32, transition="cross_dissolve",
            narration="Pagdaan nila sa plasa, natalisod si Tala sa batuhan malapit sa fountain! Napaluhod siya sa sahig habang umiiyak sa matinding takot!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="tala", secondary_character="miguel", distance=8.0, height=3.3, shake=0.15),
            characters=[cs("tala", (1.0, 0, 1.0), -80, "panic", "happy", 0.18, "kneel", look="miguel", emote="sweat"), cs("miguel", (-1.2, 0, 1.0), 80, "shocked", "neutral", 0.2, "startle_jump", look="tala", emote="shock")],
            props=[], sfx=["gasp_sting", "heartbeat"],
        ),
        SceneConfig(
            id="s10_plaza_bell_six", beat="temptation", location="town_plaza", duration=8.8, mood="night", fog_density=0.38, transition="flash",
            narration="Bago pa sila makatayo, kumalembang nang malakas ang kampana sa plasa! Alas-sais na ng gabi, at namatay ang lahat ng ilaw sa paligid!",
            camera=CameraConfig(shot="dramatic_tilt_up", target=(0, 2.5, -5.0), distance=12.0, height=3.0, shake=0.22),
            characters=[cs("miguel", (-0.8, 0, 1.5), 180, "scared", act="cover_mouth", look="prop"), cs("tala", (0.8, 0, 1.5), 180, "panic", act="kneel", emote="silence")],
            props=[SceneProp(type="clock_tower", position=(0, 0, -9.5), scale=1.1, label="6:00 PM")], sfx=["clock_toll", "riser"],
        ),
        SceneConfig(
            id="s11_whisper_from_sky", beat="temptation", location="town_plaza", duration=9.0, mood="eerie", streetlight_color="#c084fc", fog_density=0.42, transition="cross_dissolve",
            narration="Mahigpit na niyakap ni Miguel si Tala habang nakayuko. Ngunit mula sa langit, isang pamilyar na tinig ang bumulong: 'Miguel... anak, tingnan mo ako...'",
            camera=CameraConfig(shot="push_in", target_character="miguel", distance=7.6, height=2.9, shake=0.18),
            characters=[cs("miguel", (-0.5, 0, 1.0), 0, "shocked", "scared", 0.3, "kneel", look="camera", emote="question"), cs("tala", (0.9, 0, 1.2), -60, "panic", act="freeze", look="miguel")],
            props=[SceneProp(type="spotlight", position=(-0.5, 0, 1.0), scale=1.15, color="#c084fc")], sfx=["heartbeat", "riser"],
        ),
        SceneConfig(
            id="s12_miguel_looks_up", beat="escalation", location="town_plaza", duration=8.8, mood="eerie", streetlight_color="#c084fc", fog_density=0.45, sky_anomaly="giant_eye", transition="flash",
            narration="Boses iyon ng nawawala niyang ama! Hindi na napigilan ni Miguel ang sarili—dahan-dahan niyang iniangat ang kanyang mukha patungo sa kalangitan!",
            camera=CameraConfig(shot="low_angle_sky", target_character="miguel", distance=9.2, height=2.1, shake=0.28),
            characters=[cs("miguel", (0, 0, 1.0), 180, "shocked", "curious", 0.25, "look_up", look="sky", emote="shock")],
            props=[SceneProp(type="spotlight", position=(0, 0, 1.0), scale=1.2, color="#ef4444")], sfx=["riser", "vine_boom"],
        ),
        SceneConfig(
            id="s13_giant_eye_shock", beat="escalation", location="town_plaza", duration=9.0, mood="eerie", streetlight_color="#ef4444", fog_density=0.5, sky_anomaly="giant_eye", transition="zoom_through",
            narration="Nanlaki ang mga mata ni Miguel! Sa gitna ng lilang ulap, isang dambuhalang matang gawa sa liwanag ang kumurap at tumutok mismo sa kanya!",
            camera=CameraConfig(shot="closeup_reaction", target_character="miguel", distance=5.3, height=2.6, shake=0.42),
            characters=[cs("miguel", (0, 0, 0.4), 0, "panic", "shocked", 0.2, "startle_jump", look="camera", emote="shock")],
            props=[SceneProp(type="spotlight", position=(0, 0, 0), scale=1.3, color="#ef4444")], sfx=["vine_boom", "gasp_sting"],
        ),
        SceneConfig(
            id="s14_street_beam_chase", beat="escalation", location="main_street", duration=8.8, mood="eerie", streetlight_color="#ef4444", fog_density=0.5, sky_anomaly="giant_eye", transition="whip_pan",
            narration="Bumagsak ang pulang sinag sa kalsada! Binuhat ni Miguel si Tala at tumakbo sila nang buong bilis habang hinahabol sila ng liwanag mula sa langit!",
            camera=CameraConfig(shot="dolly_track", target_character="miguel", distance=8.6, height=3.5, shake=0.34),
            characters=[cs("miguel", (-0.6, 0, 3.0), 180, "panic", act="run", move=(-0.6, 0, -3.5), emote="sweat"), cs("tala", (0.8, 0, 3.2), 180, "panic", act="run", move=(0.8, 0, -3.2))],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, 0.5), scale=1.25, color="#ef4444")], sfx=["siren_beep", "footsteps"],
        ),
        SceneConfig(
            id="s15_mirror_loophole", beat="chase", location="dark_alley", duration=9.2, mood="eerie", streetlight_color="#ef4444", fog_density=0.45, transition="cross_dissolve",
            narration="Doon ginamit ni Miguel ang matalinong paraan! 'Kung bawal tumingala, titingnan ko ang langit sa repleksyon ng basag na salamin at tubig sa lupa!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="miguel", secondary_character="paolo", distance=8.2, height=3.3),
            characters=[cs("miguel", (-1.2, 0, -1.2), 75, "suspicious", act="inspect", look="paolo", speak=True), cs("paolo", (1.4, 0, -1.2), -75, "shocked", act="crouch_hide", look="miguel"), cs("tala", (-0.2, 0, -2.4), 20, "scared", act="crouch_hide")],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, -4.5), scale=1.2, color="#ef4444")], sfx=["heartbeat", "chime"],
        ),
        SceneConfig(
            id="s16_control_room_discovery", beat="chase", location="control_room", duration=9.2, mood="night", fog_density=0.2, transition="iris_open",
            narration="Sa dulo ng eskinita, nabuksan nila ang isang tagong pinto patungo sa lihim na silid ng mga monitor! Nakita nila roon ang mapa ng buong San Roque!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="miguel", secondary_character="paolo", distance=8.6, height=3.5),
            characters=[cs("miguel", (-1.3, 0, 1.0), 75, "shocked", act="inspect", look="paolo", emote="shock", speak=True), cs("paolo", (1.4, 0, 1.0), -75, "shocked", "scared", 0.3, "startle_jump", look="miguel", emote="question")],
            props=[], sfx=["riser", "chime"],
        ),
        SceneConfig(
            id="s17_aling_nena_confession", beat="chase", location="control_room", duration=9.4, mood="night", fog_density=0.18, transition="cross_dissolve",
            narration="Pumasok si Aling Nena sa silid at umiiyak na umamin: 'Hindi halimaw ang nasa itaas, Miguel... nasa loob tayo ng isang higanteng simboryo at eksperimento!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="aling_nena", secondary_character="miguel", distance=8.6, height=3.5),
            characters=[cs("aling_nena", (1.5, 0, 0.8), -80, "scared", act="talk", look="miguel", emote="sweat", speak=True), cs("miguel", (-1.4, 0, 0.8), 80, "shocked", act="point_up", look="aling_nena", emote="shock"), cs("tala", (0, 0, 2.0), 180, "scared", act="shiver", look="aling_nena")],
            props=[], sfx=["vine_boom", "heartbeat"],
        ),
        SceneConfig(
            id="s18_truth_about_father", beat="climax", location="control_room", duration=9.2, mood="night", fog_density=0.16, transition="zoom_through",
            narration="'Tuwing alas-sais binubuksan ng mga tagalabas ang bubong para magmasid! Ang tatay mo ay hindi namatay—nakahanap siya ng daan palabas at hinihintay kayo!'",
            camera=CameraConfig(shot="closeup_reaction", target_character="aling_nena", distance=5.5, height=2.6, shake=0.12),
            characters=[cs("aling_nena", (0, 0, 0.5), 0, "panic", act="talk", look="camera", emote="shock", speak=True)],
            props=[], sfx=["gasp_sting"],
        ),
        SceneConfig(
            id="s19_rooftop_key_drop", beat="climax", location="rooftop", duration=9.2, mood="eerie", streetlight_color="#38bdf8", fog_density=0.35, sky_anomaly="purple_rift", transition="flash",
            narration="Pag-akyat nila sa bubong, nagkulay-asul ang kalangitan! Mula sa siwang sa ulap, bumagsak sa harap ni Miguel ang kumikinang na susi na may pangalan ng ama niya!",
            camera=CameraConfig(shot="low_angle_sky", target_character="miguel", distance=8.8, height=2.2, shake=0.3),
            characters=[cs("miguel", (0, 0, 0.8), 180, "shocked", "curious", 0.25, "point_up", look="sky", emote="heart"), cs("paolo", (2.2, 0, 1.5), -160, "shocked", act="look_up", look="sky"), cs("tala", (-2.0, 0, 1.5), 160, "happy", act="wave", look="sky")],
            props=[SceneProp(type="glowing_key", position=(0, 0.4, -0.8), scale=1.15), SceneProp(type="spotlight", position=(0, 0, 0.8), scale=1.25, color="#38bdf8")], sfx=["chime", "thunder"],
        ),
        SceneConfig(
            id="s20_outro_hook", beat="outro", location="rooftop", duration=9.5, mood="sunset", fog_density=0.18, transition="fade",
            narration="Ngayon, hawak na ni Miguel ang susi palabas ng San Roque! Kung ikaw si Miguel, bubuksan mo ba ang langit bukas ng alas-sais? I-comment mo at abangan ang Part 2!",
            camera=CameraConfig(shot="closeup_reaction", target_character="miguel", distance=5.4, height=2.6, shake=0.0),
            characters=[cs("miguel", (0, 0, 0.4), 0, "suspicious", "shocked", 0.3, "idle", look="camera")],
            props=[SceneProp(type="glowing_key", position=(1.1, 0.8, 0.6), scale=0.85)], sfx=["vine_boom", "chime"],
        ),
    ]
    return StoryConfig(
        slug="story_01_bawal_tumingala",
        title="Sa Bayang Ito (San Roque): Bawal Tumingala Pagkatapos ng Alas-Sais",
        rule="bawal na bawal tumingala sa langit pagkatapos ng alas-sais ng gabi",
        voice="fil-PH-AngeloNeural",
        voice_rate="+4%",
        bgm_mood="eerie",
        target_duration=180.0,
        town=TownConfig(
            seed=101,
            biome="mountain_valley",
            house_style="colorful_suburb",
            house_height_mode="varied",
            streetlight_color="#ffd98a",
            palette=["#e76f51", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#52b788"],
        ),
        cast=cast,
        scenes=scenes,
    )


def build_story_02() -> StoryConfig:
    # Town 2: Villa Alta — Modern Metro Skyline & Skyscrapers vs Humble Kubo
    cast = [
        CharacterConfig(id="kiko", name="Kiko", shirt_color="#0d9488", pants_color="#334155", skin_color="#e0ac69", hair_color="#18181b", hair_style="straw_hat"),
        CharacterConfig(id="don_ramon", name="Don Ramon", shirt_color="#d97706", pants_color="#1e293b", skin_color="#f1c27d", hair_color="#475569", hair_style="short", glasses=True, scale=1.08),
        CharacterConfig(id="bea", name="Bea", shirt_color="#db2777", pants_color="#3b0764", skin_color="#f5d0a9", hair_color="#27140d", hair_style="ponytail"),
        CharacterConfig(id="lolo_pido", name="Lolo Pido", shirt_color="#4f46e5", pants_color="#1f2937", skin_color="#c68642", hair_color="#e5e7eb", hair_style="cap"),
    ]
    scenes = [
        SceneConfig(
            id="s01_metro_hook", beat="hook", location="main_street", duration=8.2, mood="day", fog_density=0.05, transition="cut",
            narration="Sa bayang ito ng Villa Alta, kung gaano ka kayaman, ganoon din kataas ang bahay mo! Bawat piso sa bangko mo, kusang nagpapataas sa gusali mo!",
            camera=CameraConfig(shot="wide_establishing", target=(0, 5.2, -3.5), distance=23.0, height=11.5),
            characters=[cs("don_ramon", (2.8, 0, 1.5), -35, "laugh", act="wave", look="bea", speak=True), cs("bea", (-2.8, 0, 1.2), 40, "happy", act="talk", look="don_ramon", emote="chat", speak=True), cs("kiko", (0, 0, 3.2), 180, "curious", act="look_up", look="prop")],
            props=[SceneProp(type="gold_tower", position=(0, 0, -13.0), scale=1.1, label="VIP 100F")], sfx=["chime", "whoosh"],
        ),
        SceneConfig(
            id="s02_plaza_contrast", beat="hook", location="town_plaza", duration=8.4, mood="day", fog_density=0.05, transition="whip_pan",
            narration="Kaya sa paligid ng plasa, nagtataasan ang makikintab na tore ng mga bilyonaryo, habang ang mahihirap ay nakatira sa maliliit na kubo sa gilid.",
            camera=CameraConfig(shot="high_angle_town", target=(0, 3.0, -2.0), distance=21.0, height=11.0),
            characters=[cs("kiko", (-1.5, 0, 2.5), 180, "neutral", act="walk_and_stop", move=(-1.5, 0, -1.5)), cs("lolo_pido", (2.2, 0, -1.0), -90, "happy", act="wave", look="kiko")],
            props=[SceneProp(type="gold_tower", position=(6.5, 0, -10.0), scale=0.95, label="BILYONARYO"), SceneProp(type="tiny_shack", position=(-4.5, 0, -2.0), scale=1.0)], sfx=["footsteps"],
        ),
        SceneConfig(
            id="s03_kiko_interior", beat="normal_life", location="house_interior", duration=8.6, mood="warm_indoor", fog_density=0.05, transition="wipe_diagonal",
            narration="Sa loob ng maliit ngunit malinis na bahay ni Kiko, masaya silang naghahapunan ni Lolo Pido kahit isang palapag lang ang kanilang bubong.",
            camera=CameraConfig(shot="two_shot_interaction", target_character="kiko", secondary_character="lolo_pido", distance=8.2, height=3.4),
            characters=[cs("kiko", (-1.3, 0, 1.0), 75, "happy", act="talk", look="lolo_pido", emote="chat", speak=True), cs("lolo_pido", (1.4, 0, 1.0), -75, "happy", act="talk", look="kiko", speak=True)],
            props=[], sfx=["chime"],
        ),
        SceneConfig(
            id="s04_don_ramon_mocks", beat="normal_life", location="main_street", duration=9.0, mood="day", fog_density=0.06, transition="whip_pan",
            narration="Pero tuwing dadaan sa tapat nila si Don Ramon, lagi silang hinahamak nito! 'Hoy Kiko! Baka liparin na ng hangin iyang maliit mong kubo!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="don_ramon", secondary_character="kiko", distance=9.0, height=3.6),
            characters=[cs("don_ramon", (1.6, 0, 1.4), -75, "laugh", act="talk", look="kiko", emote="chat", speak=True), cs("kiko", (-1.5, 0, 1.4), 75, "suspicious", "neutral", 0.35, "idle", look="don_ramon", emote="sweat"), cs("bea", (3.2, 0, 0.5), -90, "laugh", act="wave", look="kiko")],
            props=[SceneProp(type="tiny_shack", position=(-3.8, 0, -1.8), scale=1.0)], sfx=["whoosh"],
        ),
        SceneConfig(
            id="s05_bridge_lolo_wisdom", beat="lore", location="park_bridge", duration=9.0, mood="sunset", fog_density=0.12, transition="cross_dissolve",
            narration="Habang naglalakad sa tulay, ngumiti lang si Lolo Pido: 'Apo, hayaan mo silang magpataasan sa ulap. Ang tunay na yaman ay nasa lalim ng pundasyon.'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="lolo_pido", secondary_character="kiko", distance=8.6, height=3.5),
            characters=[cs("lolo_pido", (-1.2, 0, 0.8), 75, "happy", act="talk", look="kiko", speak=True), cs("kiko", (1.2, 0, 0.8), -75, "curious", act="head_turn", look="lolo_pido", emote="question")],
            props=[], sfx=["chime"],
        ),
        SceneConfig(
            id="s06_alley_foundation_cracks", beat="lore", location="dark_alley", duration=8.8, mood="sunset", fog_density=0.16, transition="wipe_diagonal",
            narration="Isang hapon sa eskinita sa likod ng gintong tore ni Don Ramon, nakita ni Kiko ang malalaking bitak sa mahinang pundasyon ng gusali!",
            camera=CameraConfig(shot="push_in", target_character="kiko", distance=8.5, height=3.4),
            characters=[cs("kiko", (0, 0, 1.0), 175, "shocked", "curious", 0.25, "inspect", look="prop", emote="shock")],
            props=[SceneProp(type="warning_sign", position=(0, 0, -3.8), scale=1.0, color="#ef4444", label="CRACKED!")], sfx=["riser"],
        ),
        SceneConfig(
            id="s07_plaza_warning_rejected", beat="lore", location="town_plaza", duration=9.0, mood="sunset", fog_density=0.18, transition="whip_pan",
            narration="Agad na nagbabala si Kiko sa plasa tungkol sa panganib ng pagguho, ngunit pinagtawanan lang siya ni Don Ramon at nagdagdag pa ng sampung palapag!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="kiko", secondary_character="don_ramon", distance=9.0, height=3.6),
            characters=[cs("kiko", (-1.5, 0, 1.2), 75, "scared", act="warn", look="don_ramon", emote="shock", speak=True), cs("don_ramon", (1.6, 0, 1.2), -75, "angry", act="talk", look="kiko", emote="angry", speak=True)],
            props=[], sfx=["vine_boom"],
        ),
        SceneConfig(
            id="s08_storm_approaches", beat="temptation", location="main_street", duration=8.6, mood="night", fog_density=0.28, transition="cross_dissolve",
            narration="Pagsapit ng gabi, dumilim ang buong kalangitan at humihip ang nakakabinging hangin. Isang dambuhalang bagyo ang tumama sa Villa Alta!",
            camera=CameraConfig(shot="low_angle_sky", target=(0, 3.0, -4.0), distance=14.0, height=2.5, shake=0.18),
            characters=[cs("bea", (-2.5, 0, 2.0), 180, "scared", act="run", move=(-4.2, 0, -4.5)), cs("lolo_pido", (2.0, 0, 1.5), 180, "scared", act="walk", move=(2.0, 0, -2.5))],
            props=[SceneProp(type="warning_sign", position=(3.5, 0, -1.5), scale=1.0, color="#ef4444", label="BAGYO!")], sfx=["thunder", "whoosh"],
        ),
        SceneConfig(
            id="s09_rooftop_arrogance", beat="temptation", location="rooftop", duration=8.6, mood="storm", fog_density=0.32, sky_anomaly="storm_flash", transition="zoom_through",
            narration="Sa tuktok ng kanyang mataas na bubong, nagtatawa pa si Don Ramon—hanggang sa biglang yumanig nang malakas ang kinatatayuan niya!",
            camera=CameraConfig(shot="orbit", target_character="don_ramon", distance=9.2, height=3.4, shake=0.28),
            characters=[cs("don_ramon", (0, 0, 0.6), 0, "panic", "laugh", 0.35, "startle_jump", look="camera", emote="shock")],
            props=[], sfx=["thunder", "vine_boom"],
        ),
        SceneConfig(
            id="s10_home_trapdoor", beat="temptation", location="house_interior", duration=8.8, mood="warm_indoor", fog_density=0.08, transition="wipe_diagonal",
            narration="Samantala sa loob ng bahay ni Kiko, iniangat niya ang alpombra sa sahig at binuksan ang isang lihim na bakal na pinto pababa sa malalim na bato!",
            camera=CameraConfig(shot="push_in", target_character="kiko", distance=7.8, height=3.2),
            characters=[cs("kiko", (-0.9, 0, 1.0), 55, "curious", act="inspect", look="lolo_pido", emote="question"), cs("lolo_pido", (1.3, 0, 1.0), -65, "happy", act="wave", look="kiko")],
            props=[SceneProp(type="glowing_key", position=(0, 0.3, 0.5), scale=0.85)], sfx=["clock_toll", "riser"],
        ),
        SceneConfig(
            id="s11_bea_knocks_door", beat="temptation", location="house_interior", duration=8.8, mood="warm_indoor", fog_density=0.1, transition="cross_dissolve",
            narration="Biglang kumatok nang malakas si Bea sa pinto ni Kiko, nanginginig at humihingi ng saklolo! 'Kiko, tulungan mo kami, guguho na ang tore ni Don Ramon!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="bea", secondary_character="kiko", distance=8.2, height=3.4, shake=0.18),
            characters=[cs("bea", (-2.2, 0, 1.0), 80, "panic", act="knock_door", look="kiko", emote="shock", speak=True), cs("kiko", (1.2, 0, 1.0), -80, "shocked", "neutral", 0.22, "startle_jump", look="bea", emote="shock")],
            props=[], sfx=["heartbeat", "thunder"],
        ),
        SceneConfig(
            id="s12_towers_sway_storm", beat="escalation", location="main_street", duration=9.0, mood="storm", fog_density=0.42, sky_anomaly="storm_flash", transition="flash",
            narration="Sa labas, humagupit ang matinding kidlat at hangin! Ang nagtataasang mansyon sa kalsada ay umuuga nang parang papel sa gitna ng unos!",
            camera=CameraConfig(shot="dramatic_tilt_up", target_character="don_ramon", distance=11.0, height=3.0, shake=0.42),
            characters=[cs("don_ramon", (1.5, 0, 1.5), 160, "panic", "shocked", 0.2, "startle_jump", look="prop", emote="shock")],
            props=[SceneProp(type="gold_tower", position=(0, 0, -11.0), scale=1.15, label="DANGER!")], sfx=["thunder", "vine_boom"],
        ),
        SceneConfig(
            id="s13_don_ramon_runs_alley", beat="escalation", location="dark_alley", duration=8.8, mood="storm", fog_density=0.44, sky_anomaly="storm_flash", transition="whip_pan",
            narration="Tumatakbong lumikas si Don Ramon sa basang eskinita habang bumabagsak ang mga pader ng mayayaman! Wala ni isang mansyon ang ligtas na matuluyan!",
            camera=CameraConfig(shot="dolly_track", target_character="don_ramon", distance=8.6, height=3.4, shake=0.35),
            characters=[cs("don_ramon", (0, 0, 3.0), 180, "panic", act="run", move=(0, 0, -3.2), emote="sweat")],
            props=[], sfx=["footsteps", "thunder"],
        ),
        SceneConfig(
            id="s14_kiko_rescues_rival", beat="escalation", location="main_street", duration=8.8, mood="storm", fog_density=0.4, sky_anomaly="storm_flash", transition="whip_pan",
            narration="Kahit minaliit siya nito noon, lumabas si Kiko sa ulan at inalalayan si Don Ramon papasok sa kanyang munting tahanan!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="kiko", secondary_character="don_ramon", distance=8.6, height=3.4, shake=0.25),
            characters=[cs("kiko", (-1.2, 0, 1.2), 75, "angry", act="warn", look="don_ramon", emote="shock", speak=True), cs("don_ramon", (1.5, 0, 1.2), -75, "panic", act="step_back", look="kiko", emote="sweat")],
            props=[SceneProp(type="tiny_shack", position=(-3.6, 0, -1.8), scale=1.05)], sfx=["heartbeat", "whoosh"],
        ),
        SceneConfig(
            id="s15_descending_stairs", beat="chase", location="house_interior", duration=8.8, mood="warm_indoor", fog_density=0.1, transition="wipe_diagonal",
            narration="Pagpasok sa kubo, pinababa sila ni Kiko sa tagong hagdanan sa ilalim ng sahig kung saan payapa at hindi naririnig ang bagyo!",
            camera=CameraConfig(shot="orbit", target=(0, 2.0, 0), distance=9.0, height=3.6),
            characters=[cs("don_ramon", (1.4, 0, 1.0), -70, "shocked", act="head_turn", look="kiko", emote="question"), cs("bea", (-1.6, 0, 1.2), 60, "curious", act="peek", look="kiko"), cs("kiko", (0, 0, -0.8), 0, "happy", act="wave", look="don_ramon")],
            props=[], sfx=["footsteps"],
        ),
        SceneConfig(
            id="s16_golden_vault_reveal", beat="chase", location="underground_vault", duration=9.4, mood="night", fog_density=0.14, transition="iris_open",
            narration="Nang marating nila ang ilalim ng lupa, nalaglag ang panga ni Don Ramon! Isang dambuhalang bulwagang puno ng ginto at sinaunang haligi ang tumambad sa kanila!",
            camera=CameraConfig(shot="closeup_reaction", target_character="don_ramon", distance=5.5, height=2.7, shake=0.18),
            characters=[cs("don_ramon", (0, 0, 0.6), 0, "shocked", "neutral", 0.18, "startle_jump", look="camera", emote="shock")],
            props=[SceneProp(type="treasure_chest", position=(0, 0, -2.5), scale=1.2)], sfx=["vine_boom", "chime"],
        ),
        SceneConfig(
            id="s17_vault_explanation", beat="chase", location="underground_vault", duration=9.4, mood="night", fog_density=0.12, transition="cross_dissolve",
            narration="Paliwanag ni Lolo Pido sa loob ng gintong silid: 'Kami ang tunay na nagtatag ng Villa Alta. Sa ilalim kami nagtayo para magsilbing matibay na silungan ng bayan!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="lolo_pido", secondary_character="don_ramon", distance=8.6, height=3.5),
            characters=[cs("lolo_pido", (-1.4, 0, 1.2), 75, "happy", act="talk", look="don_ramon", emote="chat", speak=True), cs("don_ramon", (1.5, 0, 1.2), -75, "scared", act="cover_mouth", look="lolo_pido", emote="sweat"), cs("kiko", (-2.8, 0, 1.8), 55, "happy", act="idle", look="don_ramon")],
            props=[SceneProp(type="treasure_chest", position=(0, 0, -3.2), scale=1.15)], sfx=["chime"],
        ),
        SceneConfig(
            id="s18_plaza_sunrise", beat="climax", location="town_plaza", duration=9.0, mood="sunset", fog_density=0.1, transition="fade",
            narration="Kinabukasan sa plasa, sumikat ang maaliwalas na araw. Gumuho ang mga palalong tore, ngunit ligtas ang lahat ng taong kinupkop ni Kiko!",
            camera=CameraConfig(shot="wide_establishing", target=(0, 2.8, -2.0), distance=19.5, height=9.2),
            characters=[cs("kiko", (-1.0, 0, 2.0), 40, "happy", act="wave", look="bea"), cs("bea", (1.2, 0, 2.0), -40, "happy", act="wave", look="kiko"), cs("don_ramon", (3.2, 0, 0.8), -90, "scared", act="idle", look="kiko")],
            props=[], sfx=["whoosh", "chime"],
        ),
        SceneConfig(
            id="s19_don_ramon_kneels", beat="climax", location="town_plaza", duration=9.0, mood="sunset", fog_density=0.08, transition="cross_dissolve",
            narration="Sa harap ng buong bayan, lumuhod si Don Ramon at humingi ng tawad kay Kiko. Natutunan niyang hindi nasusukat sa yabang ang tunay na halaga ng tao.",
            camera=CameraConfig(shot="two_shot_interaction", target_character="kiko", secondary_character="don_ramon", distance=8.4, height=3.4),
            characters=[cs("don_ramon", (1.4, 0, 1.2), -75, "whisper", act="kneel", look="kiko", emote="sweat", speak=True), cs("kiko", (-1.3, 0, 1.2), 75, "happy", act="wave", look="don_ramon", emote="heart")],
            props=[], sfx=["chime"],
        ),
        SceneConfig(
            id="s20_outro_hook", beat="outro", location="park_bridge", duration=9.5, mood="sunset", fog_density=0.08, transition="fade",
            narration="Hindi lahat ng mataas ay matatag, at hindi lahat ng simple ay mahirap! Kung ikaw ang papipiliin, tore sa ulap o palasyo sa ilalim? I-comment mo sa baba!",
            camera=CameraConfig(shot="closeup_reaction", target_character="kiko", distance=5.5, height=2.7, shake=0.06),
            characters=[cs("kiko", (0, 0, 0.5), 0, "laugh", "happy", 0.25, "celebrate", look="camera", emote="heart")],
            props=[SceneProp(type="spotlight", position=(0, 0, 0.5), scale=1.2, color="#facc15")], sfx=["vine_boom", "chime"],
        ),
    ]
    return StoryConfig(
        slug="story_02_taas_ng_bahay",
        title="Sa Bayang Ito (Villa Alta): Taas ng Bahay Mo, Sukatan ng Yaman Mo",
        rule="kung gaano ka kayaman, ganoon din kataas ang bahay mo",
        voice="fil-PH-BlessicaNeural",
        voice_rate="+4%",
        bgm_mood="quirky",
        target_duration=180.0,
        town=TownConfig(
            seed=202,
            biome="metro_city",
            house_style="tiered_wealth",
            house_height_mode="tiered_extreme",
            streetlight_color="#ffe066",
            palette=["#fbbf24", "#38bdf8", "#f472b6", "#34d399", "#a78bfa", "#fb7185"],
        ),
        cast=cast,
        scenes=scenes,
    )


def build_story_03() -> StoryConfig:
    # Town 3: Sta. Lucia — Coastal Heritage Town (Ocean & Lighthouse, Palm Trees, Pastel Villas)
    cast = [
        CharacterConfig(id="jayson", name="Jayson", shirt_color="#0891b2", pants_color="#1e293b", skin_color="#e8b88a", hair_color="#18181b", hair_style="curly"),
        CharacterConfig(id="trisha", name="Trisha", shirt_color="#e11d48", pants_color="#27272a", skin_color="#f1c27d", hair_color="#291810", hair_style="long"),
        CharacterConfig(id="kuya_dan", name="Kuya Dan", shirt_color="#ca8a04", pants_color="#1f2937", skin_color="#d9a06c", hair_color="#111827", hair_style="cap"),
        CharacterConfig(id="mayor_echo", name="Kapitan", shirt_color="#7c3aed", pants_color="#18181b", skin_color="#d4a373", hair_color="#e5e7eb", hair_style="short", glasses=True),
    ]
    scenes = [
        SceneConfig(
            id="s01_coastal_hook", beat="hook", location="main_street", duration=8.2, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.3, transition="cut",
            narration="Sa baybaying bayan ng Sta. Lucia, kapag nag-red ang ilaw sa poste, walang sinuman ang pwedeng magsalita! Kahit mahinang bulong, buhay mo ang kapalit!",
            camera=CameraConfig(shot="wide_establishing", target=(0, 2.8, -1.5), distance=19.5, height=9.2),
            characters=[cs("jayson", (-1.5, 0, 2.0), 25, "whisper", act="cover_mouth", look="trisha", emote="silence"), cs("trisha", (2.0, 0, 1.2), -35, "scared", act="cover_mouth", look="jayson", emote="sweat"), cs("kuya_dan", (-4.0, 0, -2.2), 80, "scared", act="freeze", look="jayson")],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, -5.0), scale=1.1, color="#ff1e1e"), SceneProp(type="warning_sign", position=(3.8, 0, -2.0), scale=1.0, color="#ef4444", label="TAHIMIK!")], sfx=["siren_beep", "whoosh"],
        ),
        SceneConfig(
            id="s02_plaza_fiesta_day", beat="hook", location="town_plaza", duration=8.4, mood="day", streetlight_color="#ffd98a", fog_density=0.05, transition="whip_pan",
            narration="Sa umaga sa plasa ng Sta. Lucia, masaya at maingay na nagkukwentuhan sina Jayson at Trisha sa ilalim ng makukulay na banderitas.",
            camera=CameraConfig(shot="two_shot_interaction", target_character="jayson", secondary_character="trisha", distance=9.0, height=3.7),
            characters=[cs("jayson", (-1.3, 0, 1.0), 75, "laugh", act="talk", look="trisha", emote="chat", speak=True), cs("trisha", (1.4, 0, 1.0), -75, "happy", act="talk", look="jayson", speak=True)],
            props=[], sfx=["chime"],
        ),
        SceneConfig(
            id="s03_park_bridge_walk", beat="normal_life", location="park_bridge", duration=8.6, mood="day", fog_density=0.06, transition="cross_dissolve",
            narration="Pero kahit sa tulay ng parke, laging alerto ang lahat dahil walang nakakaalam kung anong oras biglang magre-red ang mga poste!",
            camera=CameraConfig(shot="dolly_track", target_character="jayson", distance=9.2, height=3.7),
            characters=[cs("jayson", (-0.8, 0, 2.2), 180, "suspicious", act="talking_walk", move=(-0.8, 0, -2.0), look="trisha"), cs("trisha", (1.2, 0, 2.0), 180, "neutral", act="walk", move=(1.2, 0, -2.0))],
            props=[], sfx=["footsteps"],
        ),
        SceneConfig(
            id="s04_home_warning", beat="normal_life", location="house_interior", duration=9.0, mood="warm_indoor", fog_density=0.06, transition="wipe_diagonal",
            narration="Sa loob ng bahay, nagbabala si Kuya Dan: 'Noong nakaraang linggo, may tumunog na radyo sa kalsada... kinabukasan, tsinelas na lang ang naiwan!'",
            camera=CameraConfig(shot="two_shot_interaction", target_character="kuya_dan", secondary_character="jayson", distance=8.4, height=3.4),
            characters=[cs("kuya_dan", (1.5, 0, 1.0), -75, "scared", act="warn", look="jayson", emote="shock", speak=True), cs("jayson", (-1.4, 0, 1.0), 75, "shocked", "curious", 0.3, "idle", look="kuya_dan"), cs("trisha", (-4.2, 0, -3.8), 25, "scared", act="sit", look="kuya_dan")],
            props=[], sfx=["heartbeat"],
        ),
        SceneConfig(
            id="s05_rooftop_wire_clue", beat="lore", location="rooftop", duration=9.0, mood="sunset", fog_density=0.16, transition="zoom_through",
            narration="Umakyat si Jayson sa bubong upang suriin ang linya ng poste—at nakita niyang may nakatagong mikropono at kable na nakakonekta sa lumang planta!",
            camera=CameraConfig(shot="push_in", target_character="jayson", distance=8.4, height=3.4),
            characters=[cs("jayson", (0, 0, 0.6), 165, "curious", act="inspect", look="prop", emote="question")],
            props=[SceneProp(type="warning_sign", position=(0, 0, -2.2), scale=0.95, color="#facc15", label="MIC CABLE")], sfx=["riser"],
        ),
        SceneConfig(
            id="s06_bridge_sign_plan", beat="lore", location="park_bridge", duration=8.8, mood="sunset", fog_density=0.18, transition="whip_pan",
            narration="Pinag-usapan agad nina Jayson at Trisha sa tulay ang mga senyas ng kamay upang magkaintindihan sila sakaling abutan ng pulang ilaw sa daan.",
            camera=CameraConfig(shot="two_shot_interaction", target_character="jayson", secondary_character="trisha", distance=8.4, height=3.4),
            characters=[cs("jayson", (-1.2, 0, 0.8), 75, "happy", act="wave", look="trisha", emote="chat", speak=True), cs("trisha", (1.2, 0, 0.8), -75, "happy", act="wave", look="jayson")],
            props=[], sfx=["chime"],
        ),
        SceneConfig(
            id="s07_plaza_kapitan_watches", beat="lore", location="town_plaza", duration=8.8, mood="sunset", fog_density=0.22, transition="cross_dissolve",
            narration="Mula sa kabilang dulo ng plasa, matalim na nagmamasid sa kanila ang matandang Kapitan na may hawak ng susi sa planta ng bayan!",
            camera=CameraConfig(shot="over_shoulder", target_character="jayson", distance=8.8, height=3.5),
            characters=[cs("jayson", (-1.0, 0, 2.0), 180, "suspicious", act="head_turn", look="mayor_echo"), cs("mayor_echo", (1.8, 0, -3.2), -20, "angry", act="idle", look="jayson", emote="angry")],
            props=[], sfx=["vine_boom"],
        ),
        SceneConfig(
            id="s08_street_lights_flicker", beat="temptation", location="main_street", duration=8.6, mood="night", fog_density=0.28, transition="whip_pan",
            narration="Kinagabihan, habang naglalakad pauwi sa kalsada sina Jayson, Trisha, at Kuya Dan, biglang kumurap nang tatlong beses ang lahat ng poste!",
            camera=CameraConfig(shot="wide_establishing", target=(0, 2.6, -1.5), distance=18.8, height=8.6),
            characters=[cs("jayson", (-1.2, 0, 2.5), 180, "shocked", act="walk_and_stop", move=(-1.2, 0, 0.2)), cs("trisha", (1.2, 0, 2.5), 180, "scared", act="walk_and_stop", move=(1.2, 0, 0.2)), cs("kuya_dan", (3.2, 0, 1.0), 180, "scared", act="freeze")],
            props=[], sfx=["siren_beep", "heartbeat"],
        ),
        SceneConfig(
            id="s09_snap_to_red_alert", beat="temptation", location="main_street", duration=8.8, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.4, sky_anomaly="red_moon", transition="flash",
            narration="Nag-RED na ang buong Sta. Lucia! Sabay-sabay na nanigas sa kinatatayuan ang tatlo at tinakpan nang mahigpit ang kanilang mga bibig!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="jayson", secondary_character="trisha", distance=8.4, height=3.4, shake=0.2),
            characters=[cs("jayson", (-1.2, 0, 1.0), 60, "whisper", "shocked", 0.2, "cover_mouth", look="trisha", emote="silence"), cs("trisha", (1.2, 0, 1.0), -60, "panic", act="cover_mouth", look="jayson", emote="sweat")],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, -4.5), scale=1.15, color="#ff1e1e")], sfx=["siren_beep", "riser"],
        ),
        SceneConfig(
            id="s10_plaza_shadow_stalks", beat="temptation", location="town_plaza", duration=9.0, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.45, sky_anomaly="red_moon", transition="cross_dissolve",
            narration="Mula sa madilim na bahagi ng plasa, lumitaw ang matangkad na aninong may pulang mata—umiikot upang makinig sa kahit katiting na paghinga!",
            camera=CameraConfig(shot="over_shoulder", target_character="trisha", distance=8.6, height=3.5, shake=0.24),
            characters=[cs("trisha", (1.0, 0, 1.8), 180, "panic", act="freeze", look="prop", emote="sweat"), cs("jayson", (-1.4, 0, 1.8), 180, "scared", act="freeze", look="prop")],
            props=[SceneProp(type="glowing_shadow", position=(0, 0, -4.8), scale=1.4, color="#ff1e1e")], sfx=["heartbeat", "riser"],
        ),
        SceneConfig(
            id="s11_trisha_branch_snap", beat="temptation", location="town_plaza", duration=8.8, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.48, sky_anomaly="red_moon", transition="flash",
            narration="Sa dahan-dahang pag-atras ni Trisha, naapakan niya ang isang tuyong sanga—KRAAK! Sa gulat niya ay napasinghap siya nang malakas!",
            camera=CameraConfig(shot="closeup_reaction", target_character="trisha", distance=5.4, height=2.6, shake=0.35),
            characters=[cs("trisha", (0, 0, 0.5), 0, "panic", "scared", 0.2, "startle_jump", look="camera", emote="shock")],
            props=[SceneProp(type="speech_bubble_x", position=(0, 0.2, 0.5), scale=1.0)], sfx=["gasp_sting", "heartbeat"],
        ),
        SceneConfig(
            id="s12_shadow_targets_trisha", beat="escalation", location="town_plaza", duration=8.8, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.52, sky_anomaly="red_moon", transition="zoom_through",
            narration="Agad na tumutok ang pulang sinag at mabilis na sumugod ang anino palapit kay Trisha habang nanginginig ito sa lupa!",
            camera=CameraConfig(shot="dramatic_tilt_up", target_character="trisha", distance=8.8, height=2.6, shake=0.38),
            characters=[cs("trisha", (0.8, 0, 1.2), 180, "panic", act="kneel", look="prop", emote="sweat"), cs("jayson", (-2.0, 0, 1.5), 120, "shocked", act="warn", look="trisha", emote="shock")],
            props=[SceneProp(type="glowing_shadow", position=(0.5, 0, -3.5), scale=1.45, color="#ff1e1e"), SceneProp(type="red_signal_beam", position=(0.8, 0, 1.2), scale=1.2, color="#ff1e1e")], sfx=["siren_beep", "vine_boom"],
        ),
        SceneConfig(
            id="s13_jayson_heroic_shout", beat="escalation", location="main_street", duration=9.0, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.52, sky_anomaly="red_moon", transition="flash",
            narration="Para mailigtas si Trisha, nilabag ni Jayson ang batas—tumakbo siya sa kalsada at sumigaw nang buong lakas: 'HOY! AKO ANG HABULIN MO!'",
            camera=CameraConfig(shot="closeup_reaction", target_character="jayson", distance=5.4, height=2.7, shake=0.42),
            characters=[cs("jayson", (0, 0, 0.5), 0, "angry", "shocked", 0.18, "talk", look="camera", emote="angry", speak=True)],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, 0.5), scale=1.3, color="#ff1e1e")], sfx=["vine_boom", "thunder"],
        ),
        SceneConfig(
            id="s14_alley_chase", beat="escalation", location="dark_alley", duration=8.8, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.5, transition="whip_pan",
            narration="Iniwan ng anino si Trisha at hinabol si Jayson papasok sa madilim na eskinita habang kumikislap ang pulang babala sa mga pader!",
            camera=CameraConfig(shot="dolly_track", target_character="jayson", distance=8.5, height=3.4, shake=0.36),
            characters=[cs("jayson", (0, 0, 2.8), 180, "panic", act="run", move=(0, 0, -3.8), emote="sweat")],
            props=[SceneProp(type="glowing_shadow", position=(0, 0, 4.2), scale=1.45, color="#ff1e1e")], sfx=["siren_beep", "footsteps"],
        ),
        SceneConfig(
            id="s15_alley_spotlight_trap", beat="chase", location="dark_alley", duration=9.0, mood="night", streetlight_color="#fef08a", fog_density=0.35, transition="flash",
            narration="Sa dulo ng eskinita, biglang binuksan ni Kuya Dan ang malakas na spotlight—at nang tamaan ng puting liwanag, nag-glitch na parang prodyektor ang anino!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="kuya_dan", secondary_character="jayson", distance=8.8, height=3.6, shake=0.2),
            characters=[cs("kuya_dan", (-1.5, 0, 1.2), 75, "angry", act="point_up", look="prop", emote="shock"), cs("jayson", (1.4, 0, 1.2), -75, "shocked", act="step_back", look="prop", emote="question")],
            props=[SceneProp(type="spotlight", position=(0, 0, -2.8), scale=1.35, color="#fef08a"), SceneProp(type="glowing_shadow", position=(0, 0, -2.8), scale=1.3, color="#38bdf8")], sfx=["whoosh", "vine_boom"],
        ),
        SceneConfig(
            id="s16_control_room_breach", beat="chase", location="control_room", duration=9.2, mood="night", fog_density=0.2, transition="iris_open",
            narration="Sinundan nila ang mga kable papasok sa lihim na control room ng planta—kung saan nakalatag ang daan-daang speaker at pulang screen!",
            camera=CameraConfig(shot="wide_establishing", target=(0, 2.4, -2.0), distance=10.5, height=4.5),
            characters=[cs("jayson", (-1.2, 0, 1.5), 180, "shocked", act="inspect", look="prop", emote="shock"), cs("trisha", (1.2, 0, 1.6), 180, "shocked", act="head_turn")],
            props=[], sfx=["chime", "riser"],
        ),
        SceneConfig(
            id="s17_kapitan_caught", beat="chase", location="control_room", duration=9.4, mood="night", fog_density=0.18, transition="cross_dissolve",
            narration="Nahuli nila sa akto ang Kapitan sa harap ng mikropono! Galit na nagtanong si Jayson kung bakit nito tinatakot ang sariling mga kababayan!",
            camera=CameraConfig(shot="two_shot_interaction", target_character="jayson", secondary_character="mayor_echo", distance=8.6, height=3.5, shake=0.14),
            characters=[cs("jayson", (-1.5, 0, 1.0), 75, "angry", act="talk", look="mayor_echo", emote="angry", speak=True), cs("mayor_echo", (1.6, 0, 1.0), -75, "panic", "suspicious", 0.25, "step_back", look="jayson", emote="sweat")],
            props=[], sfx=["vine_boom"],
        ),
        SceneConfig(
            id="s18_kapitan_terrifying_truth", beat="climax", location="control_room", duration=9.4, mood="night", fog_density=0.18, transition="zoom_through",
            narration="Nanginginig na sumagot ang Kapitan: 'Gumamit ako ng pekeng anino para patahimikin kayo—dahil may dambuhalang nilalang sa ilalim ng dagat na sumusugod kapag maingay ang bayan!'",
            camera=CameraConfig(shot="closeup_reaction", target_character="mayor_echo", distance=5.5, height=2.6, shake=0.18),
            characters=[cs("mayor_echo", (0, 0, 0.5), 0, "panic", act="talk", look="camera", emote="sweat", speak=True)],
            props=[], sfx=["heartbeat", "riser"],
        ),
        SceneConfig(
            id="s19_rooftop_sea_rumble", beat="climax", location="rooftop", duration=9.2, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.45, sky_anomaly="red_moon", transition="flash",
            narration="Pag-akyat nila sa bubong, nakita nilang kumukulo ang dagat sa malayo at yumanig ang buong Sta. Lucia dahil naputol na ang katahimikan!",
            camera=CameraConfig(shot="low_angle_sky", target_character="jayson", distance=8.8, height=2.2, shake=0.45),
            characters=[cs("jayson", (0, 0, 0.8), 180, "panic", act="startle_jump", look="sky", emote="shock"), cs("trisha", (2.0, 0, 1.4), -150, "panic", act="cover_mouth", emote="sweat"), cs("kuya_dan", (-2.2, 0, 1.4), 150, "panic", act="shiver")],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, -2.5), scale=1.3, color="#ff1e1e")], sfx=["thunder", "vine_boom"],
        ),
        SceneConfig(
            id="s20_outro_hook", beat="outro", location="rooftop", duration=9.5, mood="red_alert", streetlight_color="#ff1e1e", fog_density=0.4, sky_anomaly="red_moon", transition="fade",
            narration="Totoo pala ang babala ng Kapitan—at gising na ang halimaw sa laot! Kung ikaw si Jayson, ibabalik mo ba ang pulang ilaw o haharapin ito? I-comment mo sa baba!",
            camera=CameraConfig(shot="closeup_reaction", target_character="jayson", distance=5.4, height=2.6, shake=0.22),
            characters=[cs("jayson", (0, 0, 0.4), 0, "panic", "shocked", 0.25, "cover_mouth", look="camera", emote="silence")],
            props=[SceneProp(type="red_signal_beam", position=(0, 0, 0.4), scale=1.2, color="#ff1e1e")], sfx=["gasp_sting", "siren_beep"],
        ),
    ]
    return StoryConfig(
        slug="story_03_bawal_magsalita",
        title="Sa Bayang Ito (Sta. Lucia): Kapag Nag-Red ang Poste, Bawal Magsalita",
        rule="kapag nag-red ang ilaw sa poste, walang sinuman ang pwedeng magsalita",
        voice="fil-PH-AngeloNeural",
        voice_rate="+4%",
        bgm_mood="tense",
        target_duration=180.0,
        town=TownConfig(
            seed=303,
            biome="coastal_bay",
            house_style="dense_street",
            house_height_mode="varied",
            streetlight_color="#ffd98a",
            palette=["#38bdf8", "#fb7185", "#fde047", "#34d399", "#a78bfa", "#fb923c"],
        ),
        cast=cast,
        scenes=scenes,
    )


def apply_intelligent_direction(st: StoryConfig) -> StoryConfig:
    """Enforce restrained, filmic editing and acting rules across every scene."""
    prev_loc = None
    for idx, sc in enumerate(st.scenes):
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

            # Listeners who aren't walking/running/sitting/kneeling/hiding hold calm posture
            if not ch.speaking and ch.action in ("talk", "warn") and not has_quote:
                ch.action = "idle"

        # Filmic editing: cut within same location, cross_dissolve across location changes
        if idx == 0:
            sc.transition = "cut"
        elif sc.transition not in ("fade", "flash"):
            sc.transition = "cut" if sc.location == prev_loc else "cross_dissolve"

        # Reserve camera impact shake strictly for genuine shock/escalation beats
        if sc.beat not in ("escalation", "climax") and sc.camera.shake > 0:
            sc.camera.shake = 0.0

        prev_loc = sc.location
    return st


if __name__ == "__main__":
    for builder in (build_story_01, build_story_02, build_story_03):
        st = apply_intelligent_direction(builder())
        p = save_story(st, Path("stories") / f"{st.slug}.json")
        locs = sorted({sc.location for sc in st.scenes})
        print(f"Saved {p} -> biome={st.town.biome}, {len(locs)} locations {locs}")
