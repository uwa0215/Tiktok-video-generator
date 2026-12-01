"""Generate gripping, movie-like 3-minute (20-scene, 6-Act) Tagalog 'Sa Bayang Ito...' storyboards.

Every generated story features:
- Authentic Filipino emotional stakes ('kurot sa puso' family/friendship bond)
- Premise-specific mystery clues, logical rule-loopholes, and jaw-dropping plot twists
- Multi-character back-and-forth Tagalog dialogue across scenes
- Unique procedural 3D town (biome, palette, architecture) & diverse Filipino cast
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
]

REGIONAL_PALETTES = [
    ["#e76f51", "#2a9d8f", "#e9c46a", "#f4a261", "#457b9d", "#52b788"],
    ["#38bdf8", "#fb7185", "#fde047", "#34d399", "#a78bfa", "#fb923c"],
    ["#d97706", "#b45309", "#0f766e", "#be123c", "#4338ca", "#15803d"],
    ["#ef4444", "#3b82f6", "#eab308", "#10b981", "#8b5cf6", "#f97316"],
    ["#ec4899", "#06b6d4", "#84cc16", "#f59e0b", "#6366f1", "#14b8a6"],
]

LEAD_NAMES = ["Rafael", "Enzo", "Gabby", "Mateo", "Carlo", "Nico", "Dino", "Cedric", "Rico", "Marco"]
FRIEND_NAMES = ["Cheska", "Yna", "Mika", "Nadine", "Sofia", "Camille", "Gwen", "Kyla", "Aira", "Denise"]
ELDER_NAMES = [
    ("Mang Kardo", "straw_hat"),
    ("Lolo Efren", "cap"),
    ("Aling Minda", "bun"),
    ("Mang Pilo", "straw_hat"),
    ("Lola Ising", "bun"),
    ("Kapitan Berto", "cap"),
    ("Tito Nestor", "short"),
]
KID_NAMES = ["Toto", "Baste", "Pipoy", "jun-jun", "Makisig", "Tisoy", "Popoy", "Lino"]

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


def _is_prohibition_rule(rule: str) -> bool:
    r = rule.lower().strip()
    return any(r.startswith(k) or f" {k} " in f" {r} " for k in ["bawal", "huwag", "wag", "ipagbabawal", "kailangang"])


def _build_archetype(
    clean_rule: str,
    town_name: str,
    lead: str,
    friend: str,
    elder: str,
    kid: str,
    rng: random.Random,
) -> dict[str, Any]:
    """Build a rich, premise-specific narrative bible so every scene reads like a real movie."""
    r = clean_rule.lower()
    biomes = ["mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"]
    picked_biome = rng.choice(biomes)
    is_law = _is_prohibition_rule(clean_rule)

    # 1. LIVING SHADOWS / MIDNIGHT DOPPELGANGERS
    if any(k in r for k in ["anino", "shadow", "hatinggabi"]):
        return {
            "kind": "shadow",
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
            "cold_open": f"'Patayin mo ang flashlight mo, {kid}—gumagalaw na ang sarili mong anino sa pader!' garalgal na bulong ni {lead} habang nagsisiksikan sila sa madilim na eskinita.",
            "hook_intro": f"Dalawampu't apat na oras bago ang gabing iyon, tila normal na baryo lang ang {town_name}. Ngunit may kilabot na katotohanan dito: {clean_rule}.",
            "personal_stake": f"Isang taon na kasing nawawala ang kuya ni {lead}, pero tuwing hatinggabi ay nakikita pa rin nilang naglalakad nang mag-isa ang anino nito sa tapat ng plasa.",
            "home_dialogue": f"Pagpasok sa bahay, ikinandado agad ni {friend} ang pinto. '{lead}, takpan mo ang lahat ng siwang ng ilaw!' Ngunit matigas na sumagot si {lead}, 'Paano kung buhay pa si Kuya at hinihingi niya ang tulong natin?'",
            "elder_lore": f"Bumuntong-hininga si {elder} at nagsalita nang mahina: 'Kapag nahawakan ka ng sarili mong anino pagsapit ng alas-dose, magpapalit kayo ng pwesto—siya ang mabubuhay sa araw, at ikaw ang makukulong sa semento!'",
            "rooftop_clue": f"Mula sa bubong, napansin ni {lead} sa teleskopyo na lahat ng humihiwalay na anino sa kalsada ay iisa lang ang pinupuntahan—ang lumang balon sa likod ng plasa!",
            "bridge_clue": f"Sa may tulay, inabot ng batang si {kid} ang isang basag na lente. 'Kuya {lead}, nakita ko po ang anino ni {elder} kaninang tanghali... humihingi ito ng tulong kahit nakangiti naman si {elder}!'",
            "curfew_panic": f"Nang sumapit ang alas-onse singkwenta'y singko ng gabi, nagtakbuhan na sa loob ng bahay ang buong {town_name} upang magpatay ng ilaw bago tumunog ang kampana!",
            "alley_sneak": f"Ngunit sa halip na magtago, sinundan ni {lead} sa makipot na eskinita ang nag-iisang aninong may suot na kwintas ng kanyang nawawalang kapatid.",
            "friend_warn": f"Hinabol siya ni {friend} at hinila sa balikat! '{lead}, tatlong segundo na lang bago mag-hatinggabi!' Sigaw naman ni {lead}, 'Teka lang—tignan mo kung saan pumapasok ang mga anino!'",
            "kid_danger": f"Biglang umalingawngaw ang iyak sa plasa! Naiwan pala sa labas ang batang si {kid}, at dahan-dahan nang bumabangon mula sa semento ang sarili niyang maitim na anino!",
            "eruption": f"Tumunog ang kampana ng hatinggabi! Nagkulay-ube ang buwan, at sabay-sabay na humiwalay sa lupa ang daan-daang aninong may nagbabagang mga mata!",
            "rescue": f"Walang pag-aatubiling tumakbo si {lead} sa gitna ng plasa upang agawin si {kid} bago pa ito tuluyang mahila ng sariling anino pailalim sa sahig!",
            "violation": f"Ngunit nang madaanan sila ng sinag ng poste, biglang humaba ang anino ni {lead} at mahigpit na hinawakan ang kanyang bukung-bukong!",
            "closeup_terror": f"Nanlamig ang buong katawan ni {lead} nang ngumisi ang sarili niyang anino—at nagsalita ito gamit ang eksaktong boses niya!",
            "loophole": f"Biglang naalala ni {lead} ang batas ng liwanag! 'Walang mabubuong anino kung ganap na madilim ang paligid!' Agad na binato ni {friend} ang pangunahing fuse box ng mga poste: 'Ngayon na, {lead}, takbo!'",
            "chamber_reveal": f"Nang mamatay ang lahat ng ilaw, naglaho ang humahabol na anino—at nabuksan nila ang lihim na lagusan sa ilalim ng {town_name}, kung saan nakatayo si {elder} sa harap ng daan-daang higanteng salamin!",
            "confession": f"Napaatras si {elder} nang makita sila: 'Kalahati ng mga nakatira sa ibabaw ng {town_name} ngayon ay mga anino na lang! At ang mga tunay ninyong kapamilya... ay narito sa loob ng salamin at naghihintay makalaya!'",
            "climax_sky": f"Mula sa likod ng salamin, kumatok ang tunay na kuya ni {lead} at itinuro ang gintong susi na magpapalaya sa lahat—ngunit muling lumiwanag ang pulang buwan sa bubong!",
            "outro_cta": f"Hawak na ngayon ni {lead} ang susing magbubukas sa mga salamin, pero kapag binasag niya ito, lalabas din ang libo-libong ligaw na anino! Kung ikaw si {lead}, bubuksan mo ba ito? I-comment mo at abangan ang Part 2!",
        }

    # 2. COUNTDOWN NUMBERS ABOVE HEADS
    if any(k in r for k in ["numero", "oras", "ulo", "mabubuhay", "edad", "taon"]):
        return {
            "kind": "timer",
            "biome": "metro_city",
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
            "house_style": "tiered_wealth",
            "house_height_mode": "tiered_extreme",
            "streetlight_color": "#ffe066",
            "climax_light": "#ef4444",
            "cold_open": f"' labindalawang minuto na lang ang natitira sa ibabaw ng ulo mo, {kid}!' nanginginig na sigaw ni {lead} habang kumikislap na sa kulay-pula ang numero ng bata.",
            "hook_intro": f"Sa bayan ng {town_name}, mulat ang lahat sa isang nakakakilabot na hiwaga: {clean_rule}.",
            "personal_stake": f"Kaninang umaga ay may limampung taon pa sa ibabaw ng ulo ng batang si {kid}, ngunit pagdaan nila sa plasa ay bigla na lang itong naubos nang walang dahilan!",
            "home_dialogue": f"Sa loob ng bahay, umiiyak na nagsabi si {friend}, 'Walang sinuman ang nakakaligtas kapag umabot sa sero ang numero!' Ngunit napansin ni {lead} ang kakaiba: 'Bakit tuwing nababawasan ang oras natin, lalong kumikinang ang tore sa gitna ng bayan?'",
            "elder_lore": f"Seryosong nagbabala si {elder}: 'Huwag kang magtatanong tungkol sa tore, {lead}. Lahat ng nagtangkang umakyat doon ay biglang naging sero ang numero sa isang iglap!'",
            "rooftop_clue": f"Umakyat si {lead} sa bubong at tinutukan ng teleskopyo ang mansyon sa tapat—at nakita niyang may siyam na raang taon na nakasulat sa ulo ng mga mayayaman!",
            "bridge_clue": f"Sa tulay, ipinakita ni {kid} ang napulot niyang metal na pulseras: 'Kuya {lead}, tuwing tumutunog po ang kampana sa plasa, umiinit ang bakal na ito at umaakyat ang usok papunta sa tore!'",
            "curfew_panic": f"Pagsapit ng takip-silim, nagkagulo ang mga tao sa kalsada nang sabay-sabay na mabawasan ng limang oras ang numero ng bawat manggagawa sa baryo!",
            "alley_sneak": f"Sinundan ni {lead} sa madilim na eskinita ang makapal na kableng kumukonekta mula sa mga poste ng ilaw patungo sa ilalim ng tore ng orasan.",
            "friend_warn": f"Humahangos na sumunod si {friend}: '{lead}, limang minuto na lang ang natitira kay {kid}!' Sagot ni {lead}, 'Nandito sa likod ng pader na ito ang kumukuha ng oras niya!'",
            "kid_danger": f"Sa gitna ng plasa, napaluhod na si {kid} habang nagbibilang pababa sa huling animnapung segundo ang pulang liwanag sa ibabaw ng kanyang ulo!",
            "eruption": f"Umalingawngaw ang sirena ng tore at nagkulay-dugo ang kalangitan habang hinihigop ng higanteng orasan ang natitirang lakas ng mga nasa plasa!",
            "rescue": f"Sumugod si {lead} sa gitna ng mga kumikislap na sinag upang yakapin at itakbo si {kid} bago tuluyang maglaho ang huling numero nito!",
            "violation": f"Biglang tumutok kay {lead} ang pulang lente ng tore—at maging ang sarili niyang numero ay nagsimulang bumagsak nang napakabilis!",
            "closeup_terror": f"Kitang-kita sa mata ni {lead} ang repleksyon ng sarili niyang oras na umaandar pababa: sampung segundo, siyam, walo!",
            "loophole": f"Biglang isinuot ni {lead} ang bakal na pulseras sa kable ng poste! 'Kung hinihigop ng tore ang oras sa pamamagitan ng semento, ibabalik natin ang daloy ng kuryente!' Sigaw ni {friend}, 'Hilahin mo na ang pingga!'",
            "chamber_reveal": f"Sumabog ang pinto ng lihim na `control_room` at tumambad sa kanila ang libo-libong garapon ng kumikinang na oras—at sa gitna nito ay nakatayo si {elder}!",
            "confession": f"Napaluhod si {elder} sa harap nila: 'Hindi para sa amin ang iniipong oras! Ibinabayad namin ito buwan-buwan sa nilalang sa ilalim ng dagat upang hindi nito palubugin ang buong {town_name}!'",
            "climax_sky": f"Sa pagtigil ng makina, bumalik ang limampung taon ni {kid}—ngunit biglang yumanig ang buong kalupaan at bumukas ang pulang bitak sa kalangitan!",
            "outro_cta": f"Nailigtas ni {lead} si {kid}, ngunit gising na ang pinagkakautangan ng buong {town_name}! Kung ikaw si {lead}, isasakripisyo mo ba ang isa para sa buong bayan o lalaban ka? I-comment mo sa baba para sa Part 2!",
        }

    # 3. CURSED DOLL SHOP / FORBIDDEN SMILE OR LAUGH
    if any(k in r for k in ["manika", "ngiti", "ngumiti", "tawa", "tumawa", "tindahan"]):
        return {
            "kind": "doll_smile",
            "biome": "heritage_pueblo",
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
            "house_style": "dense_street",
            "house_height_mode": "varied",
            "streetlight_color": "#fca5a5",
            "climax_light": "#ec4899",
            "cold_open": f"'Kagatin mo ang labi mo, {kid}—huwag na huwag kang ngingiti kahit tawagin niya ang pangalan ni Nanay!' bulong ni {lead} habang may kumakatok na porselanang kamay sa dilim.",
            "hook_intro": f"Sa makasaysayang bayan ng {town_name}, may isang kilabot na babala na sinusunod ng bawat pamilya: {clean_rule}.",
            "personal_stake": f"Noong nakaraang buwan kasi, biglang tumawa ang nakababatang pinsan ni {lead}—at kinabukasan ay nakita na lang nilang nakadispley sa lumang tindahan ang isang manikang kamukhang-kamukha nito!",
            "home_dialogue": f"Sa loob ng bahay, mahigpit na hinawakan ni {friend} ang kamay ni {lead}. 'Huwag ka nang lalapit sa tindahang iyon!' Ngunit sagot ni {lead}, 'Nakita ko ang mata ng manika kanina, {friend}... kumurap ito at lumuha!'",
            "elder_lore": f"Nanginginig na nagkwento si {elder}: 'Sa oras na ngumiti ka sa harap ng pulang parol ng tindahan, kukunin ng manika ang iyong mukha at boses—habang ang kaluluwa mo ang maiipit sa loob ng porselana!'",
            "rooftop_clue": f"Mula sa bubong sa tapat ng plasa, nakita ni {lead} sa teleskopyo na tuwing hatinggabi ay kusang umiikot ang ulo ng mga manika sa bintana na parang nagbabantay!",
            "bridge_clue": f"Sa tulay ng parke, inabot ni {kid} ang isang lumang susing tanso: 'Kuya {lead}, nahulog po ito mula sa bulsa ng lalaking laging nakangiti pero hindi naman kumukurap!'",
            "curfew_panic": f"Nang bumukas ang pulang ilaw ng lumang tindahan pagsapit ng gabi, nagtakbuhan pauwi ang mga tao habang nakatakip ng panyo ang kanilang mga bibig!",
            "alley_sneak": f"Dumaan nang palihim si {lead} sa likod na eskinita ng tindahan upang hanapin kung saan dinadala ang mga bagong gawang manika.",
            "friend_warn": f"Biglang sumulpot si {friend} na namumutla: '{lead}, nawawala si {kid} sa bahay!' Sigaw ni {lead}, 'Narinig niya ang music box—papunta siya sa harap ng plasa ngayon din!'",
            "kid_danger": f"Sa gitna ng plasa, nakatayo si {kid} na parang nahipnotismo habang dahan-dahang bumubuka ang kanyang labi upang ngumiti sa harap ng kumikinang na manika!",
            "eruption": f"Kumislap ang lilang bitak sa langit at umalingawngaw ang nakakakilabot na tugtog ng music box sa buong {town_name}!",
            "rescue": f"Patakbong humarang si {lead} at tinakpan ang mga mata ni {kid} bago pa tuluyang mabuo ang ngiti sa mukha ng bata!",
            "violation": f"Ngunit hinarap sila ng isang higanteng aninong hugis-manika na pilit binabanat ang mukha ni {lead} upang mapangiti!",
            "closeup_terror": f"Tagaktak ang pawis ni {lead} habang nararamdaman niyang naninigas na parang malamig na porselana ang kanyang mga daliri!",
            "loophole": f"Biglang inilabas ni {lead} ang basag na salamin mula sa bulsa! 'Ang sumpa ay tumatalab sa unang ngumingiti sa salamin!' Itinapat niya ito sa mukha ng manika, at sigaw ni {friend}, 'Bumalik sa sarili niyang mukha ang sumpa!'",
            "chamber_reveal": f"Nabasag ang porselanang bantay at nabuksan nila ang lihim na silid sa ilalim ng tindahan, kung saan daan-daang manika ang nakahanay sa harap ni {elder}!",
            "confession": f"Umiiyak na nagsabi si {elder}: 'Hindi ko sila ginusto ikulong! May sinaunang sumpa ang lupa ng {town_name}—kapag walang bagong ngiti na naiaalay sa estante, guguho at lalamunin ng lupa ang buong bayan!'",
            "climax_sky": f"Sa itaas ng bubong, nagsimulang magbitak ang semento ng plasa habang sabay-sabay na humihingi ng saklolo ang boses mula sa loob ng mga manika!",
            "outro_cta": f"Kailangan ngayong pumili ni {lead}: palalayain ba niya ang mga nakakulong na kaluluwa kahit gumuho ang {town_name}, o isasara niya muli ang tindahan? I-comment mo ang sagot mo at abangan ang Part 2!",
        }

    # 4. BLUE RAIN / FORBIDDEN SKY PHENOMENON
    if any(k in r for k in ["ulan", "asul", "langit", "tumingala", "ulap", "buwan", "bituin"]):
        return {
            "kind": "sky_rain",
            "biome": picked_biome,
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
            "house_style": "colorful_suburb",
            "house_height_mode": "varied",
            "streetlight_color": "#38bdf8",
            "climax_light": "#38bdf8",
            "cold_open": f"'Huwag mong hahayaang pumatak iyan sa balat mo, {kid}—malilimutan mo pati ang pangalan ko!' sigaw ni {lead} habang sumisilong sila sa ilalim ng sira-sirang yero sa eskinita.",
            "hook_intro": f"Bago sumiklab ang gabing iyon, tila mapayapang paraiso ang bayan ng {town_name}. Ngunit may kakaibang panganib mula sa kalangitan dito: {clean_rule}.",
            "personal_stake": f"Mula kasi nang abutan sa kalsada ang nanay ni {lead} noong nakaraang taon, hindi na nito nakilala kahit ang sarili niyang mga anak!",
            "home_dialogue": f"Sa loob ng bahay, mahigpit ang pakiusap ni {friend}: '{lead}, isara na natin ang bubong at bintana!' Ngunit tugon ni {lead}, 'Bakit sa tuwing nangyayari ito sa langit, may naririnig akong ugong ng makina mula sa tore?'",
            "elder_lore": f"Nagbabala nang seryoso si {elder}: 'Huwag mong pagdudahan ang kalangitan, {lead}. Sinumang sumubok tumitig o sumalo sa liwanag ng ulap ay nawawalan ng lahat ng alaala!'",
            "rooftop_clue": f"Palihim na umakyat si {lead} sa bubong bago dumilim, at sa pamamagitan ng salamin ng teleskopyo ay nakakita siya ng bakal na simboryo sa likod ng mga ulap!",
            "bridge_clue": f"Sa may tulay, ipinakita ni {kid} ang isang maliit na bote na may kumikinang na asul na patak: 'Kuya {lead}, kapag tinapat po ito sa ilaw, may lumalabas na parang larawan ng lumang siyudad!'",
            "curfew_panic": f"Biglang dumilim ang ulap at tumunog ang sirena sa plasa—kaya nagtakbuhan ang lahat ng residente upang makasilong bago bumagsak ang kakaibang liwanag at ambon!",
            "alley_sneak": f"Ngunit dumaan si {lead} sa makipot na eskinita na may makapal na bubong upang marating ang pinakapuno ng tore.",
            "friend_warn": f"Hinabol siya ni {friend} na may dalang payong at kapote: '{lead}, nasa gitna pa ng plasa si {kid}!' Sigaw ni {lead}, 'Halika, kailangan natin siyang maabutan bago bumukas ang ulap!'",
            "kid_danger": f"Sa tabi ng fountain sa plasa, nadapa si {kid} at nabitawan ang kanyang panangga habang nagsisimula nang bumukas ang dambuhalang mata ng liwanag sa langit!",
            "eruption": f"Bumuhos ang nakakasilaw na asul na sinag sa buong {town_name} kasabay ng malakas na kulog na yumanig sa bawat gusali!",
            "rescue": f"Tumakbo si {lead} habang nakayuko at ibinalot ang sariling jacket kay {kid} upang iligtas ang bata mula sa patak at sinag ng langit!",
            "violation": f"Ngunit nadaplisan ang braso ni {lead}—at sa isang iglap ay nagsimulang manlabo sa kanyang isipan ang mukha ng sarili niyang ina!",
            "closeup_terror": f"Nanginginig na hinawakan ni {lead} ang kanyang sentido habang pilit nilalabanan ang pagkabura ng kanyang mga alaala!",
            "loophole": f"Naalala ni {lead} ang repleksyon sa basang salamin! 'Hindi tayo pwedeng tumingin nang direkta sa taas, pero makikita natin sa repleksyon ng tubig ang lihim na pinto ng tore!' Sigaw ni {friend}, 'Ayun ang bakal na pinto sa likod ng fountain!'",
            "chamber_reveal": f"Pagpasok nila sa lihim na `control_room`, tumambad ang daan-daang tangke ng kumikinang na alaala ng mga taga-{town_name}—at si {elder} ang nagpapatakbo ng makina!",
            "confession": f"Umiiyak na ipinagtapat ni {elder}: 'Ang buong {town_name} ay nasa ilalim ng artipisyal na simboryo! Binubura namin ang alaala ng mga nakakakita sa langit dahil wala nang natitirang ligtas na mundo sa labas!'",
            "climax_sky": f"Sa bubong ng tore, nagkaroon ng malaking bitak ang pekeng kalangitan at sumilip mula sa labas ang isang hindi maipaliwanag na bagong mundo!",
            "outro_cta": f"Hawak ni {lead} ang switch na magbabalik sa alaala ng kanyang ina at ng buong {town_name}—pero mabubuksan din nito ang simboryo! Pipindutin mo ba ito kung ikaw si {lead}? I-comment mo at abangan ang Part 2!",
        }

    # 5. FORBIDDEN SOUND / SILENCE / RED ALERT
    if any(k in r for k in ["magsalita", "tahimik", "boses", "ingay", "pula", "red", "ilaw"]):
        return {
            "kind": "silence",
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
            "cold_open": f"'Pigilan mo ang paghinga mo, {kid}—naririnig ng pulang poste kahit ang tibok ng dibdib natin!' halos walang boses na bulong ni {lead} sa dilim ng eskinita.",
            "hook_intro": f"Sa umaga ay masigla at maingay pa ang bayan ng {town_name}. Ngunit may mahigpit na batas dito na sinusunod ng lahat: {clean_rule}.",
            "personal_stake": f"Mula kasi nang mapasigaw sa gulat ang tatay ni {lead} isang gabi, tinangay ito ng pulang liwanag at hindi na muling nakauwi pa.",
            "home_dialogue": f"Bago lumubog ang araw, isinara ni {friend} ang mga bintana: '{lead}, mag-sign language na lang tayo mamaya!' Ngunit sagot ni {lead}, 'May nakita akong mikropono sa loob ng poste—hindi multo ang nakikinig sa atin!'",
            "elder_lore": f"Mahigpit na nagbabala si {elder}: 'Kahit kaluskos ng tsinelas o hikbi ng bata ay sapat na upang bumagsak ang pulang sinag mula sa tore. Huwag kang magkakamaling sumubok!'",
            "rooftop_clue": f"Mula sa bubong, sinilip ni {lead} ang mga linya ng kuryente at nakitang lahat ng mikropono sa kalsada ay patungo sa lumang estasyon sa ilalim ng plasa!",
            "bridge_clue": f"Sa may tulay, inabot ni {kid} ang isang maliit na pito na bakal: 'Kuya {lead}, kapag hinagis po natin ang tumutunog na bakal sa kabilang kanto, doon po kaya pupunta ang pulang ilaw?'",
            "curfew_panic": f"Biglang kumurap ang mga bumbilya sa kalsada at sabay-sabay na nagtakbuhan ang mga tao bago tuluyang magpalit sa kulay-dugo ang buong bayan!",
            "alley_sneak": f"Naglakad nang naka-medyas lamang si {lead} sa madilim na eskinita upang hindi makalikha ng kahit katiting na yabag sa semento.",
            "friend_warn": f"Hinawakan siya ni {friend} at pabulong na nagbabala: '{lead}, lumabas si {kid} para habulin ang pusa niya!' Pabulong ding sumagot si {lead}, 'Kunin mo ang bakal na tubo—ililigtas natin siya!'",
            "kid_danger": f"Sa gitna ng pulang plasa, napatid si {kid} sa isang tuyong sanga—at umalingawngaw ang malutong na lagutok sa buong katahimikan!",
            "eruption": f"Sa isang iglap, bumaling ang lahat ng pulang spotlight ng tore at tumutok nang direkta sa nanginginig na batang si {kid}!",
            "rescue": f"Tumakbo si {lead} at buong lakas na sumigaw mula sa malayo upang sa kanya lumipat ang pulang sinag sa halip na sa bata!",
            "violation": f"Bumagsak ang nakakasilaw na pulang sinag sa paanan ni {lead} habang umaangal ang sirena sa buong kalsada!",
            "closeup_terror": f"Habol ang hininga ni {lead} habang dahan-dahang lumalapit sa kanya ang nakakabulag na lente mula sa dilim!",
            "loophole": f"Ihagis ni {lead} ang bakal na kampanilya sa loob ng mahabang tubo ng tubig! 'Kapag umalingawngaw ang tunog sa lahat ng sulok nang sabay-sabay, malilito ang sensor!' Sigaw ni {friend}, 'Gumana—nagkabanggaan ang mga sinag!'",
            "chamber_reveal": f"Habang sira ang mga sensor, nabuksan nila ang bakal na pinto ng `control_room` at nadatnan doon si {elder} na nakabantay sa radar ng lindol at tunog!",
            "confession": f"Nanginginig na inamin ni {elder}: 'Ang katahimikan ay hindi batas ng gobyerno! May higanteng nilalang na natutulog sa ilalim ng kuweba ng {town_name}—at kapag naingayan ito ng sabay-sabay na boses, lalamunin nito ang buong isla!'",
            "climax_sky": f"Kasabay ng pagkasira ng mga poste, nagsimulang umugong nang malalim ang lupa at bumukas ang pulang usok sa dulo ng pantalan!",
            "outro_cta": f"Nalaman na ni {lead} ang nakakakilabot na dahilan ng katahimikan, pero paano nila papatigilin ang nilalang na nagigising na ngayon? I-comment mo ang ideya mo at abangan ang Part 2!",
        }

    # 6. GENERAL ADAPTIVE MYSTERY / CUSTOM LAW OR CURSE
    rule_desc = f"may mahigpit na utos na {clean_rule}" if is_law else f"umiiral ang kakaibang pangyayaring {clean_rule}"
    breach_line = (
        f"Dahil sa pagsagip niya kay {kid}, direktang nabali ang utos ng bayan na {clean_rule}!"
        if is_law
        else f"Sa gitna ng kaguluhan, tuluyang kumalat sa buong kalsada ang kinatatakutang hiwaga—{clean_rule}!"
    )
    return {
        "kind": "custom",
        "biome": picked_biome,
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
        "house_style": "colorful_suburb",
        "house_height_mode": "varied",
        "streetlight_color": "#ffd98a",
        "climax_light": "#c084fc",
        "cold_open": f"'Kumapit ka sa akin, {kid}—huwag kang bibitaw kahit anong makita mo sa labas!' pabulong na babala ni {lead} habang kumikislap ang babala sa dulo ng eskinita.",
        "hook_intro": f"Dalawampu't apat na oras bago ang gabing iyon, payapa pang tignan ang bayan ng {town_name}. Ngunit sa likod ng ngiti ng mga tao, {rule_desc}.",
        "personal_stake": f"Tatlong buwan na kasing hinahanap ni {lead} ang kanyang nakatatandang kapatid na bigla na lang naglaho matapos magtanong tungkol sa hiwagang ito.",
        "home_dialogue": f"Pagpasok sa bahay, isinara agad ni {friend} ang mga kurtina. 'Nakikiusap ako, {lead}, makisama na lang tayo para ligtas tayo!' Ngunit sagot ni {lead}, 'Nakita ko ang lumang talaarawan ni Kuya—hindi natural ang nangyayari sa bayang ito!'",
        "elder_lore": f"Dahan-dahang lumapit si {elder} at nagsalita: 'Marami na ang nagtangkang alamin ang katotohanan sa {town_name}, pero ni isa sa kanila ay walang nakabalik pagsapit ng umaga.'",
        "rooftop_clue": f"Umakyat nang palihim si {lead} sa bubong at natanaw sa teleskopyo ang kakaibang kislap ng makina na nagmumula sa ilalim ng lumang plasa!",
        "bridge_clue": f"Sa may tulay ng parke, iniabot ng batang si {kid} ang isang kumikinang na susi: 'Kuya {lead}, nahulog po ito kagabi malapit sa pinto sa ilalim ng fountain!'",
        "curfew_panic": f"Nang lumubog ang araw, nagmamadaling nagsiuwian ang lahat ng tao at sa loob ng ilang segundo ay nabalot ng nakakabinging katahimikan ang kalsada!",
        "alley_sneak": f"Sa halip na magkulong sa kwarto, tinahak ni {lead} ang madilim na eskinita dala ang susing magbubukas sa lihim ng bayan.",
        "friend_warn": f"Hinabol siya ni {friend} sa dilim: '{lead}, delikado na sa labas ngayon!' Ngunit itinuro ni {lead} ang plasa: 'Tignan mo—naiwan si {kid} sa gitna ng daan!'",
        "kid_danger": f"Sa tabi ng fountain, nanginginig sa takot ang batang si {kid} habang unti-unting kumakapal ang kakaibang hamog sa kanyang paligid!",
        "eruption": f"Biglang kumislap ang lilang liwanag sa kalangitan at yumanig ang buong plasa ng {town_name}!",
        "rescue": f"Walang takot na sumugod si {lead} upang buhatin at ilayo si {kid} mula sa kumikinang na liwanag sa gitna ng plasa!",
        "violation": breach_line,
        "closeup_terror": f"Nanlaki ang mga mata ni {lead} nang palibutan sila ng mga anino at sinag na tila may sariling isip!",
        "loophole": f"Ngunit ginamit ni {lead} ang kumikinang na susi upang iikot ang lumang balbula sa tabi ng pader! 'Nakakonekta sa tubig at salamin ng plasa ang buong sistema!' Sigaw ni {friend}, 'Bumukas na ang bakal na lagusan, pasok!'",
        "chamber_reveal": f"Sa ilalim ng lupa, tumambad sa kanila ang isang lihim na silid na puno ng monitor ng bawat bahay sa {town_name}—at sa gitna ay nakatayo si {elder}!",
        "confession": f"Bumagsak ang balikat ni {elder} at inamin ang lahat: 'Ginawa namin ang kasunduang ito limampung taon na ang nakalipas upang iligtas ang {town_name} sa pagguho—pero gabi-gabi itong humihingi ng kapalit!'",
        "climax_sky": f"Pag-akyat nila sa bubong, nakita nilang bumubukas na ang dambuhalang lagusan sa ibabaw ng buong {town_name}!",
        "outro_cta": f"Hawak na ni {lead} ang huling susi na maaaring tumapos sa hiwaga ng {town_name}—pero nanganganib ang buong bayan kapag pinatay niya ito! Ano ang pipiliin mo kung ikaw si {lead}? I-comment mo sa baba para sa Part 2!",
    }


def _try_gemini_screenwriter(
    clean_rule: str,
    story_slug: str,
    voice: str,
    target_duration: float,
    api_key: str,
) -> Optional[StoryConfig]:
    """Use Gemini 2.5 Flash to author a deeply emotional, movie-grade 20-scene Tagalog StoryConfig."""
    n_scenes = 4 if (0 < target_duration <= 45) else (8 if target_duration <= 105 else 20)
    prompt = f"""Ikaw ay isang premyadong Pinoy film/TikTok mystery screenwriter ('Sa Bayang Ito...' / KMJS Gabi ng Lagim + Twilight Zone style).
