// Painted storybook figures, drawn entirely in code (Canvas2D vector shapes), for the "painted" style:
// flat shapes + soft gradient shading, a soft terminator and core shadow away from the key light, cast shadows (hair on
// forehead, jaw on neck, sleeves on the body), a warm rim on the lit edge, thin warm line art, fabric folds, hair
// strands, and a grain pass clipped to the figure.
// Coordinates: feet at (0, 0), y up is negative, a standing adult is ~1000 units tall (head ~140: ~7 heads).
// Rig: every input is a number or a small enum, so the same function draws any character on any frame:
//   look  (who): outfit robe|tunic, build slim|broad|burly, face shape knobs, beard, age, hat, hair, fem, headScale
//   pose  (what): arms [shoulder, elbow] + hand shapes, step (walk), bob, kneel, view front|back
//   face  (when): blink, gaze, turn, tilt, brow, mouth, smile, breath, sway
// Sides: s = -1 is the figure's screen-left side, +1 its screen-right side (front view).

export type Palette = {
  skin: string; skinShade: string; blush: string; hair: string; hairHi: string;
  robe: string; robeShade: string; robeHi: string; trim: string; inner: string; sash: string; shoes: string;
  line: string; rim: string; shadowTint: string; tie: string; pants?: string; wrap?: string; lips?: string;
};
const BASE = {
  line: "#2b1a14", rim: "#ffcf96", shadowTint: "#3b3156",
};
export const PALETTES = {
  scholar: {
    ...BASE, skin: "#f3dfc8", skinShade: "#c99a82", blush: "#e3a08e", hair: "#231c1b", hairHi: "#74625a",
    robe: "#7189ac", robeShade: "#3f4f72", robeHi: "#b3c3da", trim: "#36435f", inner: "#ece2cf", sash: "#d6bd88", shoes: "#2d2622", tie: "#56698a",
  },
  butcher: { // burly tunic man: open collar shows the chest (inner = skin)
    ...BASE, skin: "#dba57a", skinShade: "#98603f", blush: "#cf8268", hair: "#2b1f18", hairHi: "#6a5040",
    robe: "#a8743f", robeShade: "#6a4626", robeHi: "#d8a96d", trim: "#5e3c1f", inner: "#dba57a", sash: "#4a3624", shoes: "#3a2a20",
    line: "#2e1a10", shadowTint: "#3d2a30", tie: "#7a2f22", pants: "#7d6a4c", wrap: "#c8b48c",
  },
  elder: {
    ...BASE, skin: "#e9c9a6", skinShade: "#ad7f60", blush: "#d99a84", hair: "#c9c2b6", hairHi: "#f2ede4",
    robe: "#8c8270", robeShade: "#57503f", robeHi: "#bdb39e", trim: "#4a4236", inner: "#e4dac4", sash: "#5c5040", shoes: "#2d2622", tie: "#6a5a44",
  },
  woman: {
    ...BASE, skin: "#f5e0cc", skinShade: "#cf9f86", blush: "#e99a8a", hair: "#1e1716", hairHi: "#6e5a54",
    robe: "#b0605a", robeShade: "#6c3230", robeHi: "#e09a88", trim: "#5a2826", inner: "#efe3cf", sash: "#e0c08a", shoes: "#2d2622", tie: "#c99a4a", lips: "#c05a50",
  },
  child: {
    ...BASE, skin: "#f4dcc4", skinShade: "#cc9a7e", blush: "#ee9a84", hair: "#221a18", hairHi: "#6a5850",
    robe: "#c4553e", robeShade: "#7c2e22", robeHi: "#ec8e6c", trim: "#5e2418", inner: "#efe3cf", sash: "#e0b860", shoes: "#2d2622", tie: "#c4553e",
  },
  laborer: {
    ...BASE, skin: "#e0b08a", skinShade: "#a06a4a", blush: "#d48a70", hair: "#271d18", hairHi: "#6a5444",
    robe: "#6f7f62", robeShade: "#46523e", robeHi: "#a3b090", trim: "#3a4432", inner: "#e6d8bc", sash: "#5a4a36", shoes: "#3a2a20",
    tie: "#5a4a36", pants: "#6e5e48", wrap: "#cbb994",
  },
} satisfies Record<string, Palette>;
/** a palette with other clothes colours: robe base + its shade/highlight/trim */
export const recolor = (p: Palette, robe: string, extra: Partial<Palette> = {}): Palette => ({
  ...p, robe, robeShade: mixHex(robe, "#1d1830", 0.45), robeHi: mixHex(robe, "#fff4e0", 0.38), trim: mixHex(robe, "#120c10", 0.55), ...extra,
});

export type Arm = [number, number]; // [shoulder, elbow] radians: 0,0 = hanging; + shoulder swings the arm outward; the
                                   // forearm points at shoulder+elbow (negative elbow folds it in across the body)
export type HandPose = "relax" | "fist" | "point" | "open" | "hidden";
export type Look = {
  outfit?: "robe" | "tunic" | "suit" | "shirt" | "jacket" | "jumpsuit" | "hoodie"; // the last four: modern dress (modern.ts)
  build?: "slim" | "broad" | "burly";
  jaw?: number; // 0 pointed .. 1 square
  full?: number; // 0 lean .. 1 full cheeks
  len?: number; // -1 short .. 1 long lower face
  eye?: number; // 0 narrow .. 1 large
  browW?: number; // 0 thin .. 1 heavy
  beard?: "none" | "stubble" | "moustache" | "goatee" | "full";
  age?: number; // 0 .. 1 (lines, greyer beard, slight stoop)
  hat?: "none" | "band" | "wrap" | "cap" | "straw";
  hatCol?: string;
  hair?: "bun" | "topknot" | "lady" | "kid" | "short" | "side" | "buzz" | "bob" | "pony";
  glasses?: boolean;
  shades?: boolean; // dark sunglasses
  tie?: boolean; // a necktie on a shirt (suits always have one)
  badge?: string; // text on a jacket chest/back or a jumpsuit pocket
  locks?: boolean; // long temple locks (the hero)
  fem?: boolean;
  headScale?: number; // > 1 for children
};
export type FigOpts = Look & {
  blink?: number; // 0 open .. 1 closed
  look?: [number, number]; // gaze -1..1 (x right, y down)
  turn?: number; // head turn -1..1 (+ = towards viewer's right)
  tilt?: number; // head tilt, radians
  breath?: number; // 0..1 phase
  sway?: number; // -1..1 hair/cloth sway
  mouth?: number; // 0 closed .. 1 open
  smile?: number; // -1 scowl .. 1 grin
  brow?: number; // -1 frown .. +1 raised
  light?: number; // +1 key light from the right, -1 from the left
  rim?: number; // rim-light strength (1 normal, 2 strong backlight)
  sword?: boolean;
  view?: "front" | "back";
  armL?: Arm; armR?: Arm; handL?: HandPose; handR?: HandPose;
  front?: -1 | 1; // which arm is drawn on top when they cross
  step?: number; // walk: -1..1 (+ = the screen-right foot is lifted)
  bob?: number; // body offset (walk bounce), units
  kneel?: number; // 0..1
  stance?: number; // 0 feet together .. 1 wide, planted stance
};

import { isModern, isModernHair, paintFigureModern, paintModernArm, paintModernHair, paintGlasses } from "./modern";

// ------------------------------------------------------------------ helpers
type C = CanvasRenderingContext2D;
export type Pt = [number, number];
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const hexToRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mixHex = (a: string, b: string, u: number) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return "#" + A.map((v, i) => Math.round(lerp(v, B[i], u)).toString(16).padStart(2, "0")).join("");
};
export const rgba = (h: string, a: number) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; };
/** canvas blur radii are in device pixels and ignore the transform: scale them with the current zoom */
const zoom = (c: C) => { const m = c.getTransform(); return Math.hypot(m.a, m.b); };
export const blur = (c: C, units: number) => { c.filter = `blur(${Math.max(0.3, units * zoom(c)).toFixed(2)}px)`; };

