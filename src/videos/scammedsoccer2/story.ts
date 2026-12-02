// LANTERN rebuild (ScammedSoccerLanternShort): same timings, events and camera v2 keys as src/videos/scammedsoccer/story.ts,
// but a WIDE lens (LENS deg) close to the faces, figures sized for the lantern painter, and a stronger lens blur (DOF_K).
// Timeline of "Scammed Soccer Team" (Carlos Kaiser, the Brazilian striker who never played): shots timed to
// public/shorts/scammed-soccer-team/words.json (voice 59.47 s, 30 fps). Camera v2 as in src/videos/emuwar/story.ts:
// every key names its SUBJECT (world points) and is solved with frameCam, the lens never stops, a new framing on the
// word that names a new thing, glides inside a scene, whips between places. scripts/check-framing.mjs checks every frame.
export const FPS = 30;
/** wide lens: frameCam keeps the same fill, so the camera stands ~35 % closer and the set behind opens up */
export const LENS = 56;
/** stronger background blur than the toon version */
export const DOF_K = 1.6;
export const TOTAL = 1815; // ceil(59.47 s x 30) + 30
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------------- the sets (world.ts builds them, cast.ts and the camera use the same numbers) ----------------
// 1) the stadium at the origin: pitch at z < 0 (near touchline z = 0), track, the bench (dugout) at z = BENCH_Z, the fence
//    at z = FENCE_Z, stands rising toward +z, the owner's box and the scoreboard above them. Cameras stand on the pitch side.
export const BENCH_Z = 3.2, SEAT_Y = 0.42, FENCE_Z = 7.2, FENCE_H = 1.25;
export const ROW0_Z = 8.0, ROW_D = 0.85, ROW_H = 0.5, ROW_Y0 = 0.6, ROWS = 20;
/** front edge z and top y of stand row r */
export const rowZ = (r: number) => ROW0_Z + r * ROW_D, rowY = (r: number) => ROW_Y0 + r * ROW_H;
export const BOX: V3 = [0, 5.1, 17.4]; // the owner's glass box (floor height, front at z 16.6)
export const OWNER_B: [number, number] = [0.2, 17.5];
export const SCB: V3 = [8, 14.2, 25.6]; // scoreboard centre (10 x 5 m, facing -z) on the stand roof
export const SCB_W = 10, SCB_H = 5;
export const KS: [number, number] = [1.4, 1.5]; // Kaiser on the track (hook)
export const KB: [number, number] = [0.6, 2.85]; // Kaiser's place on the bench (seated, in front of the seat)
export const KUP: [number, number] = [0.6, 2.2]; // ... standing up in front of the bench
export const MATES_B: [number, number][] = [[-2.4, 2.85], [-1.2, 2.85], [1.9, 2.85], [3.1, 2.85]];
export const COACH: [number, number] = [-2.6, 1.0];
export const KPAY: [number, number] = [-8.2, 6.5]; // Kaiser at the fence, paying the fans
export const FANS: [number, number, number][] = [[-9.6, 0, 8.55], [-8.5, 1, 9.3], [-7.2, 0, 8.55], [-6.2, 1, 9.3]]; // x, row, z
export const BANNER: V3 = [-8.0, 0.75, 7.25]; // KAISER banner hung on the fence
export const FAN_X = 7.4; // the fan Kaiser fights (row 1)
export const REF: [number, number] = [5.6, 5.9];
export const GRASS_Z = -0.2;
// 2) the nightclub (party with the stars)
export const CL: V3 = [0, 0, 200];
export const K_C: [number, number] = [0.1, 200.9];
export const STARS_C: [number, number][] = [[-1.05, 200.75], [1.2, 200.8], [-0.5, 201.75]];
export const DISCO: V3 = [0, 3.1, 201.2];
// 3) the club president's office
export const OF: V3 = [100, 0, 200];
export const PRES: [number, number] = [100.25, 201.55];
export const OF_ST: [number, number] = [98.4, 200.55];
export const OF_K: [number, number] = [102.0, 200.5];
export const DESK_Z = 200.95, DESK_Y = 0.78;
export const CONTRACT: V3 = [100.3, DESK_Y + 0.01, 200.75];
// 4) the locker room
export const LK: V3 = [-100, 0, 200];
export const K_L: [number, number] = [-100.3, 201.0]; // Kaiser seated (locker shot 7)
export const K_LS: [number, number] = [-100.3, 200.55]; // Kaiser standing (phone, and when he stands up to lie)
export const MATES_L: [number, number][] = [[-101.85, 201.0], [-98.75, 201.0]];
export const LDOOR: V3 = [-104.9, 0, 199.0]; // door in the left wall (hinge at its -z edge)
export const OWN_L: [number, number] = [-101.75, 200.05];

