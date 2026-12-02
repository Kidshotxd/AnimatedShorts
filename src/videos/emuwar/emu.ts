// Our own cartoon emu, drawn in the cast's 600 x 1000 design space (soles at y = 975, 1000 units = 2.16 m, so the
// head sits ~1.7 m up). Same construction rules as toon.ts: plum ink outlines weighted away from the light, soft
// painted crescents, deadpan half-lidded eyes. Side view faces screen-right (cast.ts mirrors it); front view for
// close-ups. Modes: stand, walk, run (legs on `phase` 0..1), peck (head down to the ground, bobbing on `phase`).
import { Pen, INK, mul, mix, shade, thickAngle } from "./toon";

type P2 = [number, number];
export type EmuMode = "stand" | "walk" | "run" | "peck" | "chew";
export type EmuExpr = "neutral" | "smug" | "alarm" | "proud";
export type EmuOpts = { mode?: EmuMode; phase?: number; expr?: EmuExpr; lid?: number; light?: number; seed?: number; look?: number };

const FEATHER = "#5c4434", FEATHER_D = "#3f2e24", FEATHER_L = "#7a5c44";
const SKIN = "#8c97b4", SKIN_D = "#6a7591", BEAK = "#4a3c33", LEG = "#8e8676", LEG_D = "#6b6558", EYE = "#fffdf5";
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 91.7 + k * 271.3) * 43758.5453; return x - Math.floor(x); };
const rad = (d: number) => (d * Math.PI) / 180;

/** shaggy body: an ellipse whose lower half breaks into hanging feather tufts */
const bodyPts = (cx: number, cy: number, rx: number, ry: number, rot: number, seed: number, tufts = 11): P2[] => {
  const pts: P2[] = [], n = 96;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    let r = 1 + 0.025 * Math.sin(5 * t + seed);
    if (s > 0.1) { // lower half: tufts hang down, longer toward the tail (left)
      const k = (Math.sin(t * tufts) + 1) / 2;
      r += (0.05 + 0.13 * k) * s * (1 + 0.35 * Math.max(0, -c));
    }
    const x = rx * c * r, y = ry * s * r;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return pts;
};

/** eye with a lid: lid 0 open .. 1 shut; the deadpan default rests half shut */
const eye = (p: Pen, x: number, y: number, r: number, expr: EmuExpr, lid: number, look: number, skin: string) => {
  const base = expr === "alarm" ? 0 : expr === "smug" ? 0.55 : expr === "proud" ? 0.4 : 0.42;
  const L = Math.max(base, lid);
  const ry = expr === "alarm" ? r * 1.2 : r * 1.08;
  p.ell(x, y, r, ry, EYE, 3.5);
  if (L < 0.95) p.dot(x + r * 0.35 * look + (expr === "alarm" ? 0 : r * 0.1), y + ry * 0.2, expr === "alarm" ? r * 0.32 : r * 0.48);
  if (L > 0.02) { // lid: skin-coloured cap from the top down to L, ink line on its lower edge
    const yl = y - ry + 2 * ry * L, pts: P2[] = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; pts.push([x + (r + 2) * Math.cos(a), Math.min(yl, y + (ry + 2) * Math.sin(a))]); }
    pts.push([x + r + 2, yl], [x - r - 2, yl]);
    p.poly(pts, skin, 0);
    p.stroke([[x - r * 1.05, yl + (expr === "smug" ? 3 : 0)], [x + r * 1.05, yl - (expr === "smug" ? 4 : 0)]], 4.5);
  }
  p.ell(x, y, r, ry, null, 3.5);
};

/** bird leg: hip -> ankle (bends backward) -> foot, scaly lower leg, three toes */
const leg = (p: Pen, hip: P2, foot: P2, col: string, w: number, lift: number) => {
  const ank: P2 = [(hip[0] + foot[0]) / 2 - 34, (hip[1] + foot[1]) / 2 + 6];
  p.line([hip, ank], col, w * 1.35);
  p.line([ank, foot], col, w);
  const toe = (dx: number, dy: number) => p.line([foot, [foot[0] + dx, foot[1] + dy]], col, w * 0.6);
  if (lift > 0.3) { toe(30, 22); toe(18, 30); }
  else { toe(44, 2); toe(26, 8); toe(-16, 4); }
};