Sumulat ng kumpletong, nakaka-hook, at parang TOTOONG PELIKULA na JSON storyboard para sa premise na ito:
PREMISE: "Sa bayang ito, {clean_rule}"

MAHALAGANG BATAS SA PAGSULAT NG TOTOONG KWENTO:
1. Gumawa ng eksaktong {n_scenes} scenes (target {int(target_duration)}s total, ~20-26 natural at madamdaming Tagalog words bawat scene).
2. KUROT SA PUSO (Personal Stakes): Bigyan ang bida ng malalim na personal na dahilan (hal. nawawalang kapatid/magulang o panganib sa batang kapatid) na direktang konektado sa "{clean_rule}".
3. COLD OPEN SA SCENE 1: Magsimula AGAD sa gitna ng matinding tensyon na may natural na sinasabing linya sa single quotes ('...'), bago mag-flashback sa Scene 2.
4. NATURAL NA SAGUTAN NG MGA KARAKTER: Sa mga dialogue scenes, pag-usapin ang 1 o 2 karakter gamit ang single quotes ('Linya 1!' ... 'Linya 2!') at ilagay ang `"speaking": true` sa mga karakter na nagsasalita!
5. PREMIS-SPECIFIC LOOPHOLE & PLOT TWIST: Ang paraan ng paglusot ng bida at ang rebelasyon sa dulo ay dapat 100% lohikal at partikular sa "{clean_rule}"—huwag gumamit ng generic filler!
6. Locations: ["main_street", "town_plaza", "house_interior", "dark_alley", "rooftop", "control_room", "underground_vault", "park_bridge"].
7. Moods: ["day", "sunset", "night", "eerie", "storm", "red_alert", "warm_indoor"].
8. camera.shot: ["wide_establishing", "push_in", "pull_out", "orbit", "over_shoulder", "closeup_reaction", "low_angle_sky", "high_angle_town", "dolly_track", "dramatic_tilt_up", "two_shot_interaction"].
9. character expression / start_expression: ["neutral", "happy", "laugh", "curious", "talking", "shocked", "scared", "panic", "suspicious", "angry", "whisper"].
10. character action: ["idle", "walk", "walk_and_stop", "talking_walk", "run", "talk", "warn", "startle_jump", "step_back", "peek", "crouch_hide", "sit", "kneel", "knock_door", "inspect", "look_up", "point_up", "cover_mouth", "wave", "shiver", "freeze", "head_turn"].
11. props.type: ["clock_tower", "red_signal_beam", "gold_tower", "tiny_shack", "warning_sign", "glowing_shadow", "spotlight", "glowing_key", "telescope", "treasure_chest"].
12. sfx: ["whoosh", "vine_boom", "heartbeat", "siren_beep", "gasp_sting", "thunder", "chime", "riser", "clock_toll", "footsteps"].
13. town.biome: ["mountain_valley", "coastal_bay", "metro_city", "heritage_pueblo", "forest_barrio"].

