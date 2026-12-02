// Screenshot the painted-figure preview page with headless Chrome.
// usage: node scripts/paint-preview.mjs out/painted/x.png [body|face] ['{"blink":0.5}'] [scholar|butcher|elder|woman|child|laborer]
//        node scripts/paint-preview.mjs out/painted/x.png cast lineup.json
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [outPng = "out/painted/preview.png", mode = "body", opts = "{}", pal = "scholar"] = process.argv.slice(2);
// cast mode: opts is a path to a JSON lineup file ([{pal, x, y, s, o}])
const spec = mode === "cast" ? fs.readFileSync(opts, "utf8") : "[]";
const dir = path.resolve(".tmp/paint");
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.dirname(path.resolve(outPng)), { recursive: true });
await build({ entryPoints: ["src/lib/painted/preview.ts"], bundle: true, format: "iife", outfile: path.join(dir, "preview.js"), logLevel: "error" });
fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><html><body style="margin:0;background:#000"><canvas id="c"></canvas><script src="preview.js"></script></body></html>`);
const url = pathToFileURL(path.join(dir, "index.html")).href + `?mode=${mode}&pal=${pal}&opts=${encodeURIComponent(mode === "cast" ? "{}" : opts)}&spec=${encodeURIComponent(spec)}`;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
execFileSync(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--screenshot=${path.resolve(outPng)}`, "--window-size=1080,1920",
  "--virtual-time-budget=3000", "--allow-file-access-from-files", url], { stdio: "ignore" });
console.log("wrote", outPng);
