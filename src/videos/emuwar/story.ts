// Timeline of "The Great Emu War": shots timed to public/shorts/emuwar/words.json (voice 58.25 s, 30 fps).
//
// Camera v2 (studied from the reference): the subject is big and centred, the lens is never still (every key orbits
// a little and pushes in), the picture changes every 1-2 s on the word that names something, scene changes are
// blurred whip pans, low 3/4 angles. Every camera key names its SUBJECT (world points) and the camera is solved to
// frame it (frameCam), so whatever the voice talks about is in frame by construction; scripts/check-framing.mjs
// projects the subjects on every frame and fails if any leaves the safe area.
export const FPS = 30;
export const TOTAL = 1778; // ceil(58.25 s x 30) + 30
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------------- places + who stands where (cast.ts reads these) ----------------
export const LINE_Z = -20; // the army line-up (shots 1, 5)
export const LINEUP = { major: [-3.6, LINE_Z] as [number, number], solA: [-2.35, LINE_Z + 0.15] as [number, number], solB: [-1.45, LINE_Z - 0.1] as [number, number] };
export const LINE_GUNS = [0.3, 1.5]; // x of the two guns on their crates (shot 5)
export const AMMO_X = [2.6, 5.3]; // ammunition stack span (ten crates)
export const GUN: V3 = [0, 0, 0]; // first firing position (shot 6), gun points +z at the flock
export const GUNNER: [number, number] = [-0.05, -0.75], LOADER: [number, number] = [-1.0, -0.5];
export const FLOCK6: V3 = [2, 0, 42]; // the fifty emus of day one
export const SCATTER: V3 = [0, 0, 44]; // centre of the scatter (shot 7)
export const TRUCK0: V3 = [20, 0, 0]; // parked gun truck (shot 8), facing +x
export const TRUCK_GUN: V3 = [TRUCK0[0] - 0.75, 1.75, TRUCK0[2]];
export const MAJOR8: [number, number] = [TRUCK0[0] - 0.55, TRUCK0[2] + 1.25];
export const CHASE_Z = 10; // chase track (shot 9), everyone runs +x
export const BOARD: V3 = [-15, 0, -25]; // camp tally board (shot 10), facing +z
export const MAJOR_EMU: V3 = [10, 0, -15]; // the major meets an emu (shot 11)
export const ROAD_X = 30; // the road home (shot 12), the truck drives -z
export const TABLE: V3 = [-40, 0, -30]; // farmhouse table: telegram (4), letters (13-14)
export const TABLE_Y = 0.78;
export const HERO_EMU: V3 = [6, 0, 32]; // emu close-ups (2, 15)
export const PECKERS: [number, number][] = [[0, 36], [1.5, 36.9], [-1.3, 37.6]]; // "eating everything" (shot 3)

// chase kinematics (shot 9): truck 6 m/s, emus 9 m/s, both along +x on z = CHASE_Z
export const CHASE_T0 = 29.6;
export const truckX = (t: number) => -40 + 6 * (t - CHASE_T0);
export const truckBump = (t: number) => {
  const a = Math.abs(Math.sin(t * 8.7)) * 0.11 + Math.abs(Math.sin(t * 13.1 + 1)) * 0.06;
  return { y: a, pitch: 0.05 * Math.sin(t * 9.3), roll: 0.04 * Math.sin(t * 7.1 + 0.5) };
};
export const CHASE_EMUS = 7;
export const chaseEmu = (i: number, t: number): [number, number] =>
  [truckX(t) + 5 + 3 * (t - CHASE_T0) + i * 1.6 + hh(i, 91) * 1.0, CHASE_Z - 1.2 + (hh(i, 92) - 0.5) * 3.6];