Return ONLY valid JSON matching StoryConfig (slug="{story_slug}", voice="{voice}", target_duration={target_duration})."""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key.strip()}"
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.88,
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
    """Turn any Tagalog premise/rule into a deeply engaging, movie-like 20-scene storyboard."""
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

    town_name = rng.choice(TOWN_NAMES)
    palette = rng.choice(REGIONAL_PALETTES)
    shirts = rng.sample(SHIRT_COLORS, 4)

    lead_name = rng.choice(LEAD_NAMES).strip()
    friend_name = rng.choice(FRIEND_NAMES).strip()
    elder_name, elder_hat = rng.choice(ELDER_NAMES)
    kid_raw = rng.choice(KID_NAMES).strip()
    kid_name = kid_raw.title()

    arc = _build_archetype(clean_rule, town_name, lead_name, friend_name, elder_name, kid_name, rng)

    if bgm_override and bgm_override in ("mysterious", "tense", "quirky", "eerie"):
        arc["bgm_mood"] = bgm_override
    if house_style_override and house_style_override in (
        "colorful_suburb",
        "tiered_wealth",
        "dense_street",
        "quiet_barrio",
    ):
        arc["house_style"] = house_style_override
        if house_style_override == "tiered_wealth":
            arc["house_height_mode"] = "tiered_extreme"
            arc["biome"] = "metro_city"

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
        biome=arc["biome"],
        house_style=arc["house_style"],
        house_height_mode=arc["house_height_mode"],
        road_layout="main_street",
        streetlight_color=arc["streetlight_color"],
        has_cars=True,
        has_trees=True,
        palette=palette,
    )

    scenes: list[SceneConfig] = [
        # === ACT 1: COLD OPEN IN MEDIA RES + EMOTIONAL PERSONAL STAKES ===
        SceneConfig(
            id="s01_cold_open",
            beat="hook",
            location="dark_alley",
            duration=8.0,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.45,
            narration=arc["cold_open"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="kid", distance=7.8, height=3.1, shake=0.18),
            characters=[
                SceneCharacterState(id="lead", position=(-1.2, 0.0, -1.2), rotation_y=75, start_expression="scared", expression="panic", reaction_at=0.22, action="crouch_hide", look_at="kid", speaking=True),
                SceneCharacterState(id="kid", position=(1.0, 0.0, -1.4), rotation_y=-75, start_expression="shocked", expression="panic", reaction_at=0.3, action="cover_mouth", look_at="lead"),
            ],
            props=[SceneProp(type="red_signal_beam", position=(0.0, 0.0, -4.5), scale=1.2, color=arc["climax_light"])],
            sfx=["heartbeat", "riser"],
            transition="cut",
        ),
        SceneConfig(
            id="s02_flashback_rule",
            beat="hook",
            location="town_plaza",
            duration=8.8,
            mood=arc["hook_mood"],
            fog_density=0.12,
            narration=arc["hook_intro"],
            camera=CameraConfig(shot="wide_establishing", target=(0.0, 2.8, -2.0), distance=20.0, height=9.5),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 2.8), rotation_y=180, start_expression="neutral", expression="curious", reaction_at=0.3, action="walk_and_stop", move_to=(0.0, 0.0, -0.5), look_at="friend"),
                SceneCharacterState(id="friend", position=(-2.8, 0.0, 0.2), rotation_y=75, expression="scared", action="idle", look_at="lead"),
                SceneCharacterState(id="elder", position=(3.4, 0.0, 0.8), rotation_y=-85, expression="suspicious", action="idle", look_at="lead"),
            ],
            props=[SceneProp(type=arc["prop_type"], position=(0.0, 0.0, -9.5), scale=1.1, label=arc["prop_label"])],
            sfx=["whoosh", "clock_toll"],
            transition="fade",
        ),
        SceneConfig(
            id="s03_personal_stakes_bridge",
            beat="normal_life",
            location="park_bridge",
            duration=8.8,
            mood=arc["day_mood"],
            fog_density=0.06,
            narration=arc["personal_stake"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="friend", distance=8.6, height=3.4),
            characters=[
                SceneCharacterState(id="lead", position=(-1.1, 0.0, 0.6), rotation_y=70, start_expression="neutral", expression="suspicious", reaction_at=0.28, action="idle", look_at="friend"),
                SceneCharacterState(id="friend", position=(1.2, 0.0, 0.6), rotation_y=-70, start_expression="curious", expression="scared", reaction_at=0.35, action="idle", look_at="lead"),
            ],
            props=[],
            sfx=["chime"],
            transition="cross_dissolve",
        ),

        # === ACT 2: TWO-SPEAKER ARGUMENT AT HOME, ELDER LORE & CLUES ===
        SceneConfig(
            id="s04_house_argument",
            beat="normal_life",
            location="house_interior",
            duration=9.4,
            mood="warm_indoor",
            fog_density=0.05,
            narration=arc["home_dialogue"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="friend", secondary_character="lead", distance=8.2, height=3.4),
            characters=[
                SceneCharacterState(id="friend", position=(1.4, 0.0, 1.0), rotation_y=-75, start_expression="scared", expression="panic", reaction_at=0.25, action="warn", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(-1.4, 0.0, 1.0), rotation_y=75, start_expression="curious", expression="angry", reaction_at=0.45, action="talk", look_at="friend", speaking=True),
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
            narration=arc["elder_lore"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="elder", secondary_character="lead", distance=8.5, height=3.5),
            characters=[
                SceneCharacterState(id="elder", position=(1.6, 0.0, 0.8), rotation_y=-80, start_expression="neutral", expression="scared", reaction_at=0.25, action="talk", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(-1.5, 0.0, 0.8), rotation_y=80, start_expression="curious", expression="shocked", reaction_at=0.4, action="idle", look_at="elder"),
                SceneCharacterState(id="kid", position=(-4.0, 0.0, -3.5), rotation_y=20, expression="scared", action="sit", look_at="elder"),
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
            mood=arc["dusk_mood"],
            fog_density=0.16,
            narration=arc["rooftop_clue"],
            camera=CameraConfig(shot="orbit", target_character="lead", distance=9.0, height=3.5),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.5), rotation_y=170, start_expression="curious", expression="shocked", reaction_at=0.32, action="inspect", look_at="prop"),
            ],
            props=[SceneProp(type="telescope", position=(0.0, 0.0, -1.8), scale=1.1)],
            sfx=["riser"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s07_kid_at_bridge",
            beat="lore",
            location="park_bridge",
            duration=9.0,
            mood=arc["dusk_mood"],
            fog_density=0.18,
            narration=arc["bridge_clue"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="kid", secondary_character="lead", distance=8.0, height=3.2),
            characters=[
                SceneCharacterState(id="kid", position=(-1.1, 0.0, 0.8), rotation_y=75, start_expression="curious", expression="scared", reaction_at=0.3, action="talk", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(1.2, 0.0, 0.8), rotation_y=-75, start_expression="curious", expression="shocked", reaction_at=0.42, action="kneel", look_at="kid"),
            ],
            props=[SceneProp(type="glowing_key", position=(0.0, 0.2, 0.8), scale=0.82)],
            sfx=["chime"],
            transition="cross_dissolve",
        ),

        # === ACT 3: DUSK PANIC, ALLEY INVESTIGATION & URGENT TWO-WAY DIALOGUE ===
        SceneConfig(
            id="s08_curfew_rush",
            beat="temptation",
            location="main_street",
            duration=8.6,
            mood=arc["dusk_mood"],
            fog_density=0.24,
            narration=arc["curfew_panic"],
            camera=CameraConfig(shot="wide_establishing", target=(0.0, 2.5, -2.0), distance=19.0, height=8.8),
            characters=[
                SceneCharacterState(id="friend", position=(-2.8, 0.0, 2.0), rotation_y=180, expression="panic", action="run", move_to=(-4.5, 0.0, -5.5)),
                SceneCharacterState(id="elder", position=(3.0, 0.0, 1.5), rotation_y=180, expression="scared", action="run", move_to=(4.8, 0.0, -5.0)),
                SceneCharacterState(id="lead", position=(0.0, 0.0, 2.4), rotation_y=0, start_expression="curious", expression="suspicious", reaction_at=0.3, action="head_turn", look_at="camera"),
            ],
            props=[],
            sfx=["footsteps", "clock_toll"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s09_alley_investigation",
            beat="temptation",
            location="dark_alley",
            duration=8.8,
            mood=arc["night_mood"],
            fog_density=0.3,
            narration=arc["alley_sneak"],
            camera=CameraConfig(shot="dolly_track", target_character="lead", distance=8.6, height=3.4),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 3.2), rotation_y=180, start_expression="curious", expression="suspicious", reaction_at=0.35, action="walk_and_stop", move_to=(0.0, 0.0, -1.4)),
            ],
            props=[SceneProp(type="spotlight", position=(0.0, 0.0, -1.8), scale=1.0, color=arc["climax_light"])],
            sfx=["footsteps", "heartbeat"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s10_friend_catches_up",
            beat="temptation",
            location="dark_alley",
            duration=9.2,
            mood=arc["night_mood"],
            fog_density=0.32,
            narration=arc["friend_warn"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="friend", secondary_character="lead", distance=8.0, height=3.3),
            characters=[
                SceneCharacterState(id="friend", position=(-1.4, 0.0, 0.8), rotation_y=80, start_expression="scared", expression="panic", reaction_at=0.2, action="warn", look_at="lead", speaking=True),
                SceneCharacterState(id="lead", position=(1.2, 0.0, 0.8), rotation_y=-80, start_expression="shocked", expression="angry", reaction_at=0.45, action="talk", look_at="friend", speaking=True),
            ],
            props=[],
            sfx=["heartbeat"],
            transition="cut",
        ),
        SceneConfig(
            id="s11_kid_trapped_plaza",
            beat="temptation",
            location="town_plaza",
            duration=9.0,
            mood=arc["night_mood"],
            fog_density=0.36,
            narration=arc["kid_danger"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="kid", secondary_character="lead", distance=8.6, height=3.4),
            characters=[
                SceneCharacterState(id="kid", position=(-1.0, 0.0, 0.4), rotation_y=65, start_expression="scared", expression="panic", reaction_at=0.2, action="kneel", look_at="lead"),
                SceneCharacterState(id="lead", position=(1.5, 0.0, 1.2), rotation_y=-75, start_expression="curious", expression="shocked", reaction_at=0.25, action="startle_jump", look_at="kid"),
                SceneCharacterState(id="friend", position=(2.8, 0.0, 1.6), rotation_y=-80, expression="panic", action="cover_mouth", look_at="kid"),
            ],
            props=[],
            sfx=["gasp_sting", "heartbeat"],
            transition="cross_dissolve",
        ),

        # === ACT 4: SUPERNATURAL ERUPTION, HEROIC SACRIFICE & TERROR ===
        SceneConfig(
            id="s12_phenomenon_erupts",
            beat="escalation",
            location="town_plaza",
            duration=8.8,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.46,
            sky_anomaly=arc["sky_anomaly"],
            narration=arc["eruption"],
            camera=CameraConfig(shot="low_angle_sky", target_character="lead", distance=9.5, height=2.2, shake=0.28),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 1.5), rotation_y=180, start_expression="shocked", expression="panic", reaction_at=0.2, action="look_up", look_at="sky"),
                SceneCharacterState(id="kid", position=(-1.2, 0.0, 0.8), rotation_y=0, expression="panic", action="cover_mouth"),
            ],
            props=[SceneProp(type=arc["prop_type"], position=(0.0, 0.0, -8.5), scale=1.3, color=arc["climax_light"], label=arc["prop_label"])],
            sfx=["siren_beep", "riser", "thunder"],
            transition="flash",
        ),
        SceneConfig(
            id="s13_brave_rescue",
            beat="escalation",
            location="town_plaza",
            duration=8.8,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.48,
            sky_anomaly=arc["sky_anomaly"],
            narration=arc["rescue"],
            camera=CameraConfig(shot="dolly_track", target_character="lead", distance=8.5, height=3.4, shake=0.22),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 2.8), rotation_y=180, expression="angry", action="run", move_to=(0.0, 0.0, -1.8)),
                SceneCharacterState(id="kid", position=(0.0, 0.0, -2.4), rotation_y=0, expression="scared", action="kneel", look_at="lead"),
                SceneCharacterState(id="friend", position=(-3.4, 0.0, 2.2), rotation_y=80, expression="panic", action="cover_mouth", look_at="lead"),
            ],
            props=[],
            sfx=["footsteps", "heartbeat"],
            transition="cut",
        ),
        SceneConfig(
            id="s14_rule_violated",
            beat="escalation",
            location="main_street",
            duration=9.0,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.52,
            sky_anomaly=arc["sky_anomaly"],
            narration=arc["violation"],
            camera=CameraConfig(shot="dramatic_tilt_up", target_character="lead", distance=9.2, height=2.6, shake=0.34),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.8), rotation_y=180, start_expression="shocked", expression="panic", reaction_at=0.18, action="startle_jump", look_at="prop"),
                SceneCharacterState(id="kid", position=(-1.2, 0.0, 1.0), rotation_y=180, expression="panic", action="cover_mouth", look_at="prop"),
            ],
            props=[
                SceneProp(type="glowing_shadow", position=(0.0, 0.0, -4.8), scale=1.45, color=arc["climax_light"]),
                SceneProp(type="spotlight", position=(0.0, 0.0, 0.8), scale=1.25, color=arc["climax_light"]),
            ],
            sfx=["vine_boom", "gasp_sting"],
            transition="flash",
        ),
        SceneConfig(
            id="s15_intense_closeup",
            beat="escalation",
            location="main_street",
            duration=8.8,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.55,
            sky_anomaly=arc["sky_anomaly"],
            narration=arc["closeup_terror"],
            camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=5.2, height=2.6, shake=0.34),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.5), rotation_y=0, start_expression="shocked", expression="panic", reaction_at=0.24, action="step_back", look_at="camera"),
            ],
            props=[SceneProp(type="spotlight", position=(0.0, 0.0, 0.0), scale=1.3, color=arc["climax_light"])],
            sfx=["heartbeat", "riser"],
            transition="cut",
        ),

        # === ACT 5: INGENIOUS LOOPHOLE & UNDERGROUND / CONTROL ROOM TWIST ===
        SceneConfig(
            id="s16_loophole_outsmart",
            beat="chase",
            location="dark_alley",
            duration=9.5,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.42,
            narration=arc["loophole"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="friend", distance=8.2, height=3.3),
            characters=[
                SceneCharacterState(id="lead", position=(-1.2, 0.0, -1.0), rotation_y=75, start_expression="suspicious", expression="angry", reaction_at=0.22, action="talk", look_at="friend", speaking=True),
                SceneCharacterState(id="friend", position=(1.2, 0.0, -1.0), rotation_y=-75, start_expression="shocked", expression="talking", reaction_at=0.52, action="warn", look_at="lead", speaking=True),
                SceneCharacterState(id="kid", position=(0.0, 0.0, -2.3), rotation_y=0, expression="curious", action="crouch_hide"),
            ],
            props=[SceneProp(type="glowing_key", position=(0.0, 0.4, -1.5), scale=0.9)],
            sfx=["riser", "chime"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s17_secret_chamber_reveal",
            beat="chase",
            location=arc["secret_loc"],
            duration=9.4,
            mood="night",
            fog_density=0.18,
            narration=arc["chamber_reveal"],
            camera=CameraConfig(shot="two_shot_interaction", target_character="lead", secondary_character="elder", distance=8.6, height=3.6),
            characters=[
                SceneCharacterState(id="lead", position=(-1.6, 0.0, 1.2), rotation_y=70, start_expression="curious", expression="shocked", reaction_at=0.22, action="point_up", look_at="elder"),
                SceneCharacterState(id="elder", position=(1.8, 0.0, 1.0), rotation_y=-80, start_expression="suspicious", expression="shocked", reaction_at=0.28, action="startle_jump", look_at="lead"),
                SceneCharacterState(id="friend", position=(-2.8, 0.0, 2.0), rotation_y=60, expression="shocked", action="cover_mouth", look_at="elder"),
            ],
            props=[],
            sfx=["vine_boom", "chime"],
            transition="cross_dissolve",
        ),
        SceneConfig(
            id="s18_truth_confession",
            beat="chase",
            location=arc["secret_loc"],
            duration=9.6,
            mood="night",
            fog_density=0.15,
            narration=arc["confession"],
            camera=CameraConfig(shot="closeup_reaction", target_character="elder", distance=5.4, height=2.6),
            characters=[
                SceneCharacterState(id="elder", position=(0.0, 0.0, 0.6), rotation_y=0, start_expression="shocked", expression="scared", reaction_at=0.25, action="kneel", look_at="camera", speaking=True),
            ],
            props=[],
            sfx=["riser", "heartbeat"],
            transition="cut",
        ),

        # === ACT 6: ROOFTOP REVELATION & MORAL DILEMMA CLIFFHANGER ===
        SceneConfig(
            id="s19_rooftop_awakening",
            beat="climax",
            location="rooftop",
            duration=9.2,
            mood=arc["alert_mood"],
            streetlight_color=arc["climax_light"],
            fog_density=0.42,
            sky_anomaly=arc["sky_anomaly"],
            narration=arc["climax_sky"],
            camera=CameraConfig(shot="low_angle_sky", target_character="lead", distance=8.8, height=2.2, shake=0.35),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.8), rotation_y=180, expression="angry", action="point_up", look_at="sky"),
                SceneCharacterState(id="friend", position=(-2.2, 0.0, 1.5), rotation_y=165, expression="panic", action="step_back", look_at="sky"),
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
            duration=9.6,
            mood=arc["dusk_mood"],
            fog_density=0.2,
            narration=arc["outro_cta"],
            camera=CameraConfig(shot="closeup_reaction", target_character="lead", distance=5.3, height=2.6, shake=0.0),
            characters=[
                SceneCharacterState(id="lead", position=(0.0, 0.0, 0.4), rotation_y=0, start_expression="shocked", expression="suspicious", reaction_at=0.32, action="idle", look_at="camera"),
            ],
            props=[SceneProp(type="spotlight", position=(0.0, 0.0, 0.4), scale=1.2, color=arc["climax_light"])],
            sfx=["gasp_sting", "chime"],
            transition="fade",
        ),
    ]

    if 0 < target_duration <= 45:
        scenes = [scenes[0], scenes[3], scenes[15], scenes[19]]
    elif 45 < target_duration <= 105:
        scenes = [scenes[0], scenes[2], scenes[3], scenes[6], scenes[11], scenes[15], scenes[17], scenes[19]]

    # Intelligent film-direction pass: clean cuts within same location, dissolves across location changes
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
