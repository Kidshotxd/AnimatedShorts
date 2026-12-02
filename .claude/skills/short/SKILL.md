---
name: short
description: Make a ~55-70 s vertical animated story short (flat cartoon characters in a 3D toon world, word captions, narration) in this project, rendered with three.js + Remotion. Use when the user says "/short", "make a short about ...", "new video about ...", or asks for another animated short in the ink or soft style.
---

# /short: make an animated story short

Usage: `/short <topic> [style=ink|soft] [voice=am_michael] [length=60s]`

This project is a working copy of the MIT skill in `vendor/claude-animated-shorts/`. **Read
`vendor/claude-animated-shorts/SKILL.md` before the shot-plan step**: its pipeline, look values, camera grammar,
gotchas and readability traps all apply, EXCEPT the overrides below. Its "user rules" section was the original
author's; this user's rules are these:

## This user's rules (override the vendor SKILL.md)
- **Captions ON**: word captions via `src/lib/Captions.tsx`, styled by the preset in `src/lib/styles.ts`.
- **Look = style preset** (`ink` default, `soft`, or any added to `src/lib/styles.ts`). Never hard-code look values in a short.
- **Voice**: free local Kokoro via `npm run voice` (below). One steady tone. Default voice `am_michael`, speed 1.1.
- Language: whatever the user asks (default English). For non-English, pass `--lang` and `--whisper small --whisper-lang <code>`.
- Story, characters and script are always original. Jokes are real researched facts. Never copy a channel's script, characters or shots.
- Stop for approval after the script; after that, "just do it" through to the final render unless something is broken.
- Save after every step. Renders: draft first, final 2K only after the draft looks right.

## Pipeline (files for short `<name>`; lowercase, no spaces)
1. **Facts + script** → `shorts/<name>/SCRIPT.md` (facts with sources at top) and `shorts/<name>/script.txt` (only the
   spoken words; blank line = beat). Beat formula and ~3.7 words/s target: vendor SKILL.md step 2. **Show the script and wait for approval.**
2. **Voice** → `npm run voice -- shorts/<name>/script.txt public/shorts/<name> --voice am_michael --speed 1.1`
   writes `voice.wav` + `words.json` (word times in seconds). **If the user gives their own voiceover**, use it instead
   of TTS: `npm run voice -- shorts/<name>/script.txt public/shorts/<name> --audio <their file>` (any format; the
   script is optional and only fixes caption spelling), and plan shots to its timings. Check the printed words/s and duration; re-run with
   another `--speed` if it is off target. Fix any misheard word spellings in words.json by hand.
3. **Project copy**: `cp -r src/videos/bridge src/videos/<name>` and register it in `src/Root.tsx`:
   `<Composition id="<Name>Short" component={...} durationInFrames={ceil(voice seconds*30)+30} fps={30} width={1080} height={1920} defaultProps={{ style, words: "shorts/<name>/words.json", voice: "shorts/<name>/voice.wav" }} />`.
   Keep the headless fixes in `Bridge.tsx` (delayed kit release, post-mount `advance`, `preserveDrawingBuffer`) and the
   style/caption wiring. Rename exports so two shorts can coexist.