export const gunnerAt = (t: number): V3 => [truckX(t) - 1.35, 0.78 + truckBump(t).y * 1.4, CHASE_Z - 0.15];
// the scatter (shot 7): fifty emus burst outward on "split"
export const SCATTER_T0 = 24.1, SCATTER_N = 50;
export const scatterEmu = (i: number, t: number) => {
  const a = (i / SCATTER_N) * Math.PI * 2 + hh(i, 71) * 0.4, r0 = 1.2 + 3.8 * Math.sqrt(hh(i, 72));
  const u = Math.max(0, t - SCATTER_T0 - hh(i, 73) * 0.25), sp = 7 + 3 * hh(i, 74), d = r0 + sp * u;
  return { x: SCATTER[0] + Math.cos(a) * d, z: SCATTER[2] + Math.sin(a) * d, a, u };
};

// ---------------- movers: cast.ts draws them here, the camera tracks the same numbers ----------------
export type Move = { x: number; z: number; dx: number; dz: number; phase: number; moving: boolean };
const STRIDE = 1.6; // metres per full step cycle (the side-view walk's 0.8 m steps)
/** walk in a straight line from (x0, z0) to (x1, z1) between t0 and t1 (constant pace, then stand) */
export const walkLine = (x0: number, z0: number, x1: number, z1: number, t0: number, t1: number, t: number): Move => {
  const len = Math.hypot(x1 - x0, z1 - z0) || 1, u = clamp01((t - t0) / (t1 - t0)), d = len * u;
  return { x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, dx: (x1 - x0) / len, dz: (z1 - z0) / len, phase: (d / STRIDE) % 1, moving: u > 0 && u < 1 };
};
/** shot 1: the three march in from -x and halt on their marks at 1.9 s */
export const marchIn = (who: "major" | "solA" | "solB", t: number) => { const [x, z] = LINEUP[who]; return walkLine(x - 4.6, z, x, z, -0.2, 1.9, t); };
/** shot 6: the gun team walks up to the gun */
export const gunWalk = (who: "gunner" | "loader", t: number) => {
  const [x, z] = who === "gunner" ? GUNNER : LOADER;
  return walkLine(GUN[0] + x - 0.8, GUN[2] + z - 3.4, GUN[0] + x, GUN[2] + z, 18.6, 20.25, t);
};
/** shot 11: the major strolls up to the emu */
export const majorWalk = (t: number) => walkLine(MAJOR_EMU[0] - 3.4, MAJOR_EMU[2] + 0.5, MAJOR_EMU[0], MAJOR_EMU[2], 39.9, 41.9, t);
/** shot 12: the truck drives home down the road (-z) */
export const roadTruckZ = (t: number) => { const u = Math.max(0, t - 46.9); return -22 - 3.2 * u - 1.2 * u * u; };
/** shot 7: the emu the camera runs with */
export const HERO_RUNNER = 0;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; tau: (t: number) => number };
const S = (id: number, a: number, b: number, light: Light = "day"): ShotDef => ({ id, a, b, light, tau: (t) => t });
export const SHOTS: ShotDef[] = [
  S(1, 0, 92), // "In 1932, Australia declared war on" - heroic line-up
  S(2, 92, 150), // "birds. And lost." - emu close-up
  S(3, 150, 345), // "Twenty thousand emus ... eating everything." - the flock in the wheat
  S(4, 345, 410), // "So the farmers called the army." - telegram
  S(5, 410, 578), // "one major, two soldiers, two machine guns, ten thousand bullets" - inventory
  S(6, 578, 697), // "On day one ... opened fire."
  S(7, 697, 790), // "The emus simply split up and ran in every direction."
  S(8, 790, 888), // "So the major bolted a machine gun onto a truck."
  S(9, 888, 1035), // "too slow ... couldn't hit a thing." - the chase
  S(10, 1035, 1209), // "Five weeks later ... ten bullets for every emu." - tally board
  S(11, 1209, 1404), // the major's quote
  S(12, 1404, 1460, "golden"), // "The army went home."
  S(13, 1460, 1675), // "asked for them again in 1934, 1943, and 1948."
  S(14, 1675, 1735), // "The army said no every time."
  S(15, 1735, TOTAL), // last look: the emu eats on
];
export const XFADE: Record<number, number> = { 12: 8, 13: 8 };
export const FLASH_AT = 150;
/** whip pans where the next scene is far away or a different time (frames): 4 f out with a fast yaw + blur, 4 f in */
export const WHIPS = [345, 888, 1035, 1735];
/** camera travels: the lens flies through the world from one scene to the next (cranes up, blurs, lands on the next
 *  framing) with both casts on stage, so nearby scenes join without a cut. [from shot, to shot, first f, end f] */
