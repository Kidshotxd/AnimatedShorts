# Storyloom studio

The local studio for this project: pick a style, write a script or drop in your own voiceover, and run the pipeline
(voice → scenes with Claude Code → draft → final 2K) from one page. Everything runs on this PC.

```powershell
npm run loom
```

Then open http://localhost:4747.

## Pages
- **Create**: title, script or voiceover upload, style, narrator, speed, length and look. **Create project** writes
  `shorts/<id>/project.json` and `script.txt` (plus `voiceover.<ext>` if you uploaded one).
- **Project**: the 9:16 player (switch between final, draft and other renders), then the five steps:
  1. **Story**: edit and save the script, or replace the voiceover.
  2. **Voice & timing**: runs `tools/voice.py`: Kokoro narration, or your recording levelled, both timed word by word.
     **Cut long pauses** (on by default) shortens every silence to the max-pause slider value (sentence ends keep about
     0.1 s more) before timing, for fast pacing. The untouched take stays as `voice_raw.wav` for an A/B listen.
  3. **Scenes & camera**: the part Claude Code does. Copy the prompt into Claude Code in this folder. The step turns
     green once the composition (`<Id>Short`) is registered in `src/Root.tsx`.
  4. **Draft render**: `scripts/render.mjs <Comp>`, 540×960, with live progress.
  5. **Final render**: `scripts/render.mjs <Comp> --final`, 1440×2560.
- **Styles**: every registered style, with its preview, defaults and an example project.
- **Library**: every render, newest first.

Only one render runs at a time, because the GPU allows only one. The jobs and their logs stay in the sidebar while you browse.

## Adding a style
A style is an entry in [`styles.json`](styles.json) plus `assets/<id>/poster.jpg` and `assets/<id>/preview.mp4`
(a muted 9:16 loop of about 10 s at 540 px wide). Fields:

| field | meaning |
|---|---|
| `id`, `name`, `tagline`, `description` | shown on the cards and the Styles page |
| `engine` | what renders it (for example "three.js + Remotion", "Canvas painter + Remotion") |
| `accent` | the style's colour |
| `looks` | named variants (the first is the default) |
| `defaults` | `voice`, `speed`, `length` preselected on Create |
| `example` | id of a project that shows the style |
| `brief` | the Claude Code prompt for step 3. Placeholders: `{id}`, `{title}`, `{composition}`, `{voiceNote}` |

The easiest way to add one is to give Claude Code a reference video (**Styles → How to add one** has the prompt).
New styles appear on Create and Styles without a restart.

## Files
- `server.mjs`: plain Node server with no dependencies. It serves the UI and `/api` (styles, projects, jobs over SSE)
  and `/media` (out/, public/, assets/ with range requests).
- `app/`: the UI (`index.html`, `app.css`, `app.js`, `logo.svg`). It's plain JS with no build step.
