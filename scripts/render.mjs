// usage: node scripts/render.mjs <CompositionId> [--final] [--style ink|soft] [--frames 0-299]
//   draft (default): 540x960, fast check of the whole cut.  --final: 1440x2560 (2K vertical), crf 16.
// Output: out/<CompositionId>/<draft|final>[_style].mp4  (voice and music are in the composition's <Audio> tracks)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
const args = process.argv.slice(2);
const id = args[0];
if (!id) { console.error("usage: node scripts/render.mjs <CompositionId> [--final] [--style name] [--frames a-b]"); process.exit(1); }
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const final = args.includes("--final");
const style = opt("--style");
const frames = opt("--frames");
const tmp = "D:/AnimatedShorts/.tmp";
fs.mkdirSync(tmp, { recursive: true });
fs.mkdirSync(`out/${id}`, { recursive: true });
const out = `out/${id}/${final ? "final" : "draft"}${style ? "_" + style : ""}.mp4`;
const cli = ["remotion", "render", "src/index.ts", id, out,
  "--codec=h264", final ? "--crf=16" : "--crf=23", `--scale=${final ? 4 / 3 : 0.5}`,
  "--gl=angle", "--concurrency=2", // higher concurrency runs out of GPU contexts and fails mid-render
  '--browser-executable="C:/Program Files/Google/Chrome/Application/chrome.exe"', // quoted: spawn uses a shell
  ...(style ? [`--props="${JSON.stringify({ style }).replace(/"/g, '\\"')}"`] : []), ...(frames ? [`--frames=${frames}`] : [])];
const r = spawnSync("npx", cli, { stdio: "inherit", shell: true, env: { ...process.env, TEMP: tmp, TMP: tmp } });
if (r.status === 0) console.log("\nwrote", out);
process.exit(r.status ?? 1);
