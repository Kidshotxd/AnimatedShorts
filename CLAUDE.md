# AnimatedShorts

Vertical animated story shorts (flat cartoon characters in a 3D toon world, word captions, narration), made by
Claude Code and rendered locally with three.js inside Remotion. No AI video generator; everything is free/local
except the Claude usage. To make a video: `/short <topic>` (see `.claude/skills/short/SKILL.md`).

## Map
- `studio/` – **Storyloom**, the local studio UI (`npm run loom` -> http://localhost:4747): styles, projects, voice and
  render jobs. Styles are registered in `studio/styles.json` (+ `studio/assets/<id>/`). See `studio/README.md`.
- `src/lib/painted/` – the Painted Drama engine (code-painted figures, front/back/side, scenery, inserts, lip sync).
- `src/Root.tsx` – every short registered as a Composition (props: `style`, `words`, `voice`, `music`).
  `src/Root.local.tsx` (git-ignored, optional) registers personal shorts that are kept out of the shared repo;
  personal shorts' `src/videos/<name>/` folders are listed in `.gitignore`. Setup for a new PC: `SETUP.md`.
- `src/lib/styles.ts` – look presets (`ink`, `soft`): outlines, lens blur, bloom, grade, caption style. Add new looks here.
- `src/lib/Captions.tsx` – word-timed 1-2 word captions from words.json.
- `src/videos/bridge/` – the template short (from the vendor repo, plus headless-render fixes and style/caption wiring).
  New shorts are copies of it in `src/videos/<name>/`.
- `tools/voice.py` – Kokoro TTS + faster-whisper word timings (`npm run voice`). Python venv in `.venv/`, models in `models/`.
- `scripts/` – `render.mjs` (draft/final), `bridge-stills.mjs` (stills; `COMP`/`PROPS` env), vendor QA/sheet helpers.
- `shorts/<name>/` – per-short script and notes. `public/shorts/<name>/` – its voice.wav + words.json.
- `vendor/claude-animated-shorts/` – the upstream MIT skill: full pipeline, look values, style references. Read-only.
- `vendor/kenney/` – Kenney CC0 model packs (Nature Kit, Fantasy Town Kit).
- `out/` – stills and renders. `.tmp/` – Remotion bundle temp (large; safe to delete when not rendering).

## Commands (PowerShell, from this folder)
- `npm run loom` – Storyloom studio (the UI for the whole pipeline).
- `npm run studio` – live preview in the browser (Remotion Studio).
- `npm run voice -- shorts/x/script.txt public/shorts/x --voice am_michael` – narration + word timings.
- `npm run stills -- out/x/s_ 30,300,900 0.5` – quick stills (`$env:COMP="XShort"`, `$env:PROPS='{"style":"soft"}'`).
- `npm run render -- XShort` (draft) / `npm run render -- XShort --final` (2K).
- `npm run typecheck`

## Requirements on this PC
Node 26, Python 3.12 (venv), ffmpeg, Google Chrome (used for headless rendering with GPU/ANGLE).