type Seg = Pt | ["q", number, number, number, number] | ["c", number, number, number, number, number, number];
export const path = (segs: Seg[], close = true) => {
  const p = new Path2D();
  segs.forEach((s, i) => {
    if (s.length === 2) { if (i === 0) p.moveTo(s[0], s[1]); else p.lineTo(s[0], s[1]); }
    else if (s[0] === "q") p.quadraticCurveTo(s[1], s[2], s[3], s[4]);
    else p.bezierCurveTo(s[1], s[2], s[3], s[4], s[5], s[6]);
  });
  if (close) p.closePath();
  return p;
};
/** smooth closed outline through points (midpoint quadratics) */
export const smoothPath = (pts: Pt[]) => {
  const p = new Path2D(), n = pts.length, mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]); p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const a = pts[i], m = mid(a, pts[(i + 1) % n]); p.quadraticCurveTo(a[0], a[1], m[0], m[1]); }
  p.closePath(); return p;
};
/** a limb / sleeve tube along a joint chain with a half-width per joint; round or flat ends */
export const tube = (pts: Pt[], hw: number[], capStart = true, capEnd = true) => {
  const P: Pt[] = [], Wd: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 6; k++) {
    const u = k / 6; P.push([lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]); Wd.push(lerp(hw[i], hw[i + 1], u));
  }
  P.push(pts[pts.length - 1]); Wd.push(hw[hw.length - 1]);
  const nrm = (i: number): Pt => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  const Lf: Pt[] = [], Rt: Pt[] = [];
  P.forEach((p, i) => { const n = nrm(i); Lf.push([p[0] + n[0] * Wd[i], p[1] + n[1] * Wd[i]]); Rt.push([p[0] - n[0] * Wd[i], p[1] - n[1] * Wd[i]]); });
  const cap = (i: number, dir: 1 | -1): Pt[] => { // arc around P[i] from the left side to the right side, bulging along dir
    const n = nrm(i), t: Pt = [n[1] * -1 * dir, n[0] * dir], r = Wd[i], out: Pt[] = [];
    for (let k = 1; k < 6; k++) { const a = (k / 6) * Math.PI; out.push([P[i][0] + n[0] * r * Math.cos(a) + t[0] * r * Math.sin(a) * -1, P[i][1] + n[1] * r * Math.cos(a) + t[1] * r * Math.sin(a) * -1]); }
    return out;
  };
  const last = P.length - 1;
  const ring: Pt[] = [...Lf, ...(capEnd ? cap(last, 1) : []), ...Rt.reverse(), ...(capStart ? cap(0, -1).reverse().map((q) => q) : [])];
  // flat ends keep their corners sharp-ish: duplicate them so the smoothing doesn't round them off
  if (!capEnd) ring.splice(Lf.length, 0, Lf[Lf.length - 1], Rt[0]);
  return smoothPath(ring);
};
export const bbox = (pts: Pt[], pad = 0) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, y0: Math.min(...ys) - pad, y1: Math.max(...ys) + pad };
};

type Box = { x0: number; x1: number; y0: number; y1: number };
let RIMK = 1; // rim strength for the figure being painted
export const setRim = (k: number) => { RIMK = k; };
/** paint a lit volume: base gradient across the light, soft terminator + core shadow on the far side, top occlusion,
 *  a soft warm rim along the lit contour (fading towards the middle), then optional line art */
export const paintShape = (c: C, p: Path2D, o: Box & {
  base: string; shade: string; hi?: string; rim?: string; L: number; core?: number; rimW?: number; line?: string; lineW?: number; occl?: number; occlH?: number; tint?: string;
}) => {
  const { L, x0, x1, y0, y1 } = o, w = x1 - x0, h = y1 - y0, lit = L > 0 ? x1 : x0, far = L > 0 ? x0 : x1;
  const g = c.createLinearGradient(lit, 0, far, 0);
  g.addColorStop(0, o.hi ?? o.base); g.addColorStop(0.4, o.base); g.addColorStop(1, o.shade);
  c.fillStyle = g; c.fill(p);
  c.save(); c.clip(p);
  const core = o.core ?? 0.5;
  if (core > 0) { // soft terminator band + cool core shadow
    blur(c, w * 0.08);
    const tc = o.tint ?? o.shade, gc = c.createLinearGradient(lit, 0, far, 0);
    gc.addColorStop(0, rgba(tc, 0)); gc.addColorStop(0.5, rgba(tc, 0)); gc.addColorStop(0.72, rgba(tc, core * 0.85)); gc.addColorStop(1, rgba(tc, Math.min(1, core * 1.1)));
    c.fillStyle = gc; c.fillRect(x0 - w, y0 - h, w * 3, h * 3);
    c.filter = "none";
  }
  if (o.occl) {
    const hh = o.occlH ?? h * 0.25, ga = c.createLinearGradient(0, y0, 0, y0 + hh);
    ga.addColorStop(0, rgba(o.tint ?? "#2a1e30", o.occl)); ga.addColorStop(1, rgba(o.tint ?? "#2a1e30", 0));
    c.fillStyle = ga; c.fillRect(x0 - 10, y0 - 10, w + 20, hh + 10);
  }
  if (o.rim && RIMK > 0) {
    const rw = (o.rimW ?? 5) * (0.6 + 0.4 * RIMK), gr = c.createLinearGradient(lit, 0, lerp(lit, far, 0.45), 0);
    gr.addColorStop(0, rgba(o.rim, Math.min(1, 0.85 * RIMK))); gr.addColorStop(0.3, rgba(o.rim, Math.min(1, 0.4 * RIMK))); gr.addColorStop(1, rgba(o.rim, 0));
    blur(c, rw * 0.5); c.strokeStyle = gr; c.lineWidth = rw * 2; c.stroke(p); c.filter = "none";
  }
  c.restore();
  if (o.line) { c.strokeStyle = o.line; c.lineWidth = o.lineW ?? 2; c.lineJoin = "round"; c.stroke(p); }
};
/** soft painted blob inside the current clip (cast shadows, blush, glints) */
export const soft = (c: C, col: string, x: number, y: number, rx: number, ry: number, rot = 0, b = 0.35) => {
  blur(c, Math.min(rx, ry) * b * 2); c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); c.filter = "none";
};
/** a tapered brush stroke along a quadratic curve (fold lines, strands, lids) */
export const stroke = (c: C, a: Pt, ctrl: Pt, b: Pt, w0: number, w1: number, col: string, n = 16) => {
  c.fillStyle = col;
  const P = (u: number): Pt => [(1 - u) ** 2 * a[0] + 2 * (1 - u) * u * ctrl[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * (1 - u) * u * ctrl[1] + u * u * b[1]];
  const Lf: Pt[] = [], Rt: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = P(u), q = P(Math.min(1, u + 0.01)), r = P(Math.max(0, u - 0.01));
    let dx = q[0] - r[0], dy = q[1] - r[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const wv = lerp(w0, w1, u) / 2;
    Lf.push([p[0] - dy * wv, p[1] + dx * wv]); Rt.push([p[0] + dy * wv, p[1] - dx * wv]);
  }
  c.beginPath(); c.moveTo(Lf[0][0], Lf[0][1]); for (const p of Lf) c.lineTo(p[0], p[1]);
  for (let i = Rt.length - 1; i >= 0; i--) c.lineTo(Rt[i][0], Rt[i][1]); c.closePath(); c.fill();
};

// ------------------------------------------------------------------ grain
const grainPats = new WeakMap<C, CanvasPattern>();
export const grain = (c: C) => {
  let p = grainPats.get(c);
  if (!p) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 256;
    const g = cv.getContext("2d")!, im = g.createImageData(256, 256);
    let s = 1234567;
    for (let i = 0; i < im.data.length; i += 4) { // signed: light or dark specks, so on average it changes nothing
      s = (s * 16807) % 2147483647; const v = (s / 2147483647) - 0.5, on = v > 0 ? 255 : 0;
      im.data[i] = on; im.data[i + 1] = on - (on ? 12 : 0); im.data[i + 2] = on - (on ? 30 : 0); im.data[i + 3] = Math.round(Math.abs(v) * 2 * 255);
    }
    g.putImageData(im, 0, 0);
    p = c.createPattern(cv, "repeat")!; grainPats.set(c, p);
  }
  return p;
};

// ------------------------------------------------------------------ poses
export const TAU = Math.PI * 2;
/** a front-view walk cycle (towards or away from the camera): phase in cycles */
export const walkPose = (ph: number, swing = 1): Partial<FigOpts> => {
  const a = Math.sin(ph * TAU);
  return {
    step: a, bob: -Math.abs(Math.cos(ph * TAU)) * 7, sway: a * 0.5,
    armL: [0.07 - 0.03 * a * swing, -0.12 - 0.35 * Math.max(0, a) * swing], armR: [0.07 + 0.03 * a * swing, -0.12 - 0.35 * Math.max(0, -a) * swing],
  };
};
export const POSES = {
  hang: { armL: [0.06, -0.1], armR: [0.06, -0.1] },
  hipsBoth: { armL: [0.95, -2.2], armR: [0.95, -2.2], handL: "fist", handR: "fist" },
  crossed: { armL: [-0.06, -1.78], armR: [-0.04, -1.86], handL: "hidden", handR: "hidden", front: 1 },
  clasp: { armL: [0.05, -0.75], armR: [0.05, -0.75], handL: "relax", handR: "relax" }, // hands together at the waist
  pointR: { armL: [0.06, -0.1], armR: [1.35, 0.12], handR: "point" },
  gripL: { armL: [0.12, -0.95], armR: [0.06, -0.1], handL: "fist" }, // left hand to the sword at the hip
} satisfies Record<string, Partial<FigOpts>>;
export const mixPose = (a: Partial<FigOpts>, b: Partial<FigOpts>, u: number): Partial<FigOpts> => {
  const ar = (x?: Arm, y?: Arm): Arm => [lerp(x?.[0] ?? 0.06, y?.[0] ?? 0.06, u), lerp(x?.[1] ?? -0.1, y?.[1] ?? -0.1, u)];
  return { ...(u < 0.5 ? a : b), armL: ar(a.armL, b.armL), armR: ar(a.armR, b.armR) };
};