export const TRAVELS: [number, number, number, number][] = [
  [1, 2, 74, 96], [4, 5, 398, 418], [5, 6, 568, 588], [6, 7, 689, 707], [7, 8, 780, 798], [10, 11, 1199, 1219],
];
/** foreground wipes: at frame f of a travel, plant a prop `dist` m in front of the lens (offset `side` m to screen-right),
 *  so it sweeps across the frame mid-move and hides the empty middle of the flight (the reference's pillar/curtain pass).
 *  It exists only for frames [from, until): `until` is a frame where it fills the screen, so it vanishes behind itself
 *  (a hidden cut) and the next scene is simply there. Pick f/dist/side with scripts/solve-wipe.mjs, `until` from stills. */
export type Wipe = { f: number; dist: number; side?: number; from: number; until: number; props: { kind: string; h: number; dx?: number; dz?: number }[] };
export const WIPES: Wipe[] = [
  { f: 581, dist: 4.4, side: -1.2, from: 568, until: 586, props: [{ kind: "tree_fat", h: 4.0 }, { kind: "plant_bushLarge", h: 1.8, dx: 0.9, dz: -0.3 }, { kind: "plant_bushLarge", h: 1.5, dx: -0.9, dz: 0.3 }] }, // solved: node scripts/solve-wipe.mjs 568
];
export const travelAt = (f: number) => {
  for (const [a, b, f0, f1] of TRAVELS) if (f >= f0 && f < f1) { const u = (f - f0 + 0.5) / (f1 - f0); return { a, b, u, e: glide(u) }; }
  return null;
};

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Subj = (f: number) => V3[];
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot; subj?: Subj };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
/** blend two cameras around their look points (yaw / pitch / distance), so a glide is an arc that keeps the subject
 *  in view, never a straight line through it */
const sph = (c: Cam) => {
  const o = [c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]], len = Math.hypot(o[0], o[1], o[2]) || 1e-3;
  return { yaw: Math.atan2(o[0], o[2]), pitch: Math.asin(Math.max(-1, Math.min(1, o[1] / len))), len };
};
const mix = (a: Cam, b: Cam, k: number): Cam => {
  const A = sph(a), B = sph(b);
  let dy = B.yaw - A.yaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
  const yaw = A.yaw + dy * k, pitch = A.pitch + (B.pitch - A.pitch) * k, len = Math.exp(Math.log(A.len) + (Math.log(B.len) - Math.log(A.len)) * k);
  const look = a.look.map((v, i) => v + (b.look[i] - v) * k) as V3;
  return {
    look, pos: [look[0] + Math.sin(yaw) * Math.cos(pitch) * len, look[1] + Math.sin(pitch) * len, look[2] + Math.cos(yaw) * Math.cos(pitch) * len],
    fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
  };
};
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const rad = (d: number) => (d * Math.PI) / 180;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Solve a camera that frames `pts`: az = degrees around the subject (0 = camera on the -z side looking +z, 90 = on +x
 *  looking -x), el = degrees above the horizontal, fill = subject height / frame height, y = where the subject centre
 *  sits on screen (0 top .. 1 bottom; 0.42 keeps faces clear of the caption band at ~0.7). The subject is also kept
 *  within `wfill` of the (narrow, portrait) frame width. */