export const emuSide = (p: Pen, o: EmuOpts) => {
  const { mode = "stand", phase = 0, expr = "neutral", lid = 0, light = rad(-120), seed = 1, look = 0 } = o;
  const thick = thickAngle(light), two = Math.PI * 2;
  const run = mode === "run", walk = mode === "walk";
  const bob = run ? 22 * Math.abs(Math.sin(two * phase)) : walk ? 8 * Math.abs(Math.sin(two * phase)) : 0;
  const lean = run ? rad(-14) : walk ? rad(-6) : mode === "peck" ? rad(8) : rad(-4);
  const cx = 280, cy = 520 - bob, hip: P2 = [300, cy + 70];
  // ---- legs (far leg first, darker) ----
  const swing = (ph: number) => {
    if (run) { const s = Math.sin(two * ph); return { dx: 140 * s, up: Math.max(0, Math.cos(two * ph)) * 90 }; }
    if (walk) { const s = Math.sin(two * ph); return { dx: 80 * s, up: Math.max(0, Math.cos(two * ph)) * 35 }; }
    return { dx: ph < 0.5 ? -22 : 26, up: 0 };
  };
  for (const [ph, near] of [[phase + 0.5, false], [phase, true]] as const) {
    const s = swing(ph % 1), foot: P2 = [hip[0] + s.dx + 20, 975 - 6 - s.up];
    leg(p, [hip[0] + (near ? 10 : -6), hip[1]], foot, near ? LEG : LEG_D, 17, s.up / 90);
  }
  // feathered thigh
  p.ell(hip[0] + 4, hip[1] - 4, 44, 58, FEATHER_D, 6, 0, 360, -12);
  // ---- neck + head positions ----
  const pk = mode === "peck" ? 0.5 + 0.5 * Math.sin(two * phase) : 0;
  const chew = mode === "chew" ? Math.sin(two * phase * 2) : 0;
  const head: P2 = mode === "peck" ? [520 + 20 * pk, 640 + 250 * pk] : run ? [520, 250 + bob * 0.3] : [455, 190 + 4 * chew];
  const base: P2 = [cx + 130 * Math.cos(lean) + 10, cy - 70 + 130 * Math.sin(lean)];
  const mid: P2 = mode === "peck" ? [base[0] + 90, base[1] - 30 + 120 * pk] : [base[0] + (run ? 70 : 30), (base[1] + head[1]) / 2 + 10];
  const neck: P2[] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, s = 1 - t; neck.push([s * s * base[0] + 2 * s * t * mid[0] + t * t * head[0], s * s * base[1] + 2 * s * t * mid[1] + t * t * head[1]]); }
  // ---- body ----
  const bp = bodyPts(cx, cy, 182, 122, lean, seed);
  p.shadedFill(bp, FEATHER, FEATHER_D, light, 180, 0.4);
  p.clip(bp, () => { // feather strokes
    for (let i = 0; i < 16; i++) {
      const x = cx - 150 + 300 * rnd(seed, i), y = cy - 80 + 170 * rnd(seed, i + 40);
      p.stroke([[x, y], [x - 26, y + 40], [x - 18, y + 70]], 5, i % 3 ? FEATHER_D : FEATHER_L);
    }
  });
  p.inkRing(bp, 10, thick);
  // neck: bare blue skin with a shaggy brown collar at the base
  p.line(neck, SKIN, 40);
  p.stroke(neck.slice(2, 9).map(([x, y]) => [x - 9, y] as P2), 6, SKIN_D);
  p.ell(base[0] + 6, base[1] + 8, 52, 44, FEATHER, 7, 0, 360, -20);
  for (let i = 0; i < 5; i++) p.stroke([[base[0] - 30 + i * 16, base[1] + 20], [base[0] - 38 + i * 16, base[1] + 52]], 5, FEATHER_D);
  // ---- head ----
  const [hx, hy] = head, hr = 46, tilt = mode === "peck" ? 0.5 + 0.4 * pk : run ? 0.15 : 0;
  p.rot = [tilt, hx, hy];
  // beak
  const open = mode === "chew" ? 6 + 6 * Math.max(0, chew) : expr === "alarm" ? 10 : 0;
  p.poly([[hx + 30, hy - 4], [hx + 98, hy + 8 - open * 0.3], [hx + 32, hy + 12]], BEAK, 7);
  if (open > 0) p.poly([[hx + 32, hy + 12], [hx + 92, hy + 14 + open], [hx + 30, hy + 20]], BEAK, 6);
  const hp: P2[] = [];
  for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; hp.push([hx + hr * Math.cos(t), hy + hr * 0.86 * Math.sin(t)]); }
  p.shadedFill(hp, SKIN, SKIN_D, light, hr, 0.4);
  // fuzzy brown crown
  const crown: P2[] = [];
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.05 + 0.9 * (i / 10)); const r = hr * (i % 2 ? 1.12 : 0.98); crown.push([hx - 4 + r * Math.cos(a), hy - 6 + r * 0.86 * Math.sin(a)]); }
  crown.push([hx + hr * 0.75, hy - 10], [hx - hr * 0.9, hy - 4]);
  p.poly(crown, FEATHER, 0);
  p.inkRing(hp, 8, thick);
  eye(p, hx + 10, hy - 4, 17, expr, lid, look, SKIN);
  p.rot = null;
};