// ------------------------------------------------------------------ the figure
/** draw a figure into its OWN canvas (grain/tint passes composite onto what is already there) */
export const paintFigure = (c: C, pal: Palette, o: FigOpts = {}) => {
  if (isModern(o)) { paintFigureModern(c, pal, o); return; }
  RIMK = o.rim ?? 1.3;
  const L = o.light ?? 1, br = Math.sin((o.breath ?? 0) * TAU), sw = o.sway ?? 0, kn = o.kneel ?? 0;
  const burly = o.build === "burly", tunic = o.outfit === "tunic", back = o.view === "back";
  const SH = burly ? 138 : o.build === "broad" ? 122 : o.fem ? 92 : 104; // shoulder half-width
  const WA = burly ? 98 : o.build === "broad" ? 84 : o.fem ? 64 : 76; // waist half-width
  const stoop = (o.age ?? 0) * 10;
  const drop = kn * 250 + (o.bob ?? 0);
  const by = br * 1.6 + drop, hy = -928 + by * 0.6 + drop * 0.4 + stoop, neckY = -842 + by, shY = -806 + by + stoop * 0.5;
  const waistY = -585 + drop, hemY = tunic ? -420 + drop * 0.7 : -32;
  const tint = pal.shadowTint;
  const step = o.step ?? 0, liftL = Math.max(0, -step) * (1 - kn), liftR = Math.max(0, step) * (1 - kn);

  // ---------- back hair: long locks behind the shoulders (hero) or the lady's hair ----------
  if (!back && (o.locks || o.hair === "lady")) {
    const hb = path([[-46, hy - 40], ["c", -66, hy + 20, -60 + sw * 2, hy + 120, -54 + sw * 4, hy + 230], ["q", -20, hy + 250, 0, hy + 246],
      ["q", 20, hy + 250, 54 + sw * 4, hy + 230], ["c", 60 + sw * 2, hy + 120, 66, hy + 20, 46, hy - 40]]);
    paintShape(c, hb, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.5), hi: pal.hairHi, rim: pal.rim, rimW: 4, L, x0: -66, x1: 66, y0: hy - 40, y1: hy + 250, core: 0.4 });
  }
  // ---------- sword behind the body ----------
  if (o.sword) {
    c.save(); c.translate(-70 * L, -575 + drop); c.rotate(-0.4 * L);
    const sc = path([[-7, -170], ["q", 0, -176, 7, -170], [6, 330], ["q", 0, 336, -6, 330]]);
    paintShape(c, sc, { base: "#3a2a22", shade: "#150e0b", hi: "#7a5a44", L, x0: -7, x1: 7, y0: -176, y1: 336, core: 0.3, line: pal.line, lineW: 1.4 });
    for (const yy of [-168, -60, 316]) {
      const f = path([[-8.5, yy], [8.5, yy], [8.5, yy + 11], [-8.5, yy + 11]]);
      paintShape(c, f, { base: "#c99a4a", shade: "#7a5422", hi: "#f2d48a", L, x0: -8.5, x1: 8.5, y0: yy, y1: yy + 11, core: 0.3 });
    }
    c.restore();
  }

  // ---------- legs + shoes ----------
  const stn = o.stance ?? 0;
  const footAt = (s: number): Pt => { const lift = s < 0 ? liftL : liftR, fwd = (s < 0 ? -step : step) * -1; return [s * ((burly ? 40 : 30) + stn * 70), -lift * 46 + fwd * 5]; };
  if (kn < 0.5) for (const s of [-1, 1]) {
    const [fx, fy] = footAt(s), sc = 1 + ((s < 0 ? step : -step)) * 0.05;
    if (tunic) { // baggy trousers to the knee, leg wraps to the ankle
      const hip: Pt = [s * (burly ? 52 : 40), -470 + drop], knee: Pt = [lerp(hip[0], fx, 0.5) + s * (s < 0 ? liftL : liftR) * 10 + s * stn * 8, lerp(hip[1], fy - 30, 0.5)], ank: Pt = [fx, fy - 30];
      const wr = tube([knee, ank], burly ? [30, 24] : [24, 19]);
      paintShape(c, wr, { base: pal.wrap ?? "#c8b48c", shade: mixHex(pal.wrap ?? "#c8b48c", tint, 0.55), hi: mixHex(pal.wrap ?? "#c8b48c", "#ffffff", 0.3), rim: pal.rim, rimW: 3, L, ...bbox([knee, ank], 30), core: 0.55, tint, line: pal.line, lineW: 1.4 });
      c.save(); c.clip(wr); c.strokeStyle = rgba(tint, 0.55); c.lineWidth = 3;
      for (let k = 0; k < 9; k++) { const y = lerp(knee[1], ank[1], k / 9) + 8; c.beginPath(); c.moveTo(ank[0] - 40, y + 10 * s); c.lineTo(ank[0] + 40, y - 10 * s); c.stroke(); }
      c.restore();
      const th = tube([hip, knee, [lerp(knee[0], ank[0], 0.25), lerp(knee[1], ank[1], 0.25)]], burly ? [54, 46, 36] : [38, 34, 27]);
      paintShape(c, th, { base: pal.pants ?? "#6e5e48", shade: mixHex(pal.pants ?? "#6e5e48", tint, 0.5), hi: mixHex(pal.pants ?? "#6e5e48", "#ffffff", 0.25), rim: pal.rim, rimW: 4, L, ...bbox([hip, knee], 46), core: 0.55, tint, line: pal.line, lineW: 1.6 });
      c.save(); c.clip(th); stroke(c, [hip[0] - s * 8, hip[1] + 40], [knee[0] + s * 6, knee[1] - 60], [knee[0] - s * 4, knee[1] + 10], 5, 1, rgba(tint, 0.45)); c.restore();
    }
    c.save(); c.translate(fx, fy); c.scale(sc, sc);
    const shoe = path([[s * -22, -30], ["q", s * 12, -40, s * 26, -14], ["q", s * 26, 3, s * 4, 3], ["q", s * -20, 3, s * -24, -8]]);
    paintShape(c, shoe, { base: pal.shoes, shade: "#0d0a09", hi: mixHex(pal.shoes, "#ffffff", 0.25), rim: pal.rim, rimW: 2, L, x0: -26, x1: 26, y0: -40, y1: 3, core: 0.4 });
    c.restore();
  }

  // ---------- body ----------
  const HW = tunic ? WA + 26 : (o.fem ? 96 : 116) + kn * 34; // hem half-width
  const robe = path([
    [0, neckY], [-20, neckY], ["c", -46, neckY + 6, -SH + 20, shY - 4, -SH, shY + 22], ["c", -SH - 4, shY + 80, -SH + 18, -690 + drop, -WA - 6, -640 + drop],
    ["q", -WA + 2, waistY - 20, -WA, waistY], ["c", -WA - 8, lerp(waistY, hemY, 0.45), -HW + 12 - sw * 3, lerp(waistY, hemY, 0.8), -HW - sw * 4, hemY - 8 - liftL * 22],
    ["q", -HW * 0.5, hemY + 4, step * 6, hemY + 2], ["q", HW * 0.5, hemY + 4, HW - sw * 4, hemY - 8 - liftR * 22],
    ["c", HW - 12 - sw * 3, lerp(waistY, hemY, 0.8), WA + 8, lerp(waistY, hemY, 0.45), WA, waistY], ["q", WA - 2, waistY - 20, WA + 6, -640 + drop],
    ["c", SH - 18, -690 + drop, SH + 4, shY + 80, SH, shY + 22], ["c", SH - 20, shY - 4, 46, neckY + 6, 20, neckY],
  ]);
  paintShape(c, robe, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 7, L, x0: -SH - 4, x1: SH + 4, y0: neckY, y1: hemY, core: 0.6, tint, line: pal.line, lineW: 2 });
  c.save(); c.clip(robe);
  const fd = rgba(pal.robeShade, 0.8), fl = rgba(pal.robeHi, 0.6);
  const skirt = hemY - waistY;
  for (const [x, k, e, bend] of [[-60, 1, 1, 10], [-22, 0.6, 0.6, -6], [8, 1, 1, 8], [44, 0.75, 0.8, -10], [76, 1, 1, 6]] as const) {
    const xs = x * (HW / 116);
    stroke(c, [x * 0.6, waistY + 29], [xs * 0.95 + bend + sw * 6 + step * 4, waistY + skirt * 0.45], [xs * 1.3 - sw * 8 + step * 8, waistY + skirt * e], 7 * k, 1.5 * k, fd);
    stroke(c, [x * 0.6 + 9, waistY + 37], [xs * 0.95 + bend + 12 + sw * 6, waistY + skirt * 0.47], [xs * 1.3 + 13 - sw * 8 + step * 8, waistY + skirt * e - 20], 3.5 * k, 0.4, fl);
  }
  if (!back) for (const s of [-1, 1]) { stroke(c, [s * 70, -760 + by], [s * 60, -680 + by], [s * 36, -606 + drop], 5, 1, fd); stroke(c, [s * 50, -790 + by], [s * 46, -720 + by], [s * 28, -640 + drop], 3, 0.6, fl); }
  else { stroke(c, [0, neckY + 10], [3, -700 + by], [0, waistY], 4, 2, fd); for (const s of [-1, 1]) stroke(c, [s * 30, neckY + 20], [s * 60, -720 + by], [s * 50, waistY - 10], 6, 1, fd); }
  soft(c, rgba(tint, 0.5), 0, waistY + 37, 95, 14);
  for (const s of [-1, 1]) soft(c, rgba(tint, s === -L ? 0.6 : 0.32), s * (SH - 20), -650 + drop, 34, 150, 0, 0.5);
  if (step !== 0) soft(c, rgba(tint, 0.35), -Math.sign(step) * 30, hemY - 60, 40, 120); // the lifted leg's side falls into shadow
  const gh = c.createLinearGradient(0, hemY - 80, 0, hemY); gh.addColorStop(0, rgba(tint, 0)); gh.addColorStop(1, rgba(tint, 0.45));
  c.fillStyle = gh; c.fillRect(-250, hemY - 80, 500, 90);
  if (burly && !back) for (const s of [-1, 1]) { // heavy chest: lit pec planes + the shadow under them
    soft(c, rgba(pal.robeHi, s === L ? 0.45 : 0.18), s * 52, -742 + by, 46, 34, 0, 0.5);
    stroke(c, [s * 96, -700 + by], [s * 60, -680 + by], [s * 18, -694 + by], 6, 2, rgba(tint, 0.45));
  }
  if (kn > 0.3) for (const s of [-1, 1]) { // kneeling: the knees push the cloth forward, light on top, shadow under
    soft(c, rgba(pal.robeHi, 0.5 * kn), s * 52, hemY - 70, 52, 30, 0, 0.5);
    stroke(c, [s * 10, hemY - 40], [s * 52, hemY - 20], [s * 100, hemY - 34], 6, 2, rgba(tint, 0.55 * kn));
  }
  if (tunic) for (const s of [-1, 1]) stroke(c, [s * (HW - 14), hemY - 6], [s * (HW - 20), hemY - 40], [s * (HW - 26), hemY - 70], 4, 1, rgba(tint, 0.7)); // side slits
  c.restore();

  // ---------- collar ----------
  if (!back) {
    const vTop = neckY + 2, vBot = (burly ? -640 : -680) + by;
    const innerV = path([[-24 - (burly ? 10 : 0), vTop], [24 + (burly ? 10 : 0), vTop], [8, vBot + 26], [-2, vBot + 36]]);
    const chest = pal.inner === pal.skin;
    paintShape(c, innerV, { base: pal.inner, shade: mixHex(chest ? pal.skinShade : pal.inner, tint, 0.35), L, x0: -34, x1: 34, y0: vTop, y1: vBot, core: 0.4, occl: 0.6, occlH: 30, tint });
    if (chest) { c.save(); c.clip(innerV); soft(c, rgba(pal.skinShade, 0.5), 0, vBot - 10, 6, 40); stroke(c, [-26, vTop + 40], [-8, vTop + 58], [2, vTop + 52], 2, 1, rgba(pal.line, 0.3)); c.restore(); }
    const cw = burly ? 20 : 16;
    stroke(c, [-26 - (burly ? 10 : 0), vTop - 2], [-12, (vTop + vBot) / 2 - 20], [24, vBot - 2], cw, cw - 2, pal.trim);
    stroke(c, [26 + (burly ? 10 : 0), vTop - 2], [18, -770 + by], [9, -745 + by], cw - 1, cw - 3, pal.trim);
    stroke(c, [-23, vTop + 1], [-9, (vTop + vBot) / 2 - 18], [22, vBot + 2], 2.2, 2, rgba(pal.robeHi, 0.65));
    c.save(); c.clip(robe); soft(c, rgba(tint, 0.35), 18, -700 + by, 26, 50, -0.5); c.restore();
  } else {
    stroke(c, [-34, neckY + 6], [0, neckY + 18], [34, neckY + 6], 14, 14, pal.trim);
  }

  // ---------- sash / belt + ties ----------
  const sash = path([[-WA - 4, waistY - 19], ["q", 0, waistY - 27, WA + 4, waistY - 19], [WA + 3, waistY + 19], ["q", 0, waistY + 27, -WA - 3, waistY + 19]]);
  paintShape(c, sash, { base: pal.sash, shade: mixHex(pal.sash, tint, 0.5), hi: mixHex(pal.sash, "#ffffff", 0.3), rim: pal.rim, rimW: 3, L, x0: -WA - 4, x1: WA + 4, y0: waistY - 25, y1: waistY + 25, core: 0.45, tint, line: pal.line, lineW: 1.4 });
  if (!back) {
    stroke(c, [-16 * L, waistY + 11], [-26 * L + sw * 4, waistY + 85], [-14 * L + sw * 10, waistY + 175 * (tunic ? 0.6 : 1)], 10, 4, mixHex(pal.sash, tint, 0.3));
    stroke(c, [-6 * L, waistY + 11], [-2 * L + sw * 4, waistY + 80], [sw * 10, waistY + 155 * (tunic ? 0.6 : 1)], 8, 3, pal.sash);
  } else { // bow at the back
    for (const s of [-1, 1]) { const bw = path([[0, waistY], ["c", s * 30, waistY - 30, s * 46, waistY - 6, s * 40, waistY + 10], ["q", s * 20, waistY + 4, 0, waistY + 4]]); paintShape(c, bw, { base: pal.sash, shade: mixHex(pal.sash, tint, 0.5), L, x0: -46, x1: 46, y0: waistY - 30, y1: waistY + 10, core: 0.4, tint, line: pal.line, lineW: 1.2 }); }
    stroke(c, [-4, waistY + 6], [-8 + sw * 4, waistY + 90], [-4 + sw * 10, waistY + 170], 9, 4, pal.sash);
    stroke(c, [4, waistY + 6], [10 + sw * 4, waistY + 80], [14 + sw * 10, waistY + 150], 8, 3, mixHex(pal.sash, tint, 0.3));
  }

  // ---------- arms ----------
  const armOrder: number[] = o.front === -1 ? [1, -1] : [-1, 1];
  for (const s of armOrder) {
    const [a, b] = (s < 0 ? o.armL : o.armR) ?? [0.06, -0.1];
    paintArm(c, pal, o, [s * (SH - 34), shY + 36], a, b, s, (s < 0 ? o.handL : o.handR) ?? "relax", s === L || Math.abs(a + b) > 1.2);
  }

  // ---------- neck (with the jaw's cast shadow) ----------
  const nw = burly ? 25 : o.fem ? 11 : 13;
  const neck = path([[-nw, hy + 40], ["c", -nw, hy + 70, -nw - 2, neckY - 6, -nw - 6, neckY + 4], [nw + 6, neckY + 4], ["c", nw + 2, neckY - 6, nw, hy + 70, nw, hy + 40]]);
  const skinT = mixHex(pal.skinShade, tint, 0.25);
  paintShape(c, neck, { base: pal.skin, shade: pal.skinShade, L, x0: -nw - 8, x1: nw + 8, y0: hy + 40, y1: neckY + 4, core: 0.65, tint: skinT, occl: back ? 0.2 : 0.8, occlH: 34 });
  if (!back) { c.save(); c.clip(neck); soft(c, rgba(skinT, 0.55), -L * 8, hy + 70, 24, 22); c.restore(); }

  // ---------- head ----------
  const hs = o.headScale ?? 1;
  c.save(); c.translate(0, hy + 60); c.scale(hs, hs); c.translate(0, -60); (back ? paintHeadBack : paintHead)(c, pal, o); c.restore();

  // ---------- grain + feet-in-shade tint ----------
  c.save(); c.globalCompositeOperation = "source-atop";
  { // grain in screen pixels, only over this figure's box (other figures may share the canvas)
    const m = c.getTransform(), pts = [[-320, -1180], [320, -1180], [-320, 20], [320, 20]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.07; c.fillStyle = grain(c);
    c.fillRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); c.restore();
  }
  const gb = c.createLinearGradient(0, -300, 0, 0); gb.addColorStop(0, rgba(tint, 0)); gb.addColorStop(1, rgba(tint, 0.32));
  c.fillStyle = gb; c.fillRect(-400, -300, 800, 310);
  c.restore();
};