export type FrameOpt = { az: number; el: number; fill?: number; wfill?: number; fov?: number; y?: number; x?: number; roll?: number };
export const frameCam = (pts: V3[], o: FrameOpt): Shot => {
  const fov = o.fov ?? 40, tv = Math.tan(rad(fov) / 2), th = tv * (9 / 16), fill = o.fill ?? 0.6, wfill = o.wfill ?? 0.8;
  const n = pts.length, c: V3 = [0, 0, 0];
  for (const p of pts) for (let k = 0; k < 3; k++) c[k] += p[k] / n;
  const az = rad(o.az), el = rad(o.el);
  const back: V3 = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]; // subject -> camera
  const right: V3 = [-Math.cos(az), 0, -Math.sin(az)]; // screen right in world space
  const up: V3 = [-Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)]; // screen up
  let rh = 0.15, rv = 0.15, near = 0;
  for (const p of pts) {
    const d: V3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
    rh = Math.max(rh, Math.abs(d[0] * right[0] + d[2] * right[2]));
    rv = Math.max(rv, Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]));
    near = Math.max(near, d[0] * back[0] + d[1] * back[1] + d[2] * back[2]);
  }
  const dist = Math.max(rv / (fill * tv), rh / (wfill * th)) + near;
  const pos: V3 = [c[0] + back[0] * dist, c[1] + back[1] * dist, c[2] + back[2] * dist];
  const dy = ((o.y ?? 0.45) - 0.5) * 2 * tv * dist, dx = ((o.x ?? 0.5) - 0.5) * 2 * th * dist;
  const look: V3 = [c[0] + up[0] * dy - right[0] * dx, c[1] + up[1] * dy, c[2] + up[2] * dy - right[2] * dx];
  return { pos, look, fov, roll: o.roll ?? 0 };
};
type Range = number | [number, number];
const at2 = (r: Range | undefined, u: number, d: number) => (r === undefined ? d : typeof r === "number" ? r : lerp(r[0], r[1], u));
/** a framed key that drifts from the first to the second value of each range between f0 and f1 (linear: constant
 *  orbit + push speed, the reference's never-still lens) */
const orbit = (subj: Subj, f0: number, f1: number, o: { az: Range; el: Range; fill?: Range; fov?: number; y?: Range; x?: Range; roll?: Range; wfill?: number }) =>
  (f: number): Shot => {
    const u = clamp01((f - f0) / Math.max(1, f1 - f0));
    return frameCam(subj(f), { az: at2(o.az, u, 0), el: at2(o.el, u, 0), fill: at2(o.fill, u, 0.6), fov: o.fov, y: at2(o.y, u, 0.45), x: at2(o.x, u, 0.5), roll: at2(o.roll, u, 0), wfill: o.wfill });
  };
/** a framed key from f to f1; `glideF` = frames to arc over from the previous framing (0 = cut) */
const K = (f: number, f1: number, subj: Subj, o: Parameters<typeof orbit>[3], glideF = 0): Key => ({ f, cut: !glideF, dur: glideF || undefined, subj, s: orbit(subj, f, f1, o) });

// ---- subject builders ----
const body = (x: number, z: number, top = 1.95, bot = 0): V3[] => [[x - 0.25, bot, z], [x + 0.25, bot, z], [x, top, z]];
const upper = (x: number, z: number, top = 1.98, bot = 0.75): V3[] => [[x - 0.3, bot, z], [x + 0.3, bot, z], [x, top, z]];
const head = (x: number, z: number, top = 2.0, bot = 1.2): V3[] => [[x - 0.28, bot, z], [x + 0.28, bot, z], [x, top, z]];
const emuHead = (x: number, z: number): V3[] => [[x - 0.35, 0.95, z], [x + 0.35, 0.95, z], [x, 1.95, z]];
const emuBody = (x: number, z: number): V3[] => [[x - 0.45, 0, z], [x + 0.45, 0, z], [x, 1.9, z]];
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): V3[] => [[x0, y0, z0], [x1, y0, z1], [x0, y1, z1], [x1, y1, z0]];
const cst = (pts: V3[]): Subj => () => pts;
const L = LINEUP, TB = TABLE, B = BOARD, M = MAJOR_EMU, E = HERO_EMU;