// ---------------- movers: cast.ts draws them here, the camera tracks the same numbers ----------------
export type Move = { x: number; z: number; dx: number; dz: number; phase: number; moving: boolean };
const STRIDE = 1.6;
export const walkLine = (x0: number, z0: number, x1: number, z1: number, t0: number, t1: number, t: number, stride = STRIDE): Move => {
  const len = Math.hypot(x1 - x0, z1 - z0) || 1, u = clamp01((t - t0) / (t1 - t0)), d = len * u;
  return { x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, dx: (x1 - x0) / len, dz: (z1 - z0) / len, phase: (d / stride) % 1, moving: u > 0 && u < 1 };
};
/** the hook: a stray ball flies in past the lens, whizzes by Kaiser's head (he leans away), hits the fence */
export const ballHook = (t: number): V3 => {
  const P: V3[] = [[1.05, 1.35, -8.5], [KS[0], 1.68, KS[1]], [1.75, 1.9, FENCE_Z - 0.2], [2.1, 0.11, FENCE_Z - 0.7], [2.6, 0.11, FENCE_Z - 1.3]];
  const T = [0, 0.9, 1.2, 1.55, 2.6];
  if (t >= T[T.length - 1]) return P[P.length - 1];
  let i = 0; while (i < T.length - 2 && t > T[i + 1]) i++;
  const u = clamp01((t - T[i]) / (T[i + 1] - T[i])), a = P[i], b = P[i + 1];
  const hop = i === 2 ? 0.45 * Math.sin(Math.PI * u) : 0;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + hop, a[2] + (b[2] - a[2]) * (i === 3 ? 1 - (1 - u) ** 2 : u)];
};
/** shot 4 ("field"): an opponent sprints the ball down the touchline right in front of the bench */
/** the hook's slow-motion: the ball's progress eases in so it seems to hang in the air before it whips past */
export const T_DODGE = 0.72, T_WHIZ = 0.9;
export const touchRun = (t: number) => walkLine(-9.5, -0.7, 9.5, -0.9, 17.4, 19.3, t, 2.4);
/** shot 4: Kaiser gets up off the bench (20.3), grabs the hamstring (20.48), goes down (21.45) */
export const T_STANDUP = 20.25, T_HAM = 20.48, T_FALL = 21.42;
/** shot 6: he runs to the fence (37.2 .. 38.0), jumps it (38.06 .. 38.55), lands on the first row */
export const RUN0 = 37.15, RUN1 = 37.95, JUMP1 = 38.55;
export const kaiserRun = (t: number) => { const mid = RUN0 + (RUN1 - RUN0) * 0.6; return t < mid ? walkLine(KUP[0], KUP[1], 5.0, KUP[1] + 0.3, RUN0, mid, t, 2.4) : walkLine(5.0, KUP[1] + 0.3, 6.4, FENCE_Z - 0.55, mid, RUN1, t, 2.4); };
export const kaiserJump = (t: number): V3 => {
  const u = clamp01((t - RUN1) / (JUMP1 - RUN1));
  return [6.4 + 0.5 * u, rowY(0) * u + 1.35 * Math.sin(Math.PI * u), FENCE_Z - 0.55 + (ROW0_Z + 0.35 - (FENCE_Z - 0.55)) * u];
};
/** the fight on row 0/1 (39.16 .. 41.0), then stewards walk him out along row 0 ("before he ever stepped on the grass") */
export const FIGHT: [number, number] = [39.1, 41.05];
export const T_RED = 41.3;
export const kaiserOut = (t: number) => walkLine(6.9, ROW0_Z + 0.35, 12.0, ROW0_Z + 0.35, 41.75, 44.2, t);
export const refWalk = (t: number) => walkLine(REF[0] - 3.4, REF[1] - 4.6, REF[0], REF[1], 39.6, 41.05, t, 2.2);
/** shot 7: the owner storms through the locker room door (45.3 .. 46.6) */
export const T_DOOR = 45.42;
export const OWNER_IN = 45.55;
export const ownerWalk = (t: number) => walkLine(LDOOR[0] + 0.3, LDOOR[2] + 0.45, OWN_L[0], OWN_L[1], OWNER_IN, 46.75, t, 2.0);
export const T_KSTAND = 49.0; // Kaiser stands up to look him in the eye
/** background players on the pitch: shuttle runs, passing a ball (world.ts draws the ball) */
export const PLAYERS: { a: [number, number]; b: [number, number]; per: number; off: number; team: number }[] = [
  { a: [-14, -18], b: [-4, -26], per: 6.4, off: 0.1, team: 0 }, { a: [6, -14], b: [16, -24], per: 7.2, off: 0.6, team: 0 },
  { a: [-8, -34], b: [2, -20], per: 5.6, off: 0.3, team: 1 }, { a: [10, -32], b: [-2, -16], per: 6.8, off: 0.8, team: 1 },
  { a: [-20, -28], b: [-12, -12], per: 8.0, off: 0.45, team: 0 }, { a: [18, -18], b: [24, -34], per: 7.6, off: 0.2, team: 1 },
  { a: [-3, -9], b: [9, -7], per: 4.6, off: 0.5, team: 0 }, { a: [11, -10], b: [-1, -11], per: 4.2, off: 0.15, team: 1 },
];
export const playerAt = (i: number, t: number): Move => {
  const P = PLAYERS[i], u = ((t / P.per + P.off) % 1 + 1) % 1, back = u >= 0.5, v = smooth(back ? (u - 0.5) * 2 : u * 2);
  const [x0, z0] = back ? P.b : P.a, [x1, z1] = back ? P.a : P.b;
  const len = Math.hypot(x1 - x0, z1 - z0), sp = len / (P.per / 2);
  return { x: x0 + (x1 - x0) * v, z: z0 + (z1 - z0) * v, dx: (x1 - x0) / len, dz: (z1 - z0) / len, phase: ((t * sp) / 2.2) % 1, moving: true };
};