/** one arm from shoulder S: [a, b] = shoulder / elbow angles, s = which side (front view; +1 in a side view = swings
 *  forward), handS = the hand's mirror side. Robe arms get a bell sleeve (+ drape when raised), tunic arms bare forearms. */
export const paintArm = (c: C, pal: Palette, o: FigOpts, S: Pt, a: number, b: number, s: number, hand: HandPose, lit: boolean, handS = s) => {
  if (isModern(o)) { paintModernArm(c, pal, o, S, a, b, s, hand as "relax", lit, handS); return; }
  const L = o.light ?? 1, tint = pal.shadowTint, tunic = o.outfit === "tunic", burly = o.build === "burly";
  const fd = rgba(pal.robeShade, 0.8), fl = rgba(pal.robeHi, 0.6);
  const UA = 190 * (o.fem ? 0.94 : 1), FA = 168 * (o.fem ? 0.94 : 1);
  const dir = (a: number): Pt => [s * Math.sin(a), Math.cos(a)];
  const d1 = dir(a), d2 = dir(a + b);
  const E: Pt = [S[0] + d1[0] * UA, S[1] + d1[1] * UA], Wr: Pt = [E[0] + d2[0] * FA, E[1] + d2[1] * FA];
  if (tunic) {
    const ab = burly ? [33, 37, 22] : [19, 21, 14];
    const fore = tube([E, [lerp(E[0], Wr[0], 0.35), lerp(E[1], Wr[1], 0.35)], Wr], ab);
    paintShape(c, fore, { base: pal.skin, shade: pal.skinShade, hi: mixHex(pal.skin, "#fff4e6", 0.35), rim: lit ? pal.rim : undefined, rimW: 4, L, ...bbox([E, Wr], 30), core: 0.6, tint: mixHex(pal.skinShade, tint, 0.25), line: pal.line, lineW: 1.4 });
    if (burly) { c.save(); c.clip(fore); stroke(c, [E[0] - s * 6, E[1] + 20], [lerp(E[0], Wr[0], 0.4) - s * 14, lerp(E[1], Wr[1], 0.4)], [Wr[0], Wr[1] - 10], 2, 0.5, rgba(pal.line, 0.25)); c.restore(); }
    stroke(c, [Wr[0] - d2[1] * ab[2] - d2[0] * 14, Wr[1] + d2[0] * ab[2] - d2[1] * 14], [Wr[0] - d2[0] * 14, Wr[1] - d2[1] * 14], [Wr[0] + d2[1] * ab[2] - d2[0] * 14, Wr[1] - d2[0] * ab[2] - d2[1] * 14], 12, 12, pal.wrap ?? pal.sash);
    paintHand(c, pal, Wr, d2, handS, hand, burly ? 1.25 : 1, L);
    const upper = tube([S, E], burly ? [42, 33] : [24, 20]);
    paintShape(c, upper, { base: pal.skin, shade: pal.skinShade, hi: mixHex(pal.skin, "#fff4e6", 0.35), rim: lit ? pal.rim : undefined, rimW: 4, L, ...bbox([S, E], 34), core: 0.6, tint: mixHex(pal.skinShade, tint, 0.25), line: pal.line, lineW: 1.4 });
    const sl = tube([[S[0] - s * 6, S[1] - 4], S, [lerp(S[0], E[0], 0.5), lerp(S[1], E[1], 0.5)]], burly ? [44, 50, 47] : [30, 34, 32], true, false);
    paintShape(c, sl, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: lit ? pal.rim : undefined, rimW: 6, L, ...bbox([S, E], 50), core: 0.6, tint, line: pal.line, lineW: 1.8 });
    c.save(); c.clip(sl); stroke(c, [S[0] + s * 20, S[1] + 20], [lerp(S[0], E[0], 0.5) + s * 26, lerp(S[1], E[1], 0.5)], [E[0] + s * 10, E[1]], 5, 1.5, fd); c.restore();
  } else {
    const cuff: Pt = [Wr[0] + d2[0] * 14, Wr[1] + d2[1] * 14];
    // drape: the bell sleeve's loose cloth hangs down from a raised forearm
    const nA: Pt = [-d2[1], d2[0]], nB: Pt = [d2[1], -d2[0]], n = nA[1] > nB[1] ? nA : nB, droop = 95 * Math.abs(d2[0]);
    if (droop > 4) {
      const P0: Pt = [E[0] + n[0] * 38, E[1] + n[1] * 38], P2: Pt = [cuff[0] + n[0] * 56, cuff[1] + n[1] * 56], P1: Pt = [P2[0] - d2[0] * 18, P2[1] + droop];
      const dr = path([P0, ["q", lerp(P0[0], P1[0], 0.6), P1[1] - droop * 0.1, P1[0], P1[1]], ["q", P2[0] + d2[0] * 6, lerp(P1[1], P2[1], 0.5), P2[0], P2[1]], [cuff[0], cuff[1]], [E[0], E[1]]]);
      paintShape(c, dr, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 5, L, ...bbox([P0, P1, P2], 4), core: 0.65, tint, line: pal.line, lineW: 1.6 });
      c.save(); c.clip(dr); stroke(c, [lerp(P0[0], P2[0], 0.4), lerp(P0[1], P2[1], 0.4)], [lerp(P0[0], P1[0], 0.7), P1[1] - droop * 0.3], [P1[0] + d2[0] * 10, P1[1] - 6], 5, 1, fd);
      const gd = c.createLinearGradient(0, P2[1], 0, P1[1]); gd.addColorStop(0, rgba(tint, 0)); gd.addColorStop(1, rgba(tint, 0.45)); c.fillStyle = gd; c.fillRect(Math.min(P0[0], P2[0]) - 80, P2[1] - 40, 300, droop + 60); c.restore();
    }
    const sl = tube([[S[0] - s * 6, S[1] - 4], [lerp(S[0], E[0], 0.25), lerp(S[1], E[1], 0.25)], E, cuff], [34, 42, 46, 66], true, false);
    paintShape(c, sl, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: lit ? pal.rim : undefined, rimW: 6, L, ...bbox([S, E, cuff], 62), core: 0.62, tint, line: pal.line, lineW: 1.8 });
    c.save(); c.clip(sl);
    stroke(c, [S[0] + s * 26, S[1] + 30], [lerp(S[0], E[0], 0.6) + s * 34, lerp(S[1], E[1], 0.6)], [lerp(E[0], cuff[0], 0.5) + n[0] * 30, lerp(E[1], cuff[1], 0.5) + n[1] * 30], 6, 2, fd);
    stroke(c, [S[0] - s * 4, S[1] + 40], [lerp(S[0], E[0], 0.5) - s * 6, lerp(S[1], E[1], 0.5)], [E[0] - s * 4, E[1]], 3, 0.6, fl);
    stroke(c, [E[0] - n[0] * 10, E[1] - n[1] * 10], [lerp(E[0], cuff[0], 0.5) + n[0] * 20, lerp(E[1], cuff[1], 0.5) + n[1] * 20], [cuff[0] + n[0] * 40, cuff[1] + n[1] * 40], 4, 1, fd);
    const gs = c.createLinearGradient(E[0], E[1], cuff[0], cuff[1]); gs.addColorStop(0, rgba(tint, 0)); gs.addColorStop(1, rgba(tint, 0.35));
    c.fillStyle = gs; c.fillRect(Math.min(S[0], cuff[0]) - 200, Math.min(S[1], cuff[1]) - 200, 600, 600);
    c.restore();
    // cuff opening + inner lining, then the hand coming out of it
    c.save(); c.translate(cuff[0], cuff[1]); c.rotate(Math.atan2(d2[1], d2[0]));
    c.fillStyle = mixHex(pal.robeShade, "#000000", 0.55); c.beginPath(); c.ellipse(0, 0, 9, 56, 0, 0, TAU); c.fill();
    c.strokeStyle = pal.inner; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 0, 9, 56, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
    c.restore();
    paintHand(c, pal, [Wr[0] + d2[0] * 6, Wr[1] + d2[1] * 6], d2, handS, hand, 1, L);
  }
};