const mv = (m: Move, top = 1.95): V3[] => body(m.x, m.z, top);
const A0 = (scatterEmu(HERO_RUNNER, 0).a * 180) / Math.PI; // the hero runner's heading (deg): the camera runs beside it
const CAMS: Record<number, Key[]> = {
  // 1: "In 1932, Australia declared war on" - the three march in at the lens, halt; "declared war": arc up onto the major
  1: [
    K(0, 61, (f) => [...mv(marchIn("major", T(f))), ...mv(marchIn("solB", T(f)))], { az: [42, 26], el: [-3, -1], fill: [0.6, 0.68], y: 0.44 }),
    K(57, 92, cst(upper(L.major[0], L.major[1])), { az: [16, 26], el: -10, fill: [0.72, 0.8], y: 0.42, roll: [-0.05, -0.08] }, 14),
  ],
  // 2: "birds. And lost." - (travel in from the line-up) the emu, pushing in on "lost"
  2: [K(92, 150, cst(emuHead(E[0], E[2])), { az: [-14, 4], el: [12, 9], fill: [0.62, 0.74], y: 0.42 })],
  // 3: the flock: one continuous crane down - aerial -> over the wheat -> "eating everything": three peckers
  3: [
    K(150, 246, cst([[-10, 0, 38], [10, 0, 38], [0, 0, 56], [0, 2, 46]]), { az: [-20, -6], el: [24, 18], fill: 0.85, wfill: 0.85, fov: 44, y: 0.5 }),
    K(236, 290, cst([[-8, 0, 46], [8, 0, 46], [0, 2, 52]]), { az: [-6, 6], el: [16, 12], fill: 0.7, wfill: 0.82, fov: 44, y: 0.5 }, 30),
    K(284, 345, cst(PECKERS.flatMap(([x, z]) => emuBody(x, z))), { az: [10, 24], el: [8, 6], fill: [0.62, 0.7], y: 0.45 }, 18),
  ],
  // 4: "So the farmers called the army." - the telegram
  4: [K(345, 410, cst(box(TB[0] - 0.3, TB[0] + 0.3, TABLE_Y, TABLE_Y, TB[2] - 0.2, TB[2] + 0.25)), { az: [-6, 4], el: [52, 46], fill: [0.5, 0.58], y: 0.42 })],
  // 5: the inventory as one sideways slide along the line: men -> major -> soldiers -> guns -> ammo
  5: [
    K(410, 433, cst([...body(L.major[0], L.major[1]), ...box(LINE_GUNS[0], LINE_GUNS[1] + 0.4, 0, 1.0, LINE_Z, LINE_Z)]), { az: [-24, -14], el: [6, 8], fill: 0.55, wfill: 0.86, y: 0.47 }),
    K(431, 467, cst(upper(L.major[0], L.major[1])), { az: [14, 24], el: -4, fill: [0.66, 0.74], y: 0.42 }, 12),
    K(464, 501, cst([...upper(L.solA[0], L.solA[1]), ...upper(L.solB[0], L.solB[1])]), { az: [-12, -4], el: -2, fill: [0.6, 0.66], y: 0.42 }, 12),
    K(498, 534, cst(LINE_GUNS.flatMap((x) => box(x - 0.45, x + 0.45, 0.35, 0.95, LINE_Z - 0.55, LINE_Z + 0.55))), { az: [22, 34], el: [30, 26], fill: [0.55, 0.62], wfill: 0.85, y: 0.42 }, 12),
    K(531, 578, cst(box(AMMO_X[0] - 0.4, AMMO_X[1], 0, 1.3, LINE_Z - 0.25, LINE_Z + 0.25)), { az: [-14, -4], el: [14, 10], fill: [0.62, 0.7], wfill: 0.9, y: 0.45, roll: [0, 0.05] }, 12),
  ],
  // 6: day one: track the gun team walking up -> swing round to what they saw -> "opened fire": the gun
  6: [
    K(578, 612, (f) => [...mv(gunWalk("gunner", T(f))), ...mv(gunWalk("loader", T(f))), ...box(-0.3, 0.3, 0.4, 0.9, 0, 0.8)], { az: [-30, -20], el: [7, 8], fill: 0.6, wfill: 0.85, y: 0.46 }),
    K(610, 655, cst(box(FLOCK6[0] - 9, FLOCK6[0] + 9, 0, 1.9, FLOCK6[2] - 3, FLOCK6[2] + 3)), { az: [-4, 4], el: [6, 8], fill: 0.5, wfill: 0.84, fov: 30, y: 0.5 }, 16),
    K(655, 697, cst([...head(GUN[0] + GUNNER[0], GUN[2] + GUNNER[1]), [0, 0.7, 0.85], [0, 0.65, -0.3]]), { az: [148, 140], el: [2, 4], fill: [0.62, 0.7], y: 0.45, roll: [0.05, 0.08] }),
  ],
  // 7: (travel with the bullets) the flock stands -> "split": run beside one emu as the rest burst past -> crane up: every direction
  7: [
    K(697, 726, cst(box(SCATTER[0] - 4, SCATTER[0] + 4, 0, 1.9, SCATTER[2] - 3, SCATTER[2] + 3)), { az: [A0 + 30, A0 + 24], el: [12, 12], fill: 0.5, wfill: 0.86, y: 0.48 }),
    K(722, 754, (f) => { const p = scatterEmu(HERO_RUNNER, T(f)); return emuBody(p.x, p.z); }, { az: [A0 + 24, A0 + 10], el: [14, 12], fill: [0.58, 0.54], y: 0.46, roll: [0.04, -0.03] }, 8),
    K(750, 790, (f) => { const pts: V3[] = []; for (let i = 0; i < SCATTER_N; i += 3) { const p = scatterEmu(i, T(f)); pts.push([p.x, 0, p.z], [p.x, 1.8, p.z]); } return pts; },
      { az: [A0 + 6, A0 + 20], el: [38, 48], fill: 0.85, wfill: 0.92, fov: 48, y: 0.52 }, 26),
  ],
  // 8: (travel in) "the major bolted a machine gun onto a truck": major + the gun mount -> arc out to the whole truck
  8: [
    K(790, 842, cst([...body(MAJOR8[0], MAJOR8[1]), ...box(TRUCK_GUN[0] - 0.4, TRUCK_GUN[0] + 0.5, 1.2, 2.0, -0.2, 0.2)]), { az: [158, 172], el: [6, 8], fill: [0.62, 0.68], y: 0.45 }),
    K(840, 888, cst([...box(TRUCK0[0] - 2.4, TRUCK0[0] + 2.5, 0, 2.0, -0.9, 0.9), ...body(MAJOR8[0], MAJOR8[1])]), { az: [140, 130], el: [10, 13], fill: 0.62, wfill: 0.92, y: 0.47 }, 16),
  ],
  // 9: the chase, tracked: from ahead (emus run at the lens) -> swing round alongside onto the gunner who can't aim
  9: [
    K(888, 950, (f) => { const t = T(f), x = truckX(t); const pts: V3[] = [[x - 1, 0, CHASE_Z], [x + 2.5, 2.1, CHASE_Z]]; for (let i = 0; i < 3; i++) { const [ex, ez] = chaseEmu(i, t); pts.push([ex, 0, ez], [ex, 1.8, ez]); } return pts; },
      { az: [66, 52], el: [8, 6], fill: 0.62, wfill: 0.9, y: 0.48 }),
    K(946, 1035, (f) => { const g = gunnerAt(T(f)); return [...upper(g[0], g[2], g[1] + 1.98, g[1] + 0.6), [g[0] + 0.6, g[1] + 1.0, g[2]]]; }, { az: [150, 162], el: [2, 0], fill: [0.66, 0.72], y: 0.43, roll: [-0.05, 0.05] }, 16),
  ],
  // 10: the board -> slide down to the empty crates and the dazed men -> back up: "ten for every emu"
  10: [
    K(1035, 1070, cst(box(B[0] - 0.95, B[0] + 0.95, 0.85, 2.05, B[2], B[2])), { az: [188, 178], el: [4, 6], fill: 0.62, y: 0.45 }),
    K(1068, 1141, cst([...box(B[0] + 1.6, B[0] + 5.2, 0, 1.3, B[2] - 0.6, B[2] + 0.1), ...head(B[0] + 1.7, B[2] + 0.9, 1.25, 0.2)]), { az: [168, 180], el: [12, 10], fill: 0.66, wfill: 0.9, y: 0.47 }, 14),
    K(1136, 1209, cst(box(B[0] - 0.95, B[0] + 0.95, 0.9, 1.75, B[2], B[2])), { az: [184, 176], el: 4, fill: [0.62, 0.7], wfill: 0.82, y: 0.45 }, 12),
  ],
  // 11: (travel in) track the major strolling up to the emu -> "bulletproof": the emu, low -> "face any army": the major
  11: [
    K(1209, 1272, (f) => { const m = majorWalk(T(f)); return [...upper(m.x, m.z), ...emuBody(M[0] + 1.25, M[2] - 0.2)]; }, { az: [160, 182], el: 2, fill: [0.58, 0.64], wfill: 0.84, y: 0.44 }),
    K(1270, 1329, cst(emuHead(M[0] + 1.25, M[2] - 0.2)), { az: [196, 204], el: -8, fill: [0.72, 0.8], y: 0.4, roll: -0.05 }, 12),
    K(1327, 1404, cst(head(M[0], M[2])), { az: [170, 160], el: 0, fill: [0.66, 0.76], y: 0.42, roll: [0.03, 0.06] }, 12),
  ],
  // 12: golden: follow the truck home between the rows of emus
  12: [K(1404, 1460, (f) => box(ROAD_X - 1.4, ROAD_X + 1.4, 0, 2.4, roadTruckZ(T(f)) - 2.4, roadTruckZ(T(f)) + 2.4), { az: [172, 186], el: [10, 7], fill: [0.36, 0.42], wfill: 0.7, y: 0.5 })],
  // 13-14: the letters on the table (top-down), stamps
  13: [K(1460, 1675, cst(box(TB[0] - 0.4, TB[0] + 0.4, TABLE_Y, TABLE_Y, TB[2] - 0.75, TB[2] + 0.75)), { az: [-14, 10], el: [70, 82], fill: [0.74, 0.88], y: 0.5, roll: [-0.04, 0.02] })],
  14: [K(1675, 1735, cst(box(TB[0] - 0.4, TB[0] + 0.4, TABLE_Y, TABLE_Y, TB[2] - 0.75, TB[2] + 0.75)), { az: 0, el: 80, fill: [0.86, 0.92], y: 0.5, roll: [0, 0.03] })],
  // 15: the emu eats on
  15: [K(1735, TOTAL, cst(emuHead(E[0], E[2])), { az: [24, 36], el: [10, 8], fill: [0.66, 0.74], y: 0.42 })],
};