// event times (sound + cast + world)
export const T_ZERO = 6.02, T_STAMP = 14.08, T_CONTRACT = 14.6, T_PHONE = 23.6, T_OFFERS = [25.6, 27.7] as const, T_CASH = 28.6;
export const T_WALL = 31.94, T_FURIOUS = 33.72, T_POINT = 34.8, T_WARM = 35.62, T_THIEF = 53.3, T_MOVED = 54.75, T_EXTEND = 56.45, T_DOUBLE = 58.15;
export const T_LIE = 51.0;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; tau: (t: number) => number };
const S = (id: number, a: number, b: number, light: Light = "day"): ShotDef => ({ id, a, b, light, tau: (t) => t });
export const SHOTS: ShotDef[] = [
  S(1, 0, 203), // "This guy scammed his way onto professional soccer teams for twenty years, without ever scoring a single goal."
  S(2, 203, 368, "golden"), // "You see, Carlos Kaiser started by partying with real Brazilian stars, who liked him so much"
  S(3, 368, 479), // "they convinced massive clubs to sign him. Once he had the contract,"
  S(4, 479, 673), // "his only job was staying off the field. Every time a coach ... fake an injury."
  S(5, 673, 844), // "And in the locker room, he'd shout into a fake toy cell phone, pretending rival teams were begging to buy him,"
  S(6, 844, 1324), // "and he even paid fans ... the furious club owner ordered him to warm up ... before he ever stepped on the grass."
  S(7, 1324, TOTAL), // "After the match, the owner stormed into the locker room ... doubled his salary."
];
export const XFADE: Record<number, number> = {};
export const FLASH_AT = Math.round(T_RED * FPS) - 1; // a flash pop on "ejected"
/** whip pans: every cut here jumps to another place or time */
export const WHIPS = [203, 368, 479, 673, 844, 1324];
export const TRAVELS: [number, number, number, number][] = [];
export type Wipe = { f: number; dist: number; side?: number; from: number; until: number; props: { kind: string; h: number; dx?: number; dz?: number }[] };
export const WIPES: Wipe[] = [];
export const travelAt = (f: number) => {
  for (const [a, b, f0, f1] of TRAVELS) if (f >= f0 && f < f1) { const u = (f - f0 + 0.5) / (f1 - f0); return { a, b, u, e: glide(u) }; }
  return null;
};
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Subj = (f: number) => V3[];
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot; subj?: Subj };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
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
const full = (c: Shot): Cam => ({ fov: LENS, roll: 0, ...c });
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