/** a hand at the wrist point, pointing along d (unit), for side s; poses relax/fist/point/open */
export const paintHand = (c: C, pal: Palette, at: Pt, d: Pt, s: number, pose: HandPose, k: number, L: number) => {
  if (pose === "hidden") return;
  c.save(); c.translate(at[0], at[1]); c.rotate(Math.atan2(d[1], d[0]) - Math.PI / 2); c.scale(k * -s, k);
  // local: +y runs out of the wrist, +x is the thumb side (towards the body's centre in front view)
  const tint = pal.shadowTint, skT = mixHex(pal.skinShade, tint, 0.2);
  const sp = { base: pal.skin, shade: pal.skinShade, hi: mixHex(pal.skin, "#fff4e6", 0.4), L: L * -s, core: 0.55, tint: skT, line: pal.line, lineW: 1.1 };
  const finger = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    const f = tube([[x0, y0], [x1, y1]], [w, w * 0.85]);
    paintShape(c, f, { ...sp, ...bbox([[x0, y0], [x1, y1]], w + 2), core: 0.4 });
  };
  if (pose === "fist" || pose === "point") {
    const palm = path([[-12, -2], ["c", -15, 10, -16, 22, -13, 32], ["c", -6, 38, 8, 38, 14, 31], ["c", 16, 20, 15, 8, 12, -2]]);
    paintShape(c, palm, { ...sp, x0: -16, x1: 16, y0: -2, y1: 38 });
    c.strokeStyle = rgba(pal.line, 0.5); c.lineWidth = 1;
    for (const y of [17, 24, 31]) { c.beginPath(); c.moveTo(-13, y); c.quadraticCurveTo(-4, y + 3, 6, y + 1); c.stroke(); }
    if (pose === "point") finger(-4, 26, -6, 64, 4.6);
    finger(10, 8, 2, 24, 5.2); // thumb across the front
  } else if (pose === "open") {
    const palm = path([[-12, -2], ["c", -15, 10, -14, 22, -12, 30], [12, 30], ["c", 14, 20, 15, 8, 12, -2]]);
    paintShape(c, palm, { ...sp, x0: -15, x1: 15, y0: -2, y1: 30 });
    finger(-9, 26, -13, 50, 3.6); finger(-3, 28, -4, 56, 3.8); finger(3, 28, 4, 55, 3.8); finger(9, 26, 13, 48, 3.4); finger(12, 8, 22, 28, 4.2);
  } else { // relaxed: palm + four separate, slightly curled fingers (pinky shortest), thumb along the side
    const palm = path([[-12, -2], ["c", -15, 10, -14, 22, -12, 30], ["q", 0, 34, 12, 30], ["c", 14, 20, 15, 8, 12, -2]]);
    paintShape(c, palm, { ...sp, x0: -15, x1: 15, y0: -2, y1: 32 });
    const curl = (x0: number, len: number, w: number) => { // two phalanx segments bending towards the palm side (-z ~ +x)
      const f = tube([[x0, 26], [x0 - 0.5, 26 + len * 0.6], [x0 + 1.8, 26 + len]], [w, w * 0.92, w * 0.78]);
      paintShape(c, f, { ...sp, ...bbox([[x0, 26], [x0 + 2, 26 + len]], w + 2), core: 0.45, lineW: 1 });
      c.fillStyle = rgba("#fff6ee", 0.5); c.beginPath(); c.ellipse(x0 + 1.4, 26 + len - w * 0.4, w * 0.55, w * 0.7, 0, 0, TAU); c.fill(); // nail
    };
    curl(-9, 19, 3.4); curl(-3, 23, 3.7); curl(3, 22, 3.7); curl(9, 19, 3.5);
    finger(10, 6, 11, 21, 4);
  }
  c.restore();
};

