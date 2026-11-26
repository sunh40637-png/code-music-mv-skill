---
name: code-music-mv
description: >-
  End-to-end workflow for creating code-generated music videos (MVs) and matching
  Douyin covers using HTML5 Canvas 2D, Headless Chrome, and FFmpeg (inspired by
  Win-Hao/music-mv). Use when the user asks to design art styles, build animated
  code MVs synced to an audio track and lyrics, fix lyric-to-video timing drift,
  or design matching 16:9 and 3:4 Douyin covers for a music video.
---

# Code-Generated Music MV & Douyin Cover Workflow

Use this runbook to produce programmatic HTML5 Canvas 2D music videos (paper
collage, retro 16-bit pixel art, risograph, etc.) and matching Douyin covers from
an audio file and lyrics — with zero video-diffusion models and zero npm/pip
dependencies.

## Prerequisites
- **Node.js 22+** (uses built-in `WebSocket` and `fetch` for Chrome DevTools Protocol)
- **Google Chrome** (Headless rendering)
- **FFmpeg** (audio slicing, contact sheet stitching, H.264/AAC muxing)
- **Python 3** (standard library only, for BPM & beat-phase measurement)

## 1. Visual Style Alignment First
- Never ask the user to choose an art style from text descriptions alone.
- Render an interactive Canvas preview showing the **exact same 2–3 key shots**
  across candidate styles (e.g., Risograph, Paper Collage, Crayon/Watercolor,
  Retro Pixel RPG) so the user selects visually.
- If the user asks for a short prototype (e.g., 20s) before the full MV, deliver
  both an interactive scrubbable preview and a real synced MP4.

## 2. Clean-Frame & Creative Copy Guardrails
- **Zero meta/explanatory copy**: Never put `MV`, `REC`, era/demographic labels
  (e.g., `90后`), version tags (`试看`), or character bio cards inside the video
  frames or cover art. Keep only the song title, diegetic in-world props, and lyrics.
- **Hybrid dynamic lyrics**:
  - Narrative verses: styled bottom karaoke-highlight strip (e.g., torn-paper
    highlighter sweep or retro RPG dialogue box).
  - Chorus hooks, punchlines, props (chalkboard countdown, chat bubble, red
    stamps), and poetic endings: **in-scene kinetic typography** — never display
    the same line in both the scene and bottom bar simultaneously.
- **Rich cinematography**: Vary framing (wide, push-in close-up, top-down,
  low-angle, split-screen, POV/interior) and place transitions cleanly inside
  inter-line breath gaps so transitions never block lyrics.

## 3. Exact Audio Sync Protocol (±0.1s)
> Full protocol: [references/audio-sync-protocol.md](./references/audio-sync-protocol.md)

- **Never estimate lyric timestamps from 30s+ audio clips** (causes 2–5s drift).
- Run [scripts/analyze_audio.py](./scripts/analyze_audio.py) to measure exact BPM,
  beat phase offset (`BEAT_SEC`, `BEAT_OFFSET`), and slice the target range into
  **6-second WAV chunks**.
- Listen to every 6-second chunk sequentially to record exact ±0.1s start/end
  timestamps for every lyric line, phrase split, and scene cut before coding scenes.

## 4. Canvas Craft & Character Anatomy Invariants
> Full checklist & patterns: [references/canvas-pitfalls.md](./references/canvas-pitfalls.md)

- **Pure-function timeline**: Expose `window.renderAt(t)` on `<canvas id="stage">`
  so any timestamp `t` renders deterministically (using seeded PRNG like
  `mulberry32`, never `Math.random()`).
- **Complete limbs in every pose**: Every character drawer must explicitly render
  both ears, both arms + hands, and both legs + shoes (no missing/amputated limbs).
- **Separate `beginPath()` per circle/arc**: Never chain disjoint `arc()` calls
  inside one path when stroking (Canvas draws stray chord lines across faces).
- **Clamp dynamic indices**: Always clamp slice/item counts with
  `Math.min(arr.length, ...)` so animated counters never draw literal `"undefined"`.

## 5. Mandatory Contact-Sheet Visual QA Before Full Render
- Before encoding the full MP4, capture keyframes using
  [scripts/render.mjs](./scripts/render.mjs) in `--contact` mode (6 frames for
  short demos, 24 frames across all scenes for full MVs) and stitch a grid with
  FFmpeg.
- Visually inspect every panel for:
  1. Missing/detached limbs or stray `arc()` lines
  2. Overlapping titles, props, or faces
  3. Literal `"undefined"` text or clipped copy
  4. Scene-to-lyric alignment at key vocal timestamps
- Fix all issues and re-verify affected frames before running `--mp4`.

## 6. Matching Douyin Covers & Portable Repo Archival
- **Matching covers**: Reuse the MV's exact Canvas character and brush modules to
  generate 3–4 cover concepts via [scripts/render_covers.mjs](./scripts/render_covers.mjs),
  exporting **both `16:9` (`1280×720`)** and **`3:4` (`900×1200`)** PNGs. Visually
  inspect every cover to guarantee zero title/face overlap.
- **Portable packaging**: Resolve paths with `fileURLToPath(import.meta.url)`
  (never hardcode absolute user paths); handle `/favicon.ico` 404s cleanly in
  local HTTP servers; add a `.gitignore` excluding temporary WAV slices and QA
  PNGs; default to `--private` GitHub repos when archiving unpublished audio/video.