export type FrameOpt = { az: number; el: number; fill?: number; wfill?: number; fov?: number; y?: number; x?: number; roll?: number };
export const frameCam = (pts: V3[], o: FrameOpt): Shot => {
  const fov = o.fov ?? LENS, tv = Math.tan(rad(fov) / 2), th = tv * (9 / 16), fill = o.fill ?? 0.6, wfill = o.wfill ?? 0.8;
  const n = pts.length, c: V3 = [0, 0, 0];
  for (const p of pts) for (let k = 0; k < 3; k++) c[k] += p[k] / n;
  const az = rad(o.az), el = rad(o.el);
  const back: V3 = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  const right: V3 = [-Math.cos(az), 0, -Math.sin(az)];
  const up: V3 = [-Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)];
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
const orbit = (subj: Subj, f0: number, f1: number, o: { az: Range; el: Range; fill?: Range; fov?: number; y?: Range; x?: Range; roll?: Range; wfill?: number }) =>
  (f: number): Shot => {
    const u = clamp01((f - f0) / Math.max(1, f1 - f0));
    return frameCam(subj(f), { az: at2(o.az, u, 0), el: at2(o.el, u, 0), fill: at2(o.fill, u, 0.6), fov: o.fov, y: at2(o.y, u, 0.45), x: at2(o.x, u, 0.5), roll: at2(o.roll, u, 0), wfill: o.wfill });
  };
const K = (f: number, f1: number, subj: Subj, o: Parameters<typeof orbit>[3], glideF = 0): Key => ({ f, cut: !glideF, dur: glideF || undefined, subj, s: orbit(subj, f, f1, o) });

// ---- subject builders ----
const upper = (x: number, z: number, top = 1.98, bot = 0.75, y = 0): V3[] => [[x - 0.3, y + bot, z], [x + 0.3, y + bot, z], [x, y + top, z]];
const head = (x: number, z: number, top = 2.0, bot = 1.2, y = 0): V3[] => [[x - 0.28, y + bot, z], [x + 0.28, y + bot, z], [x, y + top, z]];
const seated = (x: number, z: number, top = 1.78, bot = 0.5): V3[] => [[x - 0.32, bot, z], [x + 0.32, bot, z], [x, top, z]];
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): V3[] => [[x0, y0, z0], [x1, y0, z1], [x0, y1, z1], [x1, y1, z0]];
const around = (p: V3, rx: number, ry: number, rz = rx): V3[] => box(p[0] - rx, p[0] + rx, p[1] - ry, p[1] + ry, p[2] - rz, p[2] + rz);
const cst = (pts: V3[]): Subj => () => pts;
const mv = (m: Move, top = 1.98, bot = 0.75, y = 0) => upper(m.x, m.z, top, bot, y);
const scbPts = box(SCB[0] - SCB_W / 2, SCB[0] + SCB_W / 2, SCB[1] - SCB_H / 2, SCB[1] + SCB_H / 2, SCB[2] - 0.1, SCB[2] - 0.1);
const ownerBox = upper(OWNER_B[0], OWNER_B[1], 1.98, 0.7, BOX[1]);
const fanPts = FANS.flatMap(([x, r, z]) => upper(x, z, 1.95, 0.9, rowY(r)));
const roomWide = (o: V3, x0: number, x1: number) => box(o[0] + x0, o[0] + x1, 0.2, 2.3, o[2] + 0.6, o[2] + 1.2);