// ------------------------------------------------------------------ heads
const facePath = (o: FigOpts) => {
  const t = o.turn ?? 0, jaw = o.jaw ?? 0.15, full = o.full ?? 0, len = o.len ?? 0, fx = t * 14;
  const k = (s: number) => 1 + (Math.sign(t) === s ? 0.05 : -0.1) * Math.abs(t);
  const half = (s: number): Seg[] => {
    const q = k(s);
    return [["c", s * 28 * q, -70, s * 45 * q, -52, s * 45 * q, -24],
      ["c", s * (46 + full * 3) * q, -2, s * (44 + full * 5) * q, 14, s * (38 + jaw * 6 + full * 4) * q, 30 + jaw * 10],
      ["c", s * (31 + jaw * 8) * q, 46 + jaw * 6, s * (18 + jaw * 10) * q, 62 + len * 6, fx * 0.3 + s * jaw * 9, 72 + len * 8 - jaw * 3]];
  };
  const R = half(1), Lh = half(-1);
  // left half reversed: from chin back up to the top
  const rev = (segs: Seg[], start: Pt): Seg[] => {
    const pts: Pt[] = [start, ...segs.map((s) => [s[5] as number, s[6] as number] as Pt)];
    const out: Seg[] = [];
    for (let i = segs.length - 1; i >= 0; i--) { const s = segs[i] as ["c", number, number, number, number, number, number]; out.push(["c", s[3], s[4], s[1], s[2], pts[i][0], pts[i][1]]); }
    return out;
  };
  return path([[0, -70], ...R, ...rev(Lh, [0, -70])]);
};