// impact kicks: the image offset flips sign every frame and decays over 7 f
export const FIRE_T = [22.0, 22.2, 22.4, 22.6, 22.8, 23.0];
export const HAMMER_T = [27.08, 28.9];
export const STAMP_T = [56.5, 56.82, 57.16];
export const LETTER_T = [50.58, 52.52, 54.2];
const KICKS: [number, number][] = [
  [4.12, 0.6], ...FIRE_T.map((t) => [t, 0.7] as [number, number]), ...HAMMER_T.map((t) => [t, 0.8] as [number, number]),
  [33.62, 0.6], ...LETTER_T.map((t) => [t, 0.4] as [number, number]), ...STAMP_T.map((t) => [t, 1.1] as [number, number]),
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
/** whip-pan state at frame f: yaw offset (radians, about the lens) and the blur to apply (px at 1080) */
export const whipAt = (f: number) => {
  const tr = travelAt(f);
  if (tr) return { yaw: 0, blur: 12 * Math.sin(Math.PI * tr.u) ** 2 };
  for (const w of WHIPS) {
    if (f >= w - 4 && f < w) { const u = (f - (w - 5)) / 5; return { yaw: 0.55 * u * u, blur: 14 * u }; }
    if (f >= w && f < w + 4) { const u = 1 - (f - w + 1) / 5; return { yaw: -0.55 * u * u, blur: 14 * u }; }
  }
  return { yaw: 0, blur: 0 };
};
/** a travel: both scenes' cameras keep running; the lens cranes up and flies from one to the other (fast in the middle,
 *  the look leading the body so it turns into the new scene first) */
const travelCam = (tr: { a: number; b: number; u: number; e: number }, f: number): Cam => {
  // one continuous move: the same orbit-space blend as a glide (aim slides from subject A to subject B the whole way,
  // so the lens never heads somewhere else first), a gentle lift and a slight widening at speed
  const A = run(CAMS[tr.a], f), B = run(CAMS[tr.b], f), c = mix(A, B, tr.e), sn = Math.sin(Math.PI * tr.u);
  const lift = Math.min(2.5, 0.05 * Math.hypot(B.look[0] - A.look[0], B.look[2] - A.look[2])) * sn;
  return { ...c, pos: [c.pos[0], c.pos[1] + lift, c.pos[2]], look: [c.look[0], c.look[1] + lift * 0.6, c.look[2]], fov: c.fov + 5 * sn };
};
export const camAt = (id: number, f: number): Cam => {
  const tr = travelAt(f);
  let c = tr ? travelCam(tr, f) : run(CAMS[id], f);
  const w = whipAt(f);
  if (w.yaw) {
    const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]], cs = Math.cos(w.yaw), sn = Math.sin(w.yaw);
    c = { ...c, look: [c.pos[0] + d[0] * cs - d[2] * sn, c.look[1], c.pos[2] + d[0] * sn + d[2] * cs] };
  }
  const a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const Ld = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * Ld * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