export const emuFront = (p: Pen, o: EmuOpts) => {
  const { mode = "stand", phase = 0, expr = "neutral", lid = 0, light = rad(-120), seed = 1, look = 0 } = o;
  const thick = thickAngle(light), two = Math.PI * 2;
  const chew = mode === "chew" ? Math.sin(two * phase * 2) : 0;
  const cx = 300, cy = 560;
  // legs
  for (const s of [-1, 1]) {
    const hip: P2 = [cx + s * 52, cy + 80], foot: P2 = [cx + s * 70, 968];
    const knee: P2 = [cx + s * 64, 800];
    p.line([hip, knee], s < 0 ? LEG_D : LEG, 22);
    p.line([knee, foot], s < 0 ? LEG_D : LEG, 17);
    for (const d of [-30, 0, 30]) p.line([foot, [foot[0] + d * 1.2 + s * 8, foot[1] + 4]], s < 0 ? LEG_D : LEG, 10);
  }
  // body
  const bp = bodyPts(cx, cy, 196, 138, 0, seed, 13);
  p.shadedFill(bp, FEATHER, FEATHER_D, light, 196, 0.4);
  p.clip(bp, () => {
    for (let i = 0; i < 18; i++) {
      const x = cx - 160 + 320 * rnd(seed, i), y = cy - 90 + 180 * rnd(seed, i + 40), s = x < cx ? 1 : -1;
      p.stroke([[x, y], [x + s * 14, y + 44], [x + s * 6, y + 76]], 5, i % 3 ? FEATHER_D : FEATHER_L);
    }
  });
  p.inkRing(bp, 10, thick);
  // neck
  const nb: P2 = [cx, cy - 100], nt: P2 = [cx + 4, 262 + 4 * chew];
  p.line([nb, [cx - 6, (nb[1] + nt[1]) / 2], nt], SKIN, 46);
  p.ell(cx, cy - 96, 66, 46, FEATHER, 7);
  for (let i = 0; i < 6; i++) p.stroke([[cx - 44 + i * 18, cy - 82], [cx - 50 + i * 18, cy - 52]], 5, FEATHER_D);
  // head (front): wide flat face, eyes on the sides, broad beak
  const hx = cx + 4, hy = 210 + 4 * chew, hr = 60;
  const hp: P2[] = [];
  for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; hp.push([hx + hr * Math.cos(t), hy + hr * 0.82 * Math.sin(t)]); }
  p.shadedFill(hp, SKIN, SKIN_D, light, hr, 0.4);
  const crown: P2[] = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.08 + 0.84 * (i / 12)); const r = hr * (i % 2 ? 1.1 : 0.97); crown.push([hx + r * Math.cos(a), hy - 4 + r * 0.82 * Math.sin(a)]); }
  crown.push([hx + hr * 0.8, hy - 14], [hx - hr * 0.8, hy - 14]);
  p.poly(crown, FEATHER, 0);
  p.inkRing(hp, 8, thick);
  eye(p, hx - 30, hy - 6, 18, expr, lid, look, SKIN);
  eye(p, hx + 30, hy - 6, 18, expr, lid, look, SKIN);
  // beak: broad flat bill seen head-on, a line for the mouth
  const open = mode === "chew" ? 4 + 8 * Math.max(0, chew) : expr === "alarm" ? 12 : 0;
  p.ell(hx, hy + 32, 30, 15 + open * 0.5, BEAK, 6);
  p.stroke([[hx - 26, hy + 32 + (expr === "smug" ? -3 : 0)], [hx, hy + 34 + open * 0.4], [hx + 26, hy + 32 + (expr === "smug" ? -7 : 0)]], 4, mix(BEAK, INK, 0.6));
};

export { shade, mul };