/** the head around (0, 0) (also used alone for close-ups): face, features, hair, beard, hat */
export const paintHead = (c: C, pal: Palette, o: FigOpts) => {
  const L = o.light ?? 1, t = o.turn ?? 0, blink = o.blink ?? 0, [lx, ly] = o.look ?? [0, 0], sw = o.sway ?? 0, brow = o.brow ?? 0, mo = o.mouth ?? 0;
  const smile = o.smile ?? 0, age = o.age ?? 0, fem = !!o.fem;
  const tint = pal.shadowTint, skinT = mixHex(pal.skinShade, pal.shadowTint, 0.25), fx = t * 14;
  const beardCol = mixHex(age > 0.5 ? pal.hair : pal.hair, "#000000", 0.1);
  c.save(); c.rotate(o.tilt ?? 0);

  for (const s of [-1, 1]) { // ears
    const ear = path([[s * 43, -16], ["c", s * 56, -22, s * 58, 6, s * 44, 14]]);
    paintShape(c, ear, { base: pal.skin, shade: pal.skinShade, L, x0: s < 0 ? -58 : 40, x1: s < 0 ? -40 : 58, y0: -22, y1: 14, core: 0.6, tint, line: pal.line, lineW: 1.2 });
  }
  const face = facePath(o);
  paintShape(c, face, { base: pal.skin, shade: pal.skinShade, hi: mixHex(pal.skin, "#fff6ea", 0.5), rim: pal.rim, rimW: 3.5, L, x0: -46, x1: 46, y0: -70, y1: 72, core: 0.62, tint: skinT, line: pal.line, lineW: 1.5 });
  c.save(); c.clip(face);
  // the shadow side as a painted plane: temple -> under the cheekbone -> jaw (sharper than a blob)
  blur(c, 7); c.fillStyle = rgba(skinT, 0.3);
  c.beginPath(); c.moveTo(-L * 34, -70); c.quadraticCurveTo(-L * 34 + fx, -30, -L * 30 + fx * 0.6, 4); c.quadraticCurveTo(-L * 38, 30, -L * 16 + fx * 0.4, 72); c.lineTo(-L * 80, 80); c.lineTo(-L * 80, -80); c.closePath(); c.fill(); c.filter = "none";
  soft(c, rgba(pal.blush, fem ? 0.4 : 0.3), -26 + fx, 16, 11, 6);
  soft(c, rgba(pal.blush, fem ? 0.4 : 0.3), 26 + fx, 16, 11, 6);
  soft(c, rgba(skinT, 0.55), 0, -46, 58, 12); // the hair's shadow on the forehead
  for (const s of [-1, 1]) soft(c, rgba(skinT, 0.26), s * 19 + fx, -9, 12, 6); // eye sockets
  soft(c, rgba(skinT, 0.4), fx * 0.3, 70, 26, 8); // under the chin
  if (o.beard === "stubble" || o.beard === "full" || o.beard === "goatee") { blur(c, 6); c.fillStyle = rgba(mixHex(pal.hair, pal.skinShade, 0.4), o.beard === "stubble" ? 0.35 : 0.2); c.beginPath(); c.ellipse(fx * 0.4, 46, 48, 30, 0, 0, TAU); c.fill(); c.filter = "none"; }
  c.restore();

  // eyes: almond, strong upper lid with an outer flick
  const ew = 12.5 * (0.88 + (o.eye ?? 0.4) * 0.3) * (1 - age * 0.08), eh = 5.2 * (0.85 + (o.eye ?? 0.4) * 0.4);
  for (const s of [-1, 1]) {
    const near = Math.sign(t) === s, ex = s * 19 + fx * (near ? 1.12 : 0.85), ey = -5, w = ew * (near || t === 0 ? 1 : 1 - Math.abs(t) * 0.25), h = eh;
    const open = 1 - blink;
    c.save(); c.translate(ex, ey);
    if (open > 0.1) {
      const eye = path([[-w, 1.2], ["c", -w * 0.55, -h * 1.25 * open, w * 0.45, -h * 1.35 * open, w, -1.2 * open], ["c", w * 0.4, h * 0.85 * open, -w * 0.5, h * 0.9 * open, -w, 1.2]]);
      c.fillStyle = "#f1e8dc"; c.fill(eye);
      c.save(); c.clip(eye);
      const ix = lx * w * 0.35 + s * 0.8, iy = ly * h * 0.25 + 0.4, ir = h * 1.0;
      const gi = c.createRadialGradient(ix, iy + 1.2, 0.3, ix, iy, ir);
      gi.addColorStop(0, "#7a5338"); gi.addColorStop(0.6, "#3d271b"); gi.addColorStop(1, "#160e0a");
      c.fillStyle = gi; c.beginPath(); c.arc(ix, iy, ir, 0, TAU); c.fill();
      c.fillStyle = "#0b0706"; c.beginPath(); c.arc(ix, iy, ir * 0.42, 0, TAU); c.fill();
      c.fillStyle = "rgba(255,255,255,0.92)"; c.beginPath(); c.arc(ix + 1.5 * L, iy - 1.8, 1.1, 0, TAU); c.fill();
      const gl = c.createLinearGradient(0, -h * 1.2, 0, h * 0.3); gl.addColorStop(0, "rgba(70,35,35,0.6)"); gl.addColorStop(1, "rgba(70,35,35,0)");
      c.fillStyle = gl; c.fillRect(-w - 2, -h * 1.6, 2 * w + 4, h * 1.9);
      c.restore();
    }
    const lidY = lerp(-h * 1.3, 1.6, blink);
    stroke(c, [-w * s - s * 0.5, 1.4], [-w * 0.15 * s, lidY], [w * s + s * 2.5, -1.2 * open - 0.6], 1.4, fem ? 4.4 : 3.6, pal.line);
    stroke(c, [w * s + s * 1.8, -0.8], [w * s + s * 4, -2.2], [w * s + s * (fem ? 8 : 6.5), -3.6 - (fem ? 1.4 : 0)], 2.2, 0.3, pal.line);
    if (blink < 0.6) stroke(c, [-w * 0.75 * s, -h * 1.45], [0, -h * 2.1], [w * 0.85 * s, -h * 1.5], 0.5, 1.1, rgba(pal.line, 0.4));
    stroke(c, [-w * 0.55 * s, 2.8], [w * 0.1 * s, h * 0.8], [w * 0.75 * s, 2.2], 0.4, 0.9, rgba(pal.line, 0.3));
    if (age > 0.3) { stroke(c, [-w * 0.5 * s, 6], [w * 0.1 * s, 10], [w * 0.8 * s, 6], 0.4, 1, rgba(pal.line, 0.3 * age)); stroke(c, [w * s + s * 4, 2], [w * s + s * 8, 4], [w * s + s * 10, 8], 0.8, 0.2, rgba(pal.line, 0.35 * age)); }
    c.restore();
    // brow: rising outward, inner end lowers with a frown; thickness by browW
    const bw = 3.2 + (o.browW ?? 0) * 4, byy = -23 - brow * 3;
    stroke(c, [ex - s * 11, byy + 2 + Math.max(0, -brow) * 3], [ex + s * 3, byy - 4 - (o.browW ?? 0) * 1.5], [ex + s * 15, byy - 2.5], bw, bw * 0.3, age > 0.5 ? mixHex(pal.line, pal.hair, 0.5) : pal.line);
  }
  if (age > 0.3) { c.save(); c.clip(face); for (const y of [-38, -32]) stroke(c, [-18, y], [0, y - 2], [18, y], 0.4, 0.8, rgba(pal.line, 0.25 * age)); c.restore(); }
  // nose
  const nx = fx * 1.25;
  c.save(); c.clip(face); soft(c, rgba(pal.skinShade, 0.8), nx - L * 4.5, 12, 3.5, 13); soft(c, rgba(skinT, 0.45), nx - L * 1, 27, 8, 3); soft(c, rgba("#fff4e8", 0.35), nx + L * 2, 6, 1.6, 10); c.restore();
  stroke(c, [nx - L * 1.5, -2], [nx - L * 4, 14], [nx - L * 1.5, 21], 0.4, 1.3, rgba(pal.line, 0.45));
  stroke(c, [nx - 4.5, 22.5], [nx - 2, 24.5], [nx - 0.5, 23], 1, 0.6, rgba(pal.line, 0.6));
  stroke(c, [nx + 0.5, 23], [nx + 2, 24.5], [nx + 4.5, 22.5], 0.6, 1, rgba(pal.line, 0.6));
  if (age > 0.3 || smile > 0.3) for (const s of [-1, 1]) stroke(c, [nx + s * 8, 20], [nx + s * 15, 32], [fx + s * 13, 44], 0.4, 1.1, rgba(pal.line, 0.25 + 0.25 * Math.max(age, smile)));
  // mouth (smile curls the corners; open + smile = a laugh with teeth)
  const my = 40, mx = fx * 1.1, mw = 8.5 + Math.max(0, smile) * 3, cy = -smile * 3.5;
  if (mo > 0.05) {
    const m = path([[mx - mw, my + cy], ["q", mx, my - 1, mx + mw, my + cy], ["q", mx, my + 3 + mo * 13, mx - mw, my + cy]]);
    c.fillStyle = "#4a1f1e"; c.fill(m);
    c.save(); c.clip(m); c.fillStyle = "#f2e8dc"; c.fillRect(mx - mw, my - 2, mw * 2, 3.5 + mo * 1.5); soft(c, "#b5545a", mx, my + 4 + mo * 12, 6, 3); c.restore();
    c.strokeStyle = rgba(pal.line, 0.8); c.lineWidth = 1.1; c.stroke(m);
  } else stroke(c, [mx - mw, my + 0.5 + cy], [mx, my + 1.4 + smile * 1.5], [mx + mw, my + 0.5 + cy], 1.2, 1.2, rgba(pal.line, 0.85));
  c.save(); c.clip(face);
  soft(c, rgba(pal.lips ?? pal.blush, fem ? 0.75 : 0.45), mx, my + 4 + mo * 9, fem ? 6.5 : 6, fem ? 3 : 2.4);
  soft(c, rgba(skinT, 0.35), mx, my + 10 + mo * 10, 7, 2.5);
  c.restore();
  // beards (over the jaw), moustaches
  const bc = beardCol, bhi = pal.hairHi;
  if (o.beard === "full") {
    const bd = path([[-44, 4], ["c", -44, 40, -30, 74, fx * 0.3, 98 + age * 14], ["c", 30, 74, 44, 40, 44, 4], ["c", 38, 34, 26, 52, mx + 12, my + 8], ["q", mx, my + 16, mx - 12, my + 8], ["c", -26, 52, -38, 34, -44, 4]]);
    paintShape(c, bd, { base: bc, shade: mixHex(bc, "#000000", 0.45), hi: bhi, rim: pal.rim, rimW: 3, L, x0: -46, x1: 46, y0: 4, y1: 100, core: 0.45, line: pal.line, lineW: 1.2 });
    c.save(); c.clip(bd); for (let i = -4; i <= 4; i++) stroke(c, [i * 9, 30], [i * 10, 60], [i * 6 + fx * 0.2, 96], 1.2, 0.3, rgba(i % 2 ? bhi : "#000000", 0.35)); c.restore();
  }
  if (o.beard === "goatee") {
    const gt = path([[mx - 10, my + 14], ["q", mx, my + 10, mx + 10, my + 14], ["q", mx + 8, my + 40 + age * 20, mx, my + 52 + age * 24], ["q", mx - 8, my + 40 + age * 20, mx - 10, my + 14]]);
    paintShape(c, gt, { base: bc, shade: mixHex(bc, "#000000", 0.4), hi: bhi, L, x0: mx - 12, x1: mx + 12, y0: my + 10, y1: my + 76, core: 0.4, line: pal.line, lineW: 1 });
  }
  if (o.beard === "moustache" || o.beard === "goatee" || o.beard === "full") for (const s of [-1, 1]) {
    stroke(c, [mx + s * 1.5, my - 9], [mx + s * 11, my - 8], [mx + s * 16, my + 6 + age * 8], 6, 1.2, bc);
    stroke(c, [mx + s * 2, my - 9.5], [mx + s * 9, my - 9], [mx + s * 13, my - 2], 1.4, 0.3, rgba(bhi, 0.5));
  }

  // hair: cap with a centre part swept back (+ bun / topknot / lady / kid), or covered by a hat
  if (o.glasses || o.shades) paintGlasses(c, pal, o);
  const hat = o.hat ?? "none";
  if (hat === "none" && isModernHair(o)) paintModernHair(c, pal, o);
  else if (hat !== "wrap" && hat !== "cap") {
    const cap = path([[-50, -2], ["c", -56, -64, -30, -88, 0, -88], ["c", 30, -88, 56, -64, 50, -2], ["c", 46, -26, 34, -46, 6, -50], ["q", 0, -46, -6, -50], ["c", -34, -46, -46, -26, -50, -2]]);
    paintShape(c, cap, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 3.5, L, x0: -56, x1: 56, y0: -88, y1: -2, core: 0.45, line: pal.line, lineW: 1.3 });
    c.save(); c.clip(cap);
    for (let i = 1; i <= 7; i++) for (const s of [-1, 1]) stroke(c, [s * 3, -50], [s * (10 + i * 5), -54 - i * 3], [s * (18 + i * 5), -88], 1.4, 0.3, rgba(i % 2 ? pal.hairHi : "#000000", i % 2 ? 0.4 : 0.35));
    blur(c, 2.5); c.strokeStyle = rgba(pal.hairHi, 0.6); c.lineWidth = 5; c.beginPath(); c.arc(L * 6, -20, 60, Math.PI * (L > 0 ? 1.55 : 1.2), Math.PI * (L > 0 ? 1.8 : 1.45)); c.stroke(); c.filter = "none";
    c.restore();
  }
  const hair = o.hair ?? "bun";
  if (hat === "none" || hat === "band" || hat === "straw") {
    if (hair === "bun" || hair === "topknot") {
      const big = hair === "bun" ? 1 : 0.7;
      const bun = path([[-17 * big, -86], ["c", -24 * big, -86 - 36 * big, 24 * big, -86 - 36 * big, 17 * big, -86], ["q", 0, -80, -17 * big, -86]]);
      if (hat !== "straw") {
        paintShape(c, bun, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 3, L, x0: -22, x1: 22, y0: -116, y1: -82, core: 0.4, line: pal.line, lineW: 1.2 });
        c.save(); c.clip(bun); for (let i = -3; i <= 3; i++) stroke(c, [i * 5 * big, -86], [i * 7 * big, -102], [i * 3 * big, -86 - 29 * big], 1.1, 0.3, rgba(pal.hairHi, 0.4)); c.restore();
        stroke(c, [-16 * big, -88], [0, -84], [16 * big, -88], 5.5, 5.5, pal.tie);
        stroke(c, [-15 * big, -89.5], [0, -86], [15 * big, -89.5], 1.2, 1.2, rgba("#ffffff", 0.35));
      }
    } else if (hair === "lady") { // side volume + a low knot with a gold pin
      for (const s of [-1, 1]) { const v = path([[s * 30, -80], ["c", s * 66, -70, s * 64, -10, s * 48, 8], ["c", s * 46, -20, s * 40, -50, s * 20, -60]]); paintShape(c, v, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.5), hi: pal.hairHi, rim: pal.rim, rimW: 3, L, x0: s < 0 ? -66 : 20, x1: s < 0 ? -20 : 66, y0: -80, y1: 8, core: 0.4, line: pal.line, lineW: 1.2 }); }
      const kt = path([[-26, -84], ["c", -40, -130, 40, -130, 26, -84], ["q", 0, -76, -26, -84]]);
      paintShape(c, kt, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.5), hi: pal.hairHi, rim: pal.rim, rimW: 3, L, x0: -32, x1: 32, y0: -122, y1: -80, core: 0.4, line: pal.line, lineW: 1.2 });
      stroke(c, [-40, -104], [0, -112], [42, -100], 3, 2, pal.tie); c.fillStyle = "#f4d58a"; c.beginPath(); c.arc(42, -100, 4, 0, TAU); c.fill();
    } else if (hair === "kid") { // two little buns
      for (const s of [-1, 1]) { const b = path([[s * 22, -80], ["c", s * 20, -112, s * 52, -112, s * 48, -78], ["q", s * 36, -70, s * 22, -80]]); paintShape(c, b, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.5), hi: pal.hairHi, rim: pal.rim, rimW: 2.5, L, x0: s < 0 ? -52 : 20, x1: s < 0 ? -20 : 52, y0: -110, y1: -72, core: 0.4, line: pal.line, lineW: 1.2 }); stroke(c, [s * 24, -82], [s * 34, -78], [s * 44, -82], 4, 4, pal.tie); }
    }
  }
  if (hat === "band") { // cloth headband with tails
    const hc = o.hatCol ?? "#7a2f22";
    const bd = path([[-51, -30], ["q", 0, -48, 51, -30], [50, -18], ["q", 0, -36, -50, -18]]);
    paintShape(c, bd, { base: hc, shade: mixHex(hc, tint, 0.5), hi: mixHex(hc, "#ffffff", 0.3), rim: pal.rim, rimW: 2.5, L, x0: -51, x1: 51, y0: -40, y1: -18, core: 0.4, tint, line: pal.line, lineW: 1.1 });
    stroke(c, [-L * 50, -24], [-L * 62 + sw * 4, -8], [-L * 60 + sw * 10, 22], 6, 2, mixHex(hc, tint, 0.3));
  }
  if (hat === "wrap" || hat === "cap") { // cloth wrapped over the hair (kerchief) or a soft black cap with a knot
    const hc = hat === "cap" ? (o.hatCol ?? "#2a2422") : (o.hatCol ?? "#a8392a");
    const wp = path([[-52, -14], ["c", -60, -80, -30, -108, 0, -106], ["c", 30, -108, 60, -80, 52, -14], ["c", 40, -34, 20, -44, 0, -42], ["c", -20, -44, -40, -34, -52, -14]]);
    paintShape(c, wp, { base: hc, shade: mixHex(hc, tint, 0.55), hi: mixHex(hc, "#ffffff", hat === "cap" ? 0.2 : 0.3), rim: pal.rim, rimW: 3.5, L, x0: -60, x1: 60, y0: -108, y1: -14, core: 0.5, tint, line: pal.line, lineW: 1.3 });
    c.save(); c.clip(wp); for (const [a, b] of [[-40, -90], [-10, -100], [24, -96]]) stroke(c, [a, -36], [a + 6, -70], [b * 0.2 + a * 0.6, b], 4, 1, rgba(mixHex(hc, tint, 0.6), 0.6)); c.restore();
    const knot = path([[-14, -100], ["c", -20, -132, 20, -132, 14, -100]]);
    paintShape(c, knot, { base: hc, shade: mixHex(hc, tint, 0.55), hi: mixHex(hc, "#ffffff", 0.25), rim: pal.rim, rimW: 2.5, L, x0: -18, x1: 18, y0: -126, y1: -100, core: 0.4, tint, line: pal.line, lineW: 1.1 });
  }
  if (hat === "straw") { // wide conical straw hat, deep shadow over the upper face
    c.save(); c.clip(face); const gs = c.createLinearGradient(0, -70, 0, 10); gs.addColorStop(0, rgba(skinT, 0.75)); gs.addColorStop(1, rgba(skinT, 0)); c.fillStyle = gs; c.fillRect(-60, -80, 120, 92); c.restore();
    const hc = o.hatCol ?? "#c9a865";
    const hp = path([[-112, -40], ["q", -60, -70, -6, -132], ["q", 0, -136, 6, -132], ["q", 60, -70, 112, -40], ["q", 0, -20, -112, -40]]);
    paintShape(c, hp, { base: hc, shade: mixHex(hc, tint, 0.55), hi: mixHex(hc, "#fff2d0", 0.4), rim: pal.rim, rimW: 4, L, x0: -112, x1: 112, y0: -134, y1: -30, core: 0.5, tint, line: pal.line, lineW: 1.4 });
    c.save(); c.clip(hp); c.strokeStyle = rgba(mixHex(hc, "#3a2a18", 0.6), 0.35); c.lineWidth = 1.2;
    for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(0, -132); c.lineTo(i * 19, -30); c.stroke(); }
    for (let r = 1; r <= 4; r++) { c.beginPath(); c.moveTo(-112 * r / 4.2, -132 + 92 * r / 4.2); c.quadraticCurveTo(0, -132 + 92 * r / 4.2 + 16 * r / 4, 112 * r / 4.2, -132 + 92 * r / 4.2); c.stroke(); }
    c.restore();
  }
  if (o.locks) for (const s of [-1, 1]) {
    stroke(c, [s * 34, -44], [s * 50 + sw * 4, 0], [s * 47 + sw * 9, 70 + (s > 0 ? 12 : 0)], 4.2, 0.6, pal.hair);
    stroke(c, [s * 33, -42], [s * 46 + sw * 4, -4], [s * 44 + sw * 8, 46], 1, 0.2, rgba(pal.hairHi, 0.5));
  }
  c.restore();
};