const CAMS: Record<number, Key[]> = {
  // 1: HOOK - a stray ball flies in past the lens and whizzes by Kaiser's head (he leans out of its way: he never touches
  //    it) -> "professional soccer teams": wide on him and the team bench -> "twenty years": his shirt flicks through club
  //    colours on a push-in -> "without ever scoring a single goal": up to the scoreboard, GOALS 0
  1: [
    K(0, 26, (f) => { const b = ballHook(T(f)); return [...around(b, 0.16, 0.16, 0.16), ...head(KS[0], KS[1], 1.95, 1.3)]; }, { az: [-6, -3], el: [3, 1], fill: [0.5, 0.56], wfill: 0.7, y: 0.5, roll: [-0.06, 0.03] }),
    K(26, 54, cst(upper(KS[0], KS[1], 2.05, 0.7)), { az: [-22, -12], el: [-6, -4], fill: [0.62, 0.68], wfill: 0.85, y: 0.44, roll: [0.06, 0.02] }, 12),
    K(50, 104, cst([...upper(KS[0], KS[1]), ...box(-0.6, 3.4, 0.3, 1.6, BENCH_Z - 0.3, BENCH_Z - 0.3)]), { az: [30, 22], el: [5, 7], fill: [0.66, 0.72], wfill: 0.9, y: 0.46 }, 14),
    K(100, 140, cst(upper(KS[0], KS[1], 2.02, 0.85)), { az: [-12, -24], el: [2, 4], fill: [0.62, 0.72], wfill: 0.85, y: 0.43 }, 10),
    K(136, 203, cst(scbPts), { az: [-4, 2], el: [-16, -12], fill: [0.52, 0.6], wfill: 0.9, y: 0.48 }, 16),
  ],
  // 2: the nightclub: Kaiser on the dance floor ("Carlos Kaiser") -> "partying with real Brazilian stars": wide on the
  //    stars dancing with him -> "who liked him so much": him and the star laughing, arms round each other
  2: [
    K(203, 262, cst(upper(K_C[0], K_C[1], 2.05)), { az: [-20, -10], el: [3, 6], fill: [0.6, 0.68], wfill: 0.85, y: 0.44 }),
    K(258, 330, cst([...upper(K_C[0], K_C[1]), ...STARS_C.flatMap(([x, z]) => upper(x, z, 1.98, 0.6))]), { az: [14, 6], el: [5, 8], fill: [0.62, 0.68], wfill: 0.8, y: 0.46 }, 12),
    K(326, 368, cst([...upper(K_C[0], K_C[1]), ...upper(STARS_C[0][0], STARS_C[0][1])]), { az: [-6, 2], el: [3, 4], fill: [0.66, 0.72], wfill: 0.9, y: 0.45, roll: [0, -0.04] }, 10),
  ],
  // 3: the president's office: "convinced massive clubs": the star vouching, the president listening -> "to sign him":
  //    the stamp comes down on the contract -> "Once he had the contract": Kaiser holds it up
  3: [
    K(368, 420, cst([...upper(OF_ST[0], OF_ST[1]), ...upper(PRES[0], PRES[1], 2.0, 0.9)]), { az: [-14, -6], el: [4, 6], fill: [0.62, 0.68], wfill: 0.92, y: 0.45 }),
    K(414, 446, cst([...around([CONTRACT[0], CONTRACT[1] + 0.1, CONTRACT[2]], 0.4, 0.1, 0.25), ...head(PRES[0], PRES[1])]), { az: [6, -2], el: [24, 20], fill: [0.5, 0.56], wfill: 0.85, y: 0.46 }, 8),
    K(440, 479, cst(upper(OF_K[0], OF_K[1], 2.05, 0.8)), { az: [16, 8], el: [3, 4], fill: [0.62, 0.7], wfill: 0.85, y: 0.44, roll: [0, 0.04] }, 8),
  ],
  // 4: the bench: "his only job was staying off the field": lounging on the bench -> "field": wider, a player sprints by
  //    in front of him -> "a coach tried to put him in": the coach waving him on -> "grab his hamstring" -> "fake an
  //    injury": flat on the grass-side track, the coach aghast
  4: [
    K(479, 540, cst(seated(KB[0], KB[1])), { az: [-24, -14], el: [4, 6], fill: [0.56, 0.64], wfill: 0.85, y: 0.44 }),
    K(534, 570, cst([...seated(KB[0], KB[1]), ...seated(MATES_B[2][0], MATES_B[2][1]), [KB[0] - 1.6, 0.2, 0.2]]), { az: [10, 18], el: [3, 5], fill: [0.62, 0.68], wfill: 0.92, y: 0.47 }, 12),
    K(564, 610, cst([...upper(COACH[0], COACH[1], 2.1), ...seated(KB[0], KB[1])]), { az: [-30, -22], el: [3, 5], fill: [0.68, 0.74], wfill: 0.9, y: 0.45 }, 10),
    K(606, 644, cst(upper(KUP[0], KUP[1], 1.98, 0.25)), { az: [14, 6], el: [2, 0], fill: [0.66, 0.72], wfill: 0.85, y: 0.45 }, 8),
    K(640, 673, cst(box(KUP[0] - 1.0, KUP[0] + 1.0, 0.0, 0.8, KUP[1], KUP[1])), { az: [-6, 4], el: [14, 12], fill: [0.3, 0.34], wfill: 0.9, y: 0.5, roll: [0, 0.05] }, 8),
  ],
  // 5: the locker room: "in the locker room" wide -> "he'd shout into a fake toy cell phone" -> close on the toy phone ->
  //    "rival teams were begging to buy him": offers pop out of the phone -> the team, jaws dropped ("buy him")
  5: [
    K(673, 704, cst([...upper(K_LS[0], K_LS[1]), ...MATES_L.flatMap(([x, z]) => seated(x, z))]), { az: [-10, -2], el: [6, 8], fill: [0.7, 0.76], wfill: 0.86, y: 0.5 }),
    K(700, 730, cst(upper(K_LS[0], K_LS[1], 2.05, 0.8)), { az: [18, 10], el: [2, 4], fill: [0.62, 0.68], wfill: 0.85, y: 0.44 }, 10),
    K(726, 766, cst(head(K_LS[0] + 0.12, K_LS[1], 2.0, 1.25)), { az: [-4, 4], el: [0, 2], fill: [0.46, 0.52], wfill: 0.8, y: 0.42, roll: [0.03, -0.02] }, 8),
    K(762, 806, cst([...head(K_LS[0], K_LS[1], 2.0, 1.1), ...around([K_LS[0] + 0.1, 2.75, K_LS[1] - 0.2], 0.9, 0.45, 0.05)]), { az: [-10, -4], el: [-2, 0], fill: [0.66, 0.72], wfill: 0.9, y: 0.46 }, 10),
    K(802, 844, cst([...MATES_L.flatMap(([x, z]) => seated(x, z)), ...upper(K_LS[0], K_LS[1])]), { az: [20, 12], el: [4, 6], fill: [0.68, 0.74], wfill: 0.84, y: 0.46 }, 10),
  ],
  // 6: the stadium, one gliding camera: "paid fans": Kaiser hands cash over the fence -> "to chant his name": the fans and
  //    the KAISER banner -> "hit a wall": up to the scoreboard, 0-3 slams in -> "his team was losing": the gloomy bench ->
  //    "the furious club owner" in his box -> "ordered him to warm up": the owner pointing down at Kaiser -> Kaiser aghast
  //    -> "out of excuses" -> the run and "jumped the fence" -> "fighting a fan" -> "ejected": the red card ->
  //    "before he ever stepped on the grass": from grass level as he's marched away along the stands
  6: [
    K(844, 888, cst([...upper(KPAY[0], KPAY[1]), ...upper(FANS[1][0], FANS[1][2], 1.95, 0.9, rowY(1))]), { az: [-12, -4], el: [8, 10], fill: [0.66, 0.72], wfill: 0.9, y: 0.46 }),
    K(884, 912, cst([...fanPts, ...around(BANNER, 1.2, 0.3, 0.02)]), { az: [6, 12], el: [1, 3], fill: [0.66, 0.72], wfill: 0.94, y: 0.46 }, 10),
    K(908, 976, cst(scbPts), { az: [-2, 4], el: [-14, -10], fill: [0.56, 0.64], wfill: 0.9, y: 0.48 }, 18),
    K(972, 1008, cst([...[MATES_B[1], MATES_B[2]].flatMap(([x, z]) => seated(x, z)), ...seated(KB[0], KB[1])]), { az: [-8, 0], el: [5, 7], fill: [0.62, 0.68], wfill: 0.86, y: 0.46 }, 14),
    K(1004, 1040, cst(ownerBox), { az: [-10, -2], el: [-8, -5], fill: [0.62, 0.68], wfill: 0.85, y: 0.45 }, 16),
    K(1036, 1068, cst([...upper(OWNER_B[0], OWNER_B[1], 1.98, 1.0, BOX[1]), ...seated(KB[0], KB[1])]), { az: [-24, -18], el: [2, 4], fill: [0.8, 0.84], wfill: 0.9, y: 0.48 }, 12),
    K(1064, 1108, cst(seated(KB[0], KB[1], 1.6, 0.7)), { az: [8, 2], el: [2, 4], fill: [0.52, 0.6], wfill: 0.8, y: 0.43, roll: [0, -0.04] }, 8),
    K(1104, 1146, (f) => { const t = T(f), m = t < RUN0 ? null : kaiserRun(t); return m ? mv(m, 2.0, 0.2) : [...upper(KUP[0], KUP[1], 2.0, 0.2), ...upper(COACH[0], COACH[1], 2.0, 1.0)]; },
      { az: [-30, -38], el: [4, 6], fill: [0.62, 0.66], wfill: 0.9, y: 0.46 }, 12),
    K(1142, 1172, (f) => { const p = kaiserJump(T(f)); return [...upper(p[0], p[2], 2.0, 0.1, p[1]), [6.6, FENCE_H, FENCE_Z]]; }, { az: [-34, -28], el: [3, 5], fill: [0.66, 0.7], wfill: 0.9, y: 0.48 }, 8),
    K(1168, 1232, cst([...upper(6.9, ROW0_Z + 0.35, 2.0, 0.6, rowY(0)), ...upper(FAN_X, rowZ(1) + 0.35, 1.95, 0.7, rowY(1))]), { az: [8, 0], el: [3, 5], fill: [0.66, 0.72], wfill: 0.9, y: 0.46 }, 10),
    K(1228, 1256, cst([...upper(REF[0], REF[1], 2.35, 0.8), ...upper(6.9, ROW0_Z + 0.35, 2.0, 0.9, rowY(0))]), { az: [-20, -12], el: [2, 4], fill: [0.7, 0.76], wfill: 0.9, y: 0.46 }, 8),
    K(1252, 1324, (f) => { const m = kaiserOut(T(f)), s = kaiserOut(T(f) + 0.55); return [...mv(m, 2.0, 0.3, rowY(0)), ...mv(s, 2.0, 0.3, rowY(0))]; }, { az: [-24, -32], el: [-5, -4], fill: [0.5, 0.56], wfill: 0.8, y: 0.42 }, 12),
  ],
  // 7: back in the locker room: "After the match": the team slumped, Kaiser on the bench -> "the owner stormed in" through
  //    the door -> "ready to fire him" -> "on the spot" -> "Kaiser looked him dead in the eye" -> "lied that the fan had
  //    been calling the owner a thief" (a bubble) -> the owner, stung -> "so moved by his loyalty" -> "extended Kaiser's
  //    contract": the contract unrolls to the floor -> "doubled his salary": cash rains on Kaiser
  7: [
    K(1324, 1356, cst([...seated(K_L[0], K_L[1]), ...seated(MATES_L[0][0], MATES_L[0][1])]), { az: [16, 10], el: [3, 4], fill: [0.62, 0.68], wfill: 0.85, y: 0.46 }),
    K(1352, 1410, (f) => [...mv(ownerWalk(T(f)), 2.0, 0.3), ...seated(K_L[0], K_L[1])], { az: [10, 16], el: [3, 5], fill: [0.66, 0.72], wfill: 0.92, y: 0.46 }, 8),
    K(1406, 1448, cst([...upper(OWN_L[0], OWN_L[1], 2.0, 0.8), ...seated(K_L[0], K_L[1])]), { az: [16, 8], el: [2, 4], fill: [0.66, 0.72], wfill: 0.9, y: 0.45 }, 10),
    K(1444, 1478, cst(head(OWN_L[0], OWN_L[1], 2.0, 1.15)), { az: [-12, -4], el: [-2, 0], fill: [0.46, 0.52], wfill: 0.8, y: 0.42, roll: [0, 0.06] }, 8),
    K(1474, 1528, cst(head(K_LS[0], K_LS[1], 2.0, 1.2)), { az: [4, 0], el: [0, 1], fill: [0.42, 0.52], wfill: 0.8, y: 0.42 }, 6),
    K(1524, 1598, cst([...head(K_LS[0], K_LS[1], 2.0, 1.1), ...around([K_LS[0] - 0.75, 2.6, K_LS[1] - 0.25], 0.55, 0.45, 0.05)]), { az: [-12, -4], el: [0, 2], fill: [0.64, 0.7], wfill: 0.9, y: 0.46 }, 10),
    K(1594, 1616, cst(head(OWN_L[0], OWN_L[1], 2.0, 1.15)), { az: [-16, -10], el: [0, 1], fill: [0.46, 0.5], wfill: 0.8, y: 0.42 }, 6),
    K(1612, 1692, cst([...upper(OWN_L[0], OWN_L[1], 2.0, 0.85), ...upper(K_LS[0], K_LS[1], 2.0, 0.85)]), { az: [-16, -6], el: [2, 4], fill: [0.64, 0.7], wfill: 0.9, y: 0.45 }, 10),
    K(1688, 1742, cst([...upper(OWN_L[0], OWN_L[1], 2.0, 0.0), [OWN_L[0], 0.05, OWN_L[1] - 0.4]]), { az: [14, 8], el: [3, 5], fill: [0.78, 0.82], wfill: 0.9, y: 0.48 }, 10),
    K(1738, TOTAL, cst([...upper(K_LS[0], K_LS[1], 2.0, 0.6), [K_LS[0], 3.0, K_LS[1] - 0.3]]), { az: [10, 22], el: [3, 5], fill: [0.66, 0.74], wfill: 0.9, y: 0.46, roll: [0, 0.05] }, 8),
  ],
};