4. **Shot plan** in `src/videos/<name>/story.ts` timed to words.json (vendor SKILL.md step 4: SHOTS, XFADE, CAMS, KICKS,
   dofAt, FOREGROUND; every reaction lands 0-3 frames before its word). Captions sit at ~70 % height: keep faces and
   key props out of the 62-78 % band in close-ups.
   **Camera v2 (required; see `src/videos/emuwar/story.ts`)**: every camera key names its SUBJECT (world points of
   whatever the voice is talking about at that moment) and is solved with `frameCam`/`K(f0, f1, subj, {az, el, fill, y, roll})`
   instead of hand-placed positions. Rules studied from the reference: subject big and centred (fill 0.55-0.8 of the
   frame height, face around y 0.42, above the caption band); the lens never stops (each key drifts az/el/fill, i.e.
   an orbit plus push-in); a new framing on the word that names a new thing (every 1-2 s); blurred whip pans at scene
   changes (`WHIPS`, `whipAt`); low 3/4 angles, roll on punch lines. Share actor positions between story.ts and
   cast.ts (export them from story.ts) so the subject points are where the actors really are.
   **Motion (the reference's pace comes from this):** characters MOVE (march in, walk up to things, run) on shared
   `walkLine`-style paths exported from story.ts; the key's subject is that live position, so the camera tracks them.
   Within a scene, keys glide (`K(..., glideF)`: 8-30 f arcs around the subject, blended in yaw/pitch/distance) instead
   of cutting. Between nearby scenes, use `TRAVELS` (the lens flies over the land to the next scene, looking where it
   flies, motion-blurred, both casts on stage). Hard cuts only for punches (a flash, "opened fire"); whips only for
   far jumps in place or time.
   Foreground wipes (`WIPES`): a bush/tree clump that fills the lens mid-travel and vanishes behind itself (hidden cut).
   Place with `node scripts/solve-wipe.mjs <travel start frame>`, pick `until` from stills. Works only when the travel
   is mostly a move, not a big turn (a ~160 deg turn sweeps anything past in one frame: re-angle the next shot).
   Then run **`node scripts/check-framing.mjs src/videos/<name>/story.ts`**: it projects every key's subject on every
   frame and fails if anything leaves the safe area or is too small. Fix until it passes, then check stills for
   cameras clipping into scenery and foreground objects hiding the subject.
5. **World + characters**: `build.ts`, `paint.ts`, `world.ts`, `lights.ts` for the setting; `toon.ts`/`cast.ts` for the cast
   (vendor SKILL.md steps 5-6). Kenney CC0 models: `public/bridge/kenney/` (26 in use); ~470 more in
   `vendor/kenney/{nature-kit,fantasy-town-kit}/Models/` — copy any you need next to them and add to `KENNEY` in world.ts.
   Painted signs/posters: Canvas2D textures (text always correct), unlit material.
6. **Sound** (do it): copy `tools/emuwar_audio.py` to `tools/<name>_audio.py`, change the event times (copied from
   story.ts) and the score sections, run it with `.venv\Scripts\python` -> `public/shorts/<name>/mix.wav` (voice +
   ducked march score + SFX, -15 LUFS), and set the composition's `voice` prop to the mix. It reuses the vendor's
   DSP/instrument library; the music render is cached in `.tmp/` (pass `--music` to rebuild it).
7. **Look checks**: `npm run typecheck`, then stills:
   `$env:COMP="<Name>Short"; npm run stills -- out/<name>/x_ 30,300,900,1500 0.5`
   (PowerShell; `PROPS='{"style":"soft"}'` to try another look). Read the stills, compare with
   `vendor/claude-animated-shorts/references/frames/`, fix, repeat. Check every vendor "readability trap".
8. **Draft render**: `npm run render -- <Name>Short` → `out/<Name>Short/draft.mp4` (540x960). Sheet it with
   `ffmpeg -i draft.mp4 -vf "fps=1/3,scale=270:-1,tile=6x4" sheet.jpg` and look for blank, frozen or broken shots.
9. **Final**: `npm run render -- <Name>Short --final` → `out/<Name>Short/final.mp4` (1440x2560, ~10 min for 60 s).
   Optional QA: `python scripts/short_qa.py out/<Name>Short/final.mp4 out/<Name>Short/qa shots.json`.
10. **Deliver**: send the final mp4 (SendUserFile), note anything left rough, and suggest a title + description.

## Project gotchas (learned during setup, on top of the vendor list)
- Blank (sky-coloured) stills/frames mean the EffectComposer never drew: keep the post-mount `advance()` effect in Inner.
- `--concurrency=2` is required; higher runs out of GPU contexts and the render dies mid-way (`scripts/render.mjs` sets it).
- Temp bundles go to `D:/AnimatedShorts/.tmp` (scripts set it). It grows ~1.3 GB per bundle: when nothing is rendering,
  `npm run clean-tmp` (ask the user first).
- Final scale must be exactly 4/3 (`scripts/render.mjs` does it); Remotion rejects 1.3333 (height 2559.94 is not an integer).
- Text on paper lying on a table: the camera usually looks +z, so rotate the paper by PI around z or it reads upside down.
- Crossed-quad vegetation (wheat clumps) goes grey-lavender when lit by the two-tone shader: use an unlit material.
- Portrait frames are narrow (~25 deg across at fov 42): check that wide shots actually contain every subject.
- faster-whisper runs on CPU (no CUDA DLLs on this PC) and gets samples directly (its PyAV path is broken by version pins).
- Easel/sign legs in front of a painted face hide its text: keep them outside the face's width.
- Wheat/grass close-ups: slender stalks with small ears; fat ellipse ears read as blobs at close range.

## Painted style (storybook / historical drama look) — work in progress
A second engine for painted 2D scenes (no three.js): `src/lib/painted/`.
- `figure.ts`: `paintFigure(ctx, palette, opts)` draws any character on any frame. Look knobs: `outfit` robe|tunic,
  `build` slim|broad|burly, `jaw/full/len/eye/browW`, `beard`, `age`, `hat` band|wrap|cap|straw, `hair` bun|topknot|lady|kid,
  `fem`, `headScale` (kids), `locks`. Pose: `armL/armR` [shoulder, elbow] + `handL/handR` relax|fist|point|open|hidden,
  `POSES` (hang, hipsBoth, crossed, clasp, pointR, gripL), `mixPose(a, b, u)` to animate between them, `walkPose(phase)`,
  `stance`, `kneel`, `view: "back"` (over-the-shoulder). Face: blink, look, turn, tilt, brow, mouth, smile. Light: `light` ±1, `rim`.
  Palettes: scholar, butcher, elder, woman, child, laborer; `recolor(pal, robeHex)` for crowd variety.
- `figureSide.ts`: `paintFigureSide(ctx, pal, opts)` = the same characters in profile (`facing` ±1). Jointed legs
  (`legN/legF` [hip, knee]); the lowest foot/knee always touches the ground. `sideWalk(phase, stride)` + `strideLength(stride)`
  (move the figure strideLength*Hz*scale px/s so the feet don't slide), `KNEEL_SIDE`, `SEIZA_SIDE`.
- `lipsync.ts`: `mouthAt(words, t)` -> FigOpts.mouth from words.json timings, for whoever is speaking.
- `scenery.ts` (sky, far wall, ground, market house, trees, dust), `insert.ts` (hand-on-hilt insert, banners, jars).
- Layers that the camera pans/pushes must be painted over their whole margin (M) or edges show.
- Iterate on looks with `node scripts/paint-preview.mjs out/painted/x.png cast lineup.json` (a JSON list of {pal,x,y,s,o}).
- Each figure on a shared canvas adds grain over its own box: draw heroes on their own canvas.
- Example scene + shot grammar: `src/videos/painted/PaintedTest.tsx` (depth layers via `put`, per-shot DOF, focus dissolves,
  serif captions with a gold key word). Sound: `tools/painted_audio.py`.

## Storyloom (the studio UI)
Users may start a short from Storyloom (`npm run loom`): then `shorts/<id>/project.json` already exists (title, style,
voice, speed, look, composition id `<Id>Short`) and the voice may already be done. Use that composition id in Root.tsx so
the studio sees the build step as done. When you finish a new style, register it in `studio/styles.json` with a poster
and preview clip in `studio/assets/<id>/`.

## Fast pacing (the user's preference)
Shorts should be fast-paced: run voice.py with `--tighten` (tools/pauses.py: every silence cut to `--max-pause`, default
0.18 s; sentence ends 0.28 s) before timing, for the user's own voiceovers and for TTS. The raw take is kept as voice_raw.wav.