/** the back of the head (over-the-shoulder shots): hair mass, ears, bun / hat */
export const paintHeadBack = (c: C, pal: Palette, o: FigOpts) => {
  const L = o.light ?? 1, sw = o.sway ?? 0, tint = pal.shadowTint;
  c.save(); c.rotate(o.tilt ?? 0);
  for (const s of [-1, 1]) {
    const ear = path([[s * 42, -18], ["c", s * 56, -24, s * 58, 6, s * 42, 14]]);
    paintShape(c, ear, { base: pal.skin, shade: pal.skinShade, L, x0: s < 0 ? -58 : 40, x1: s < 0 ? -40 : 58, y0: -24, y1: 14, core: 0.6, tint, line: pal.line, lineW: 1.2 });
  }
  const hb = path([[-50, -2], ["c", -58, -70, -30, -90, 0, -90], ["c", 30, -90, 58, -70, 50, -2], ["c", 46, 30, 30, 56, 16, 64], ["q", 0, 70, -16, 64], ["c", -30, 56, -46, 30, -50, -2]]);
  paintShape(c, hb, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 4, L, x0: -58, x1: 58, y0: -90, y1: 66, core: 0.45, line: pal.line, lineW: 1.3 });
  c.save(); c.clip(hb);
  for (let i = -6; i <= 6; i++) stroke(c, [i * 3, -86], [i * 9, -30], [i * 7 + sw * 3, 64], 1.4, 0.4, rgba(i % 2 ? pal.hairHi : "#000000", 0.35));
  blur(c, 3); c.strokeStyle = rgba(pal.hairHi, 0.6); c.lineWidth = 6; c.beginPath(); c.arc(L * 8, -10, 56, Math.PI * (L > 0 ? 1.6 : 1.15), Math.PI * (L > 0 ? 1.85 : 1.4)); c.stroke(); c.filter = "none";
  c.restore();
  if (o.locks) { // long hair down the back
    const lk = path([[-40, 20], ["c", -44, 80, -36 + sw * 4, 160, -30 + sw * 8, 230], ["q", 0, 244, 30 + sw * 8, 230], ["c", 36 + sw * 4, 160, 44, 80, 40, 20]]);
    paintShape(c, lk, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 4, L, x0: -44, x1: 44, y0: 20, y1: 240, core: 0.45, line: pal.line, lineW: 1.2 });
    c.save(); c.clip(lk); for (let i = -4; i <= 4; i++) stroke(c, [i * 8, 20], [i * 9 + sw * 4, 120], [i * 6 + sw * 9, 236], 1.3, 0.3, rgba(i % 2 ? pal.hairHi : "#000000", 0.35)); c.restore();
  }
  const bun = path([[-17, -86], ["c", -24, -122, 24, -122, 17, -86], ["q", 0, -80, -17, -86]]);
  paintShape(c, bun, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 3, L, x0: -22, x1: 22, y0: -116, y1: -82, core: 0.4, line: pal.line, lineW: 1.2 });
  stroke(c, [-16, -88], [0, -84], [16, -88], 5.5, 5.5, pal.tie);
  for (const s of [-1, 1]) stroke(c, [s * 4, -86], [s * 14 + sw * 6, -60], [s * 10 + sw * 12, -20], 4, 1, pal.tie); // ribbon tails
  c.restore();
};