// impact kicks: the image offset flips sign every frame and decays over 7 f
const KICKS: [number, number][] = [
  [T_WHIZ, 0.8], [T_ZERO, 0.5], [T_STAMP, 0.7], [T_HAM, 0.4], [T_FALL + 0.1, 0.8], [T_PHONE, 0.3], [25.92, 0.3], [T_WALL, 0.8],
  [T_FURIOUS, 0.4], [T_WARM, 0.5], [JUMP1, 0.6], [39.38, 0.6], [40.06, 0.5], [40.5, 0.5], [T_RED, 0.8], [T_DOOR, 0.9], [47.56, 0.5],
  [T_THIEF, 0.6], [T_DOUBLE, 0.7],
];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const whipAt = (f: number) => {
  const tr = travelAt(f);
  if (tr) return { yaw: 0, blur: 12 * Math.sin(Math.PI * tr.u) ** 2 };
  for (const w of WHIPS) {
    if (f >= w - 4 && f < w) { const u = (f - (w - 5)) / 5; return { yaw: 0.55 * u * u, blur: 14 * u }; }
    if (f >= w && f < w + 4) { const u = 1 - (f - w + 1) / 5; return { yaw: -0.55 * u * u, blur: 14 * u }; }
  }
  return { yaw: 0, blur: 0 };
};
export const camAt = (id: number, f: number): Cam => {
  let c = run(CAMS[id], f);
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
export const subjectsAt = (f: number): { id: number; key: number; pts: V3[] } | null => {
  const s = shotAt(f), keys = CAMS[s.id];
  let k = 0;
  for (let i = 0; i < keys.length; i++) if (f >= keys[i].f) k = i;
  const key = keys[k];
  if (!key.cut && k > 0 && f < key.f + (key.dur ?? 24)) return null;
  return key.subj ? { id: s.id, key: key.f, pts: key.subj(f) } : null;
};
/** every camera position the film uses for shot `id` (world.ts keeps props out of these sight lines) */
export const camSamples = (id: number, step = 3) => {
  const s = SHOTS[id - 1], out: Cam[] = [];
  for (let f = s.a; f < s.b; f += step) out.push(camAt(id, f));
  return out;
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 12, focus: () => [KS[0], 1.6, KS[1]] }, { f: 50, cInf: 6 }, { f: 100, cInf: 12 }, { f: 136, cInf: 3 },
  { f: 203, cInf: 12 }, { f: 258, cInf: 8 }, { f: 326, cInf: 12 },
  { f: 368, cInf: 8 }, { f: 414, cInf: 12 }, { f: 440, cInf: 12 },
  { f: 479, cInf: 12 }, { f: 534, cInf: 8 }, { f: 564, cInf: 8 }, { f: 606, cInf: 12 }, { f: 640, cInf: 8 },
  { f: 673, cInf: 6 }, { f: 700, cInf: 10 }, { f: 726, cInf: 14 }, { f: 762, cInf: 10 }, { f: 802, cInf: 8 },
  { f: 844, cInf: 8 }, { f: 884, cInf: 8 }, { f: 908, cInf: 3 }, { f: 972, cInf: 8 }, { f: 1004, cInf: 8 }, { f: 1036, cInf: 3 },
  { f: 1064, cInf: 12 }, { f: 1104, cInf: 6 }, { f: 1168, cInf: 8 }, { f: 1228, cInf: 8 }, { f: 1252, cInf: 5 },
  { f: 1324, cInf: 6 }, { f: 1352, cInf: 6 }, { f: 1406, cInf: 8 }, { f: 1444, cInf: 14 }, { f: 1474, cInf: 14 }, { f: 1524, cInf: 10 },
  { f: 1594, cInf: 14 }, { f: 1612, cInf: 8 }, { f: 1688, cInf: 6 }, { f: 1738, cInf: 8 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: (p.cInf + (d.cInf - p.cInf) * k) * DOF_K, focus: d.focus };
};
export { hh };
