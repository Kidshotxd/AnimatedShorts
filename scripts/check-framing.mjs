// Framing check: for every frame, project the active camera key's subject points through that frame's camera and
// fail if any leaves the safe area or the subject is too small to read.
// usage: node scripts/check-framing.mjs [src/videos/emuwar/story.ts] [--all]   (--all prints every key, not only failures)
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";

const src = process.argv.find((a) => a.endsWith(".ts")) ?? "src/videos/emuwar/story.ts";
const all = process.argv.includes("--all");
const out = path.join(os.tmpdir(), `story-check-${Date.now()}.mjs`);
await build({ entryPoints: [src], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error" });
const S = await import(pathToFileURL(out).href);

const ASPECT = 9 / 16, SAFE = { x0: 0.04, x1: 0.96, y0: 0.03, y1: 0.97 }, MIN_FILL = 0.18;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const project = (cam, p) => {
  const fw = norm(sub(cam.look, cam.pos));
  let r = norm(cross(fw, [0, 1, 0])), u = cross(r, fw);
  const c = Math.cos(cam.roll), s = Math.sin(cam.roll); // camera.rotateZ(roll)
  [r, u] = [r.map((v, i) => v * c + u[i] * s), u.map((v, i) => v * c - r[i] * s)];
  const d = sub(p, cam.pos), z = dot(d, fw);
  const tv = Math.tan((cam.fov * Math.PI) / 360), th = tv * ASPECT;
  return { x: 0.5 + dot(d, r) / z / th / 2, y: 0.5 - dot(d, u) / z / tv / 2, z };
};

const inWhip = (f) => S.whipAt(f).blur > 0;
const groups = new Map();
for (let f = 0; f < S.TOTAL; f++) {
  if (inWhip(f)) continue;
  const sj = S.subjectsAt(f);
  if (!sj) continue;
  const id = S.shotAt(f).id, cam = S.camAt(id, f);
  const ps = sj.pts.map((p) => project(cam, p));
  const x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x));
  const y0 = Math.min(...ps.map((p) => p.y)), y1 = Math.max(...ps.map((p) => p.y));
  const bad = [];
  if (ps.some((p) => p.z <= 0.05)) bad.push("behind camera");
  if (x0 < SAFE.x0 || x1 > SAFE.x1) bad.push(`x ${x0.toFixed(2)}..${x1.toFixed(2)}`);
  if (y0 < SAFE.y0 || y1 > SAFE.y1) bad.push(`y ${y0.toFixed(2)}..${y1.toFixed(2)}`);
  if (Math.max(y1 - y0, (x1 - x0) * ASPECT) < MIN_FILL) bad.push(`small ${(y1 - y0).toFixed(2)}`);
  const k = `${id}@${sj.key}`;
  const g = groups.get(k) ?? { id, key: sj.key, n: 0, fails: [], x0: 9, x1: -9, y0: 9, y1: -9, hMin: 9 };
  g.n++; g.x0 = Math.min(g.x0, x0); g.x1 = Math.max(g.x1, x1); g.y0 = Math.min(g.y0, y0); g.y1 = Math.max(g.y1, y1); g.hMin = Math.min(g.hMin, y1 - y0);
  if (bad.length) g.fails.push(`f${f}: ${bad.join(", ")}`);
  groups.set(k, g);
}
let failed = 0;
for (const g of groups.values()) {
  const line = `shot ${String(g.id).padStart(2)} key f${String(g.key).padEnd(5)} x ${g.x0.toFixed(2)}..${g.x1.toFixed(2)}  y ${g.y0.toFixed(2)}..${g.y1.toFixed(2)}  minH ${g.hMin.toFixed(2)}`;
  if (g.fails.length) { failed++; console.log(`FAIL ${line}  (${g.fails.length}/${g.n} f)  first: ${g.fails[0]}  last: ${g.fails[g.fails.length - 1]}`); }
  else if (all) console.log(`ok   ${line}`);
}
console.log(failed ? `\n${failed} camera key(s) lose their subject.` : `\nall ${groups.size} camera keys keep their subject in frame.`);
process.exit(failed ? 1 : 0);
