# Setup (new PC)

AnimatedShorts makes vertical animated story shorts locally (three.js + Remotion). Claude Code writes each short;
everything else (rendering, narration, word timings) runs free on your PC.

## 1. Install these first (Windows)
- **Node.js** 22 or newer – https://nodejs.org
- **Python 3.12** – https://www.python.org (tick "Add to PATH"; the `py` launcher must work)
- **ffmpeg** – `winget install Gyan.FFmpeg`
- **Google Chrome** – used for headless GPU rendering
- **Git** – `winget install Git.Git`
- **Claude Code** (needs your own Claude account) – https://claude.com/claude-code, or the Claude desktop app's Code tab

## 2. Get the project
```powershell
git clone --recurse-submodules <repo-url> AnimatedShorts
cd AnimatedShorts
powershell -ExecutionPolicy Bypass -File setup.ps1
```
`setup.ps1` runs `npm install`, makes the Python venv in `.venv/`, and downloads the Kokoro voice model to `models/kokoro/`.
The Whisper model for word timings downloads by itself the first time you make narration.

## 3. Use it
- `npm run loom` – Storyloom studio at http://localhost:4747 (styles, projects, voice and render jobs)
- `npm run studio` – Remotion Studio live preview
- In Claude Code, opened in this folder: `/short <topic>` makes a new short.

`CLAUDE.md` has the project map and all commands. Included examples: `BridgeShort` (template), `EmuWarShort` (Toon
World reference), `ScammedSoccerLanternShort` (Lantern 2.5D reference), `PaintedTest`, `LanternTest`. The two
reference shorts come without their voiceovers, so they play silent.

## Your own shorts
Your projects go in `shorts/<name>/` and `public/shorts/<name>/`; those folders are git-ignored, so `git pull` never
touches them. To keep a short's code out of git as well, register it in `src/Root.local.tsx` (git-ignored, picked up
automatically) instead of `src/Root.tsx`, and add its `src/videos/<name>/` folder to `.gitignore`.
