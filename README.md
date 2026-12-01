# Tagalog 3D Block-Town Short-Form Story Video Generator

A reusable, modular pipeline that turns any **"Sa Bayang Ito..."** (*"In This Town..."*) Tagalog story premise or storyboard JSON into a ready-to-post **1080×1920 (9:16 vertical), 30fps, H.264 MP4** video for TikTok, YouTube Shorts, and Instagram Reels.

## Features
- **True 3D Stylized Block-Town Renderer (Three.js + Playwright):** Procedurally builds colorful block houses (with uniform, varied, or extreme skyscraper-vs-shack wealth modes), streets, crosswalks, pedestrian-yielding cars with headlight beams, ambient sidewalk townsfolk, flickering windows, weather particles (rain streaks & glowing spores), dynamic streetlights, sky anomalies (blinking/tracking giant sky eye, red moon, purple rift, storm flashes), and reactive story props.
- **Interactive Articulated 3D Characters & Live Faces:** Two-segment articulated elbows/knees + spine waist pivot, squash-and-stretch jumps, footstep dust puffs, live per-frame facial animation (natural blinking, pupil gaze tracking, multi-shape talking mouths, trembling scared teeth, sliding sweat drops), mid-scene reaction shifts (`start_expression` → `expression` at `reaction_at`), mutual character eye contact (`look_at`), and 3D comic pop-up emotes (`shock`, `question`, `chat`, `silence`, `sweat`, `angry`, `heart`).
- **Retention-Focused Camera Choreography:** Smooth eased wide establishing shots, conversational `two_shot_interaction` arcs, push-ins, dolly tracks, over-the-shoulder reveals, low-angle sky tilts, Vertigo dolly-zoom reaction close-ups, and Dutch-angle climax shake.
- **Natural Filipino/Tagalog Voiceover & Captions:** Powered by Microsoft Neural Filipino voices (`fil-PH-AngeloNeural` and `fil-PH-BlessicaNeural`) via `edge-tts`, paired with bold, kinetic 2–4 word Tagalog captions, procedural royalty-free background music, and SFX cues.
- **100% Reusable:** Generate new videos from any JSON file in `stories/` or directly from a single Tagalog `--rule` premise.

---

## Project Structure

```text
├── generate_video.py                   # Single-command CLI entrypoint
├── requirements.txt                    # Python dependencies
├── stories/
│   ├── story_01_bawal_tumingala.json   # Bawal tumingala pagkatapos ng alas-sais
│   ├── story_02_taas_ng_bahay.json     # Taas ng bahay = yaman mo
│   └── story_03_bawal_magsalita.json   # Kapag nag-red ang poste, bawal magsalita
├── src/
│   ├── story_schema.py                 # Pydantic storyboard schema & validator
│   ├── story_generator.py              # Converts a Tagalog --rule into a 4-beat storyboard JSON
│   ├── audio.py                        # Tagalog TTS, word timing, procedural BGM & SFX mixer
│   ├── assemble.py                     # FFmpeg concat, kinetic ASS captions, H.264 MP4 export
│   └── renderer/
│       ├── render_scenes.py            # Headless Chrome (Playwright) 30fps frame capture -> FFmpeg
│       ├── scene.html                  # 1080x1920 Three.js WebGL host
│       ├── block_town.js               # Procedural 3D block-town, lighting, sky anomalies & props
│       ├── block_character.js          # Articulated 3D block characters & facial expressions
│       ├── camera_rig.js               # Vertical 9:16 camera shots & motion easing
│       └── vendor/three.min.js         # Local Three.js bundle (offline-capable)
└── output/                             # Rendered vertical MP4 videos
```

---

## Setup

### 1. Create Virtual Environment & Install Dependencies
```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

> **Note:** `imageio-ffmpeg` bundles a full FFmpeg binary automatically (including `libass` for captions), and Playwright automatically uses your locally installed **Google Chrome** or **Microsoft Edge**—no separate Chromium or FFmpeg install is needed.

---

## Quick Start: Web UI Dashboard

Launch the local creator studio to generate **3-minute (~180s, 20-scene)** Tagalog story videos, edit scripts scene-by-scene, track live render progress, and watch your video inside a **9:16 TikTok Phone Preview Player** (with safe-zone UI overlay) before uploading:

```powershell
.\.venv\Scripts\python.exe app.py
```

Then open **http://127.0.0.1:8000** in your browser.

---

## CLI Usage Examples

### 1. Render an Existing Tagalog Story JSON
```powershell
.\.venv\Scripts\python.exe generate_video.py --story stories/story_01_bawal_tumingala.json
```
Outputs `output/story_01_bawal_tumingala.mp4`.

Render the other included stories:
```powershell
.\.venv\Scripts\python.exe generate_video.py --story stories/story_02_taas_ng_bahay.json
.\.venv\Scripts\python.exe generate_video.py --story stories/story_03_bawal_magsalita.json
```

### 2. Generate a Brand-New Story Directly from a Tagalog Rule
```powershell
.\.venv\Scripts\python.exe generate_video.py --rule "ang anino ng bawat tao ay may sariling buhay pagsapit ng hatinggabi" --out output/anino_town.mp4
```

You can also save the auto-generated storyboard JSON so you can tweak scenes/camera angles afterward:
```powershell
.\.venv\Scripts\python.exe generate_video.py --rule "bawal ngumiti kapag umuulan" --save-story stories/story_04_bawal_ngumiti.json
```

### 3. Switch Filipino Voice
Available neural voices via `edge-tts`:
- `fil-PH-AngeloNeural` (Male, conversational Filipino storyteller — default)
- `fil-PH-BlessicaNeural` (Female, expressive Filipino storyteller)

```powershell
.\.venv\Scripts\python.exe generate_video.py --story stories/story_01_bawal_tumingala.json --voice fil-PH-BlessicaNeural
```

---

## TTS Fallback Options
`src/audio.py` defaults to `edge-tts` (free Microsoft Neural Filipino TTS, requires internet). If you need an alternative:
1. **`gTTS` (`tl`):** `pip install gTTS` and swap `_synthesize_edge_tts` with `gTTS(text, lang="tl").save(mp3_path)`.
2. **Offline Windows SAPI (`pyttsx3`):** `pip install pyttsx3` for fully offline synthesis when no internet connection is available.
3. **ElevenLabs / OpenAI TTS:** Replace `_synthesize_edge_tts` in `src/audio.py` to call your preferred API and save `mp3_path` — the rest of the pipeline (timing, captions, BGM ducking, SFX, 3D rendering, and FFmpeg assembly) works unchanged.
