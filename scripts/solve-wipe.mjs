// Find where to plant a foreground "wipe" prop for a camera travel: it must be out of frame on the travel's first and
// last frames (and the shots either side), and cover the middle of the lens on as many in-between frames as possible.
// usage: node scripts/solve-wipe.mjs [story.ts] <travelStartFrame>
import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";

const src = process.argv.find((a) => a.endsWith(".ts")) ?? "src/videos/emuwar/story.ts";
const f0 = Number(process.argv.find((a) => /^\d+$/.test(a)));
const out = path.join(os.tmpdir(), `story-wipe-${Date.now()}.mjs`);
await build({ entryPoints: [src], bundle: true, format: "esm", platform: "node", outfile: out, logLevel: "error" });
const S = await import(pathToFileURL(out).href);
const tr = S.TRAVELS.find((t) => t[2] === f0);
if (!tr) { console.error("no travel starts at", f0, S.TRAVELS.map((t) => t[2])); process.exit(1); }
const [, , a, b] = tr;

const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const norm = (p) => { const l = Math.hypot(...p) || 1; return p.map((v) => v / l); };
const proj = (cam, p) => {
  const fw = norm(sub(cam.look, cam.pos)), r = norm(cross(fw, [0, 1, 0])), u = cross(r, fw), d = sub(p, cam.pos), z = dot(d, fw);
  const tv = Math.tan((cam.fov * Math.PI) / 360), th = tv * 9 / 16;
  return { x: 0.5 + dot(d, r) / z / th / 2, y: 0.5 - dot(d, u) / z / tv / 2, z };
};
const camF = (f) => S.camAt(S.shotAt(f).id, f);
// a clump of radius R and height H at (x, z): sample its outline
const clump = (x, z, R, H) => { const pts = []; for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2; for (const y of [0, H * 0.5, H]) pts.push([x + Math.cos(t) * R, y, z + Math.sin(t) * R]); } return pts; };
// visible if any outline point is in frame, or the lens is at/inside the clump (its points then fall behind the camera)
const visible = (cam, pts, cx, cz) => Math.hypot(cam.pos[0] - cx, cam.pos[2] - cz) < 3.2 ||
  pts.some((p) => { const q = proj(cam, p); return q.z > 0.1 && q.x > -0.05 && q.x < 1.05 && q.y > -0.05 && q.y < 1.05; });
const R = 1.6, H = 4.0;
/** the clump spans the middle third of the frame (it is between the lens and most of the picture) */
const covers = (cam, x, z) => {
  const qs = clump(x, z, R, H).map((p) => proj(cam, p)).filter((q) => q.z > 0.1);
  if (qs.length < 12) return false;
  const x0 = Math.min(...qs.map((q) => q.x)), x1 = Math.max(...qs.map((q) => q.x)), y0 = Math.min(...qs.map((q) => q.y));
  return x0 < 0.35 && x1 > 0.65 && y0 < 0.45;
};

const ends = [...Array.from({ length: 12 }, (_, i) => a - 24 + i * 2), ...Array.from({ length: 20 }, (_, i) => b + i * 2)]; // the shots either side
let best = null;
for (let fm = a + 2; fm < b - 2; fm++) for (const dist of [1.8, 2.2, 2.6, 3.0, 3.6, 4.4, 5.2, 6.2, 7.4]) for (const side of [-2.4, -1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4]) {
  const c = camF(fm), fwd = norm([c.look[0] - c.pos[0], 0, c.look[2] - c.pos[2]]), rt = [-fwd[2], 0, fwd[0]];
  const x = c.pos[0] + fwd[0] * dist - rt[0] * side, z = c.pos[2] + fwd[2] * dist - rt[2] * side;
  const pts = clump(x, z, R, H);
  if (ends.some((f) => visible(camF(f), pts, x, z))) continue;
  let n = 0; for (let f = a; f < b; f++) if (covers(camF(f), x, z)) n++;
  if (!best || n > best.n) best = { fm, dist, side, n, x: +x.toFixed(2), z: +z.toFixed(2) };
}
console.log(best ? `travel ${a}-${b}: plant at f ${best.fm}, dist ${best.dist}, side ${best.side} -> (${best.x}, ${best.z}), covers the lens on ${best.n} frames` : "no placement is hidden at both ends");