/** the subject the active camera key is framing at f (null while a glide is still settling) - for check-framing */
export const subjectsAt = (f: number): { id: number; key: number; pts: V3[] } | null => {
  if (travelAt(f)) return null;
  const s = shotAt(f), keys = CAMS[s.id];
  let k = 0;
  for (let i = 0; i < keys.length; i++) if (f >= keys[i].f) k = i;
  const key = keys[k];
  if (!key.cut && k > 0 && f < key.f + (key.dur ?? 24)) return null;
  return key.subj ? { id: s.id, key: key.f, pts: key.subj(f) } : null;
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 12 }, { f: 92, cInf: 16 }, { f: 150, cInf: 0 }, { f: 290, cInf: 12 }, { f: 345, cInf: 14 },
  { f: 410, cInf: 6 }, { f: 433, cInf: 12 }, { f: 578, cInf: 10 }, { f: 612, cInf: 0 }, { f: 655, cInf: 14 },
  { f: 697, cInf: 0 }, { f: 790, cInf: 10 }, { f: 842, cInf: 6 }, { f: 888, cInf: 8 }, { f: 950, cInf: 12 },
  { f: 1035, cInf: 10 }, { f: 1209, cInf: 12 }, { f: 1272, cInf: 16 }, { f: 1329, cInf: 14 }, { f: 1404, cInf: 4 },
  { f: 1460, cInf: 0 }, { f: 1735, cInf: 16 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  const tr = travelAt(f), open = tr ? 1 - Math.sin(Math.PI * tr.u) : 1; // no lens blur mid-flight (the motion blur is enough)
  return { cInf: (p.cInf + (d.cInf - p.cInf) * k) * open, focus: d.focus };
};
