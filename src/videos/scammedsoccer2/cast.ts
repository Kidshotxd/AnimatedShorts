// Who is where, how they stand and what they hold, shot by shot (the same beats as the toon version's cast.ts, drawn
// with the lantern painter). Arms can reach a WORLD point ({ world: [x, y, z] }): world.ts projects it into the card.
import type { Arm, Expr, Look, Pose } from "../lantern/figure";
import { fanLook } from "../lantern/stadium";
import type { PropKind } from "./actor";
import {
  FPS, smooth, clamp01, hh, V3, Move, walkLine, KS, KB, KUP, MATES_B, COACH, KPAY, FANS, FAN_X, REF, ROW0_Z, rowY, rowZ, BOX, OWNER_B, K_C, STARS_C,
  PRES, OF_ST, OF_K, K_L, K_LS, MATES_L, OWN_L, ballHook, T_DODGE, T_WHIZ, OWNER_IN, kaiserRun, kaiserJump, kaiserOut, refWalk, ownerWalk, touchRun,
  T_STANDUP, T_HAM, T_FALL, RUN0, RUN1, JUMP1, FIGHT, T_RED, T_STAMP, T_CONTRACT, T_PHONE, T_OFFERS, T_FURIOUS, T_POINT, T_WARM,
  T_KSTAND, T_LIE, T_THIEF, T_MOVED, T_EXTEND, T_DOUBLE, T_DOOR, CONTRACT, DESK_Y, CL,
} from "./story";

export type ArmW = Arm | { world: V3; bend?: number; front?: boolean };
export type PoseW = Omit<Pose, "armL" | "armR"> & { armL?: ArmW; armR?: ArmW };
export type Hold = { kind: PropKind; at?: V3; rot?: number; amount?: number; toward?: number };
export type Dir = { id: string; look: Look; lookId: string; pose: PoseW; x: number; y: number; z: number; roll?: number; ground?: number | null; res?: number; hold?: { L?: Hold; R?: Hold } };
export type Bubble = { kind: "offer" | "thief"; i: number; k: number; x: number; y: number; z: number; w: number; h: number };
export type Stage = {
  people: Dir[]; bubbles: Bubble[];
  puffs: { x: number; y: number; z: number; u: number; s: number }[];
  flashes: { x: number; y: number; z: number; u: number }[];
  hookBall?: V3; runBall?: V3; stamp?: V3; rain: number;
};

// ---------------- looks ----------------
const RED = "#c8352e", WHITE = "#efe9df", BLACK = "#1d1b1a";
const KIT = (seed: number, number: string, hair: Look["hair"], extra: Partial<Look> = {}): Look =>
  ({ seed, shirt: { kind: "stripesV", a: RED, b: WHITE, w: 36 }, shorts: WHITE, socks: RED, boots: BLACK, collar: WHITE, number, hair, ...extra });
export const KAISER = KIT(7, "10", { col: "#1f1510", style: "curly" }, { moustache: "#1f1510", blush: true });
const KAISER_PARTY: Look = { seed: 7, shirt: { kind: "weave", a: "#f2a23a", b: "#c8352e", c: "#ffe08a" }, pants: "#2a2d36", boots: "#5a3a22", chain: "#e8c45a",
  hair: { col: "#1f1510", style: "curly" }, moustache: "#1f1510", blush: true, collar: "#f2a23a" };
/** "for twenty years": his shirt flicks through the clubs he signed for */
const CLUB_SHIRTS: Look["shirt"][] = [{ kind: "solid", a: "#1d1f24" }, { kind: "stripesV", a: "#2a5aa8", b: "#1d1f24", w: 36 }, { kind: "solid", a: "#2f8a4a" },
  { kind: "stripesH", a: "#f2c23a", b: "#2f8a4a", w: 40 }, { kind: "solid", a: "#7a2a3a" }, { kind: "stripesV", a: "#e8e8e8", b: "#1d1f24", w: 36 }, { kind: "stripesV", a: RED, b: WHITE, w: 36 }];
const MATES: Look[] = [
  KIT(21, "7", { col: "#3a2618", style: "short" }), KIT(33, "4", { col: "#111", style: "bald" }, { headW: 1.06 }), KIT(45, "9", { col: "#1c1612", style: "afro" }),
  KIT(57, "11", { col: "#c9a050", style: "short" }, { blush: true }), KIT(69, "5", { col: "#2a201a", style: "curly" }, { moustache: "#2a201a" }),
];
const AWAY: Look = { seed: 81, shirt: { kind: "solid", a: "#2a5aa8" }, shorts: "#1d2a50", socks: "#2a5aa8", boots: BLACK, collar: "#f4f4f0", number: "8", hair: { col: "#c9a050", style: "short" } };
const COACH_L: Look = { seed: 91, shirt: { kind: "solid", a: "#1f3f86" }, pants: "#1f3f86", boots: WHITE, hair: { col: "#222", style: "cap", cap: RED }, moustache: "#8a8a90", bodyW: 1.2, collar: "#e8e8e8" };
const PRES_L: Look = { seed: 101, shirt: { kind: "solid", a: "#5a5f6a" }, suit: { lapel: "#4a4f5a", tie: "#8a1a1a" }, pants: "#3a3f4a", boots: BLACK, hair: { col: "#b9bec8", style: "side" }, headW: 1.04, bodyW: 1.25 };
const OWNER_L: Look = { seed: 111, shirt: { kind: "solid", a: "#efe9da" }, suit: { lapel: "#e2dccb", tie: "#d8a93a", shirt: "#2a2a30" }, pants: "#efe9da", boots: "#6a4a2a",
  hair: { col: "#3a3f4a", style: "slick" }, moustache: "#3a3f4a", bodyW: 1.32, headW: 1.04, chain: "#e8c45a" };
const REF_L: Look = { seed: 121, shirt: { kind: "solid", a: "#1d1b1a" }, shorts: "#1d1b1a", socks: BLACK, boots: BLACK, collar: "#e8e8e8", hair: { col: "#6a4a2a", style: "short" } };
const STEW_L: Look = { seed: 131, shirt: { kind: "solid", a: "#2a2d36" }, vest: "#e8d23a", pants: "#2a2d36", boots: BLACK, hair: { col: "#222", style: "cap", cap: "#2a2d36" }, bodyW: 1.2 };
const STARS: Look[] = [
  { seed: 141, shirt: { kind: "stripesH", a: "#f2d23a", b: "#2f8a4a", w: 34 }, pants: "#f4f4f0", boots: WHITE, hair: { col: "#1d1f24", style: "short" }, chain: "#e8c45a" },
  { seed: 151, shirt: { kind: "check", a: "#3a7ad0", b: "#f4f4f0", w: 26 }, pants: "#2a2d36", boots: BLACK, hair: { col: "#2a1a12", style: "afro" }, shades: true },
  { seed: 161, shirt: { kind: "solid", a: "#e04a8a" }, pants: "#3a3f4a", boots: "#c9a050", hair: { col: "#1d1f24", style: "curly" }, moustache: "#1d1f24", collar: "#f4f4f0" },
];
const DANCERS: Look[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
  seed: 171 + i * 7, shirt: i % 2 ? { kind: "sequin", a: ["#8a5aff", "#ff4fa0", "#4fc8ff", "#f2c23a"][i % 4], b: "#ffffff" } : { kind: "weave", a: ["#ff4fa0", "#4fc8ff", "#3dff9a", "#f2a23a"][i % 4], b: "#2a2d36", c: "#ffffff" },
  pants: ["#2a2d36", "#1d1b1a", "#4a2a5a"][i % 3], boots: BLACK, hair: { col: ["#1d1f24", "#c9a050", "#6a3a2a", "#1d1f24"][i % 4], style: (["bun", "afro", "short", "curly"] as const)[i % 4] },
  blush: i % 3 === 0, shades: i === 5,
}) as Look);
const FAN: Look[] = [0, 1, 2, 3, 4, 5, 6].map((i) => fanLook(i * 3 + 1));
FAN[4] = { ...fanLook(13), shirt: { kind: "solid", a: RED }, hair: { col: "#222", style: "cap", cap: RED }, moustache: "#2a1e16", bodyW: 1.2 }; // the fan Kaiser fights

// ---------------- helpers ----------------
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const blinkAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) { const k = f - s; if (k >= 0 && k < 4) return LID[k]; s += Math.round(15 + 54 * hh(i * 31 + n, 13)); }
  return 0;
};
const IDLE: Arm = { a: 16, e: -22 };
const SIT_ARMS = { armL: { a: 12, e: 40 }, armR: { a: 12, e: 40 } };
const dance = (t: number, ph: number): Partial<Pose> => ({
  armL: { a: 100 + 60 * Math.sin(t * 7.2 + ph), e: 30 + 30 * Math.sin(t * 3.6 + ph) }, armR: { a: 100 + 60 * Math.sin(t * 7.2 + ph + Math.PI), e: -10 + 30 * Math.sin(t * 3.6 + ph) },
  bob: -Math.abs(Math.sin(t * 7.2 + ph)) * 22, headTilt: 7 * Math.sin(t * 3.6 + ph), legs: "wide",
});
const walkPose = (m: Move): Partial<Pose> => ({ legs: m.moving ? "walk" : "stand", walk: m.phase * Math.PI * 2, bob: m.moving ? -Math.abs(Math.sin(m.phase * Math.PI * 2)) * 10 : 0 });
const runPose = (m: Move): Partial<Pose> => ({ legs: "run", walk: m.phase * Math.PI * 2, lean: 10, armL: { a: 40 + 40 * Math.sin(m.phase * 6.28), e: 80 }, armR: { a: 40 - 40 * Math.sin(m.phase * 6.28), e: 80 }, bob: -Math.abs(Math.sin(m.phase * 6.28)) * 25 });
const lipAt = (t: number, k = 9) => clamp01(0.5 + 0.5 * Math.sin(t * k) * Math.sin(t * k * 0.37 + 1.3)) * 0.9;

/** everyone and everything that moves in shot `id` at time t */
export const stage = (id: number, t: number): Stage => {
  const out: Stage = { people: [], bubbles: [], puffs: [], flashes: [], rain: -1 };
  const P = (d: Omit<Dir, "y"> & { y?: number }) => out.people.push({ y: 0, ...d } as Dir);
  const bl = (i: number) => blinkAt(t, i);

  // ---- 1: the hook on the touchline ----
  if (id === 1) {
    const dodge = t < T_DODGE ? 0 : t < T_WHIZ + 0.25 ? smooth((t - T_DODGE) / 0.12) : 1 - smooth((t - T_WHIZ - 0.25) / 0.35);
    let look = KAISER, lookId = "k";
    if (t > 3.3 && t < 4.55) { const i = Math.floor((t - 3.3) * 6) % CLUB_SHIRTS.length; look = { ...KAISER, shirt: CLUB_SHIRTS[i], shorts: i % 2 ? "#1d1f24" : WHITE }; lookId = "kj" + i; }
    const ex: Expr = t < T_WHIZ + 0.3 ? "shock" : t < 1.6 ? "nervous" : t < 3.3 ? "grin" : t < 4.6 ? "laugh" : "smug";
    P({ id: "kaiser", look, lookId, res: 1.7, x: KS[0], z: KS[1], pose: { expr: ex, blink: t < 1.6 ? 0 : bl(1), lean: -24 * dodge, headTilt: -16 * dodge, look: t < 1.2 ? [-0.8, 0] : [0, 0],
      armL: dodge > 0.3 ? { a: 70, e: 60 } : IDLE, armR: dodge > 0.3 ? { a: 120, e: 90 } : t > 4.6 ? { a: 95, e: 120 } : IDLE, mouth: t > 3.3 && t < 4.6 ? 1 : 0 } });
    [...MATES_B, KB].forEach(([x, z], i) => P({ id: "mate" + i, look: MATES[i % 5], lookId: "m" + i, res: 0.9, x, z, pose: { seated: true, expr: t < 0.7 ? "shock" : t < 1.6 ? "shock" : i % 2 ? "laugh" : "grin", blink: bl(20 + i), ...SIT_ARMS, look: [0.6, -0.2] } }));
    P({ id: "coach", look: COACH_L, lookId: "co", res: 0.9, x: COACH[0] - 1.6, z: COACH[1] + 0.6, pose: { expr: "stern", blink: bl(2), armL: { a: 30, e: 120 }, armR: { a: 30, e: 120 } } });
    // camera flashes popping in the stands as the ball flies in
    for (let i = 0; i < 18; i++) {
      const t0 = 0.05 + hh(i, 41) * 2.2;
      if (t < t0 || t >= t0 + 5 / FPS) continue;
      const r = 1 + Math.floor(hh(i, 42) * 14);
      out.flashes.push({ x: -10 + hh(i, 43) * 22, y: rowY(r) + 1.1, z: rowZ(r) + 0.3, u: (t - t0) / (5 / FPS) });
    }
    out.hookBall = ballHook(t);
  }
  // ---- 2: the nightclub ----
  if (id === 2) {
    P({ id: "kaiser", look: KAISER_PARTY, lookId: "kp", res: 1.7, x: K_C[0], z: K_C[1], pose: { expr: t < 8.3 ? "grin" : "laugh", blink: bl(1), ...dance(t, 0), mouth: t > 8.3 ? 1 : 0 } });
    STARS_C.forEach(([x, z], i) => {
      const hug = i === 0 && t > 11.0;
      const pose: PoseW = hug
        ? { expr: "laugh", blink: 0, armL: { world: [K_C[0] + 0.15, 1.55, K_C[1]], bend: -1 }, armR: { a: 150, e: 20 }, headTilt: -8, bob: -Math.abs(Math.sin(t * 7)) * 12, legs: "stand" }
        : { expr: i === 1 ? "laugh" : "grin", blink: bl(10 + i), ...dance(t, 1.3 + i * 2.1) };
      P({ id: "star" + i, look: STARS[i], lookId: "s" + i, res: 1.1, x, z, pose });
    });
    const D: [number, number][] = [[-2.3, 201.6], [2.3, 201.7], [3.4, 201.2], [-3.3, 202.6], [1.4, 202.9], [-1.4, 203.1], [2.9, 203.4], [-2.8, 199.6]];
    D.forEach(([x, z], i) => P({ id: "dancer" + i, look: DANCERS[i], lookId: "d" + i, res: 0.7, x: CL[0] + x, z, pose: { expr: (["laugh", "grin", "cheer", "content"] as const)[i % 4], blink: bl(50 + i), ...dance(t, i * 1.9) } }));
    P({ id: "dj", look: { ...DANCERS[5], shades: true, hair: { col: "#1d1f24", style: "cap", cap: "#1d1f24" } }, lookId: "dj", res: 0.7, x: CL[0], z: CL[2] + 3.85, pose: { expr: "smug", armL: { a: 60, e: 70 }, armR: { a: 150 + 20 * Math.sin(t * 7), e: 10 }, bob: -Math.abs(Math.sin(t * 7.2)) * 15 } });
  }
  // ---- 3: the president's office ----
  if (id === 3) {
    // the stamp: lifted, slammed onto the contract at T_STAMP, lifted again
    const sk = t < T_STAMP - 0.35 ? 0 : t < T_STAMP ? smooth((t - (T_STAMP - 0.35)) / 0.35) : t < T_STAMP + 0.35 ? 1 : 1 - smooth((t - T_STAMP - 0.35) / 0.3);
    const lift = t < T_STAMP - 0.35 ? 0.0 : 1 - sk;
    const stamp: V3 = [CONTRACT[0] + 0.05, DESK_Y + 0.15 + (t < T_STAMP - 0.35 ? 0.1 : 0.45 * lift), CONTRACT[2] + 0.02];
    out.stamp = stamp;
    P({ id: "star0", look: STARS[0], lookId: "s0", res: 1.2, x: OF_ST[0], z: OF_ST[1], pose: { expr: t < 13.3 ? "grin" : "laugh", blink: bl(10), armL: { a: 92, e: 4 + 8 * Math.sin(t * 6) }, armR: IDLE, headTilt: 4 * Math.sin(t * 5), mouth: t < 13.3 ? lipAt(t) : 0 } });
    P({ id: "pres", look: PRES_L, lookId: "pr", res: 1.3, x: PRES[0], z: PRES[1], pose: { expr: t < 13.2 ? "stern" : t < T_STAMP ? "grin" : "laugh", blink: bl(3), armL: IDLE, armR: { world: [stamp[0], stamp[1] + 0.05, stamp[2]], bend: 1 } } });
    const has = t >= T_CONTRACT;
    P({ id: "kaiser", look: KAISER_PARTY, lookId: "kp", res: 1.6, x: OF_K[0], z: OF_K[1], pose: { expr: !has ? (t < T_STAMP ? "grin" : "shock") : "laugh", blink: bl(1), mouth: has ? 1 : 0,
      armL: has ? { a: 150, e: 30 } : IDLE, armR: has ? { a: 140, e: -20 } : IDLE, bob: has ? -Math.abs(Math.sin(t * 8)) * 14 : 0 },
      hold: has ? { L: { kind: "contract", toward: 0.08 } } : undefined });
  }
  // ---- 4: the bench, the coach, the hamstring ----
  if (id === 4) {
    if (t < T_STANDUP) {
      const nervous = t > 18.9;
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.7, x: KB[0], z: KB[1], pose: { seated: true, expr: nervous ? "nervous" : "content", blink: nervous ? bl(1) : 0, headTilt: nervous ? 0 : 8,
        armL: nervous ? SIT_ARMS.armL : { hand: [210, 190], bend: 1, front: false }, armR: nervous ? SIT_ARMS.armR : { hand: [390, 190], bend: -1, front: false }, look: nervous ? [-0.8, 0] : [0, 0] } });
    } else if (t < T_FALL) {
      const ham = t > T_HAM - LEAD;
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.7, x: KUP[0], z: KUP[1], pose: { expr: ham ? "pained" : "nervous", blink: 0, legs: ham ? "ham" : "stand", lean: ham ? 10 : 0, headTilt: ham ? -8 : 0,
        armR: ham ? { hand: [395, 760], bend: -1 } : IDLE, armL: ham ? { a: 70, e: 40 } : IDLE, mouth: ham ? 0.6 : 0 } });
    } else {
      const u = smooth((t - T_FALL) / 0.2);
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.7, x: KUP[0] - 0.2 * u, y: 0.24 * u, z: KUP[1], roll: 1.5 * u, ground: 0, pose: { expr: "pained", blink: 0, armR: { hand: [395, 760], bend: -1 }, armL: { a: 120, e: 30 }, legs: "ham", mouth: 0.4 + 0.3 * Math.sin(t * 8) } });
    }
    const waving = t > 18.85 && t < 20.3;
    P({ id: "coach", look: COACH_L, lookId: "co", res: 1.2, x: COACH[0], z: COACH[1], pose: { expr: t > T_FALL + 0.1 ? "shock" : waving ? "shout" : "stern", blink: bl(2), mouth: waving ? lipAt(t, 14) : 0,
      armL: waving ? { a: 120 + 35 * Math.sin(t * 13), e: 20 } : { a: 30, e: 120 }, armR: waving ? { a: 70, e: 0 } : { a: 30, e: 120 } } });
    MATES_B.forEach(([x, z], i) => P({ id: "mate" + i, look: MATES[i], lookId: "m" + i, res: 0.9, x, z, pose: { seated: true, expr: t > T_FALL + 0.1 ? (i % 2 ? "shock" : "nervous") : "bored", blink: bl(20 + i), ...SIT_ARMS } }));
    const r = touchRun(t);
    if (r.moving) { P({ id: "away", look: AWAY, lookId: "aw", res: 0.9, x: r.x, z: r.z, pose: { expr: "stern", ...runPose(r) } }); out.runBall = [r.x + 0.75, 0.11, r.z - 0.1]; }
  }
  // ---- 5: the locker room, the toy phone ----
  if (id === 5) {
    const on = t > T_PHONE - 0.2;
    P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.8, x: K_LS[0], z: K_LS[1], pose: { expr: !on ? "smug" : Math.sin(t * 9) > -0.2 ? "shout" : "laugh", blink: on ? 0 : bl(1), mouth: on ? lipAt(t, 11) : 0,
      armL: on ? { hand: [175, 225], bend: 1 } : IDLE, armR: on ? { a: 60 + 30 * Math.sin(t * 4), e: 70 } : IDLE, headTilt: on ? 5 * Math.sin(t * 4) - 6 : 0, turn: on ? -0.3 : 0 },
      hold: on ? { L: { kind: "phone", rot: -0.35, toward: 0.06 } } : undefined });
    MATES_L.forEach(([x, z], i) => P({ id: "mate" + (i + 1), look: MATES[i + 1], lookId: "m" + (i + 1), res: 1.0, x, z,
      pose: { seated: true, expr: t < 24.2 ? "bored" : t < 26.8 ? "shock" : "cheer", blink: t > 24.2 && t < 26.8 ? 0 : bl(21 + i), ...SIT_ARMS, look: [i ? 0.8 : -0.8, 0] } }));
    const BUB: [number, number][] = [[0.62, 2.45], [-0.6, 2.72], [0.3, 3.05]];
    BUB.forEach(([dx, y], i) => {
      const t0 = T_OFFERS[0] + i * 0.62;
      if (t < t0 || t > T_OFFERS[1] + 0.9) return;
      const k = Math.min(1, smooth((t - t0) / 0.16) * 1.08) * (1 + 0.04 * Math.sin(t * 9 + i));
      out.bubbles.push({ kind: "offer", i, k, x: K_LS[0] + dx, y, z: K_LS[1] - 0.3 - i * 0.02, w: 0.72, h: 0.64 });
    });
  }
  // ---- 6: the stadium: fans, the owner, the fence, the fight, the red card ----
  if (id === 6) {
    if (t < 30.45) {
      const m = walkLine(KPAY[0], KPAY[1], KPAY[0] + 3.4, KPAY[1] - 0.6, 29.25, 30.3, t);
      const paying = t < 29.25;
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.6, x: m.x, z: m.z, pose: { expr: "grin", blink: bl(1), ...walkPose(m),
        armL: paying ? { world: [KPAY[0] - 0.25, 1.35 + 0.05 * Math.sin(t * 5), 7.15] } : IDLE, armR: paying ? { a: 40, e: 60 } : IDLE },
        hold: paying ? { L: { kind: "cash", toward: 0.04 } } : undefined });
    } else if (t < 36.3) {
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.7, x: KB[0], z: KB[1], pose: { seated: true, expr: t < T_WARM - LEAD ? (t < 33.4 ? "content" : "smug") : "shock", blink: t > T_WARM ? 0 : bl(1), headTilt: t < 33.4 ? 8 : 0,
        armL: t < 33.4 ? { hand: [210, 190], bend: 1, front: false } : SIT_ARMS.armL, armR: t < 33.4 ? { hand: [390, 190], bend: -1, front: false } : SIT_ARMS.armR, mouth: t > T_WARM ? 1 : 0 } });
    } else if (t < RUN0) {
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.7, x: KUP[0], z: KUP[1], pose: { expr: "nervous", blink: bl(1), look: [Math.sin(t * 5) > 0 ? 1 : -1, 0], armL: IDLE, armR: IDLE } });
    } else if (t < RUN1) {
      const m = kaiserRun(t);
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.6, x: m.x, z: m.z, pose: { expr: "angry", blink: 0, ...runPose(m) } });
    } else if (t < JUMP1) {
      const [x, y, z] = kaiserJump(t);
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.6, x, y, z, ground: null, pose: { expr: "shout", blink: 0, legs: "tuck", armL: { a: 150, e: 20 }, armR: { a: 160, e: -10 }, mouth: 1, lean: 8 } });
    } else if (t < 41.75) {
      const fight = t < FIGHT[1];
      const jx = fight ? 0.06 * Math.sin(t * 31) : 0, ph = t * 13;
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.6, x: 6.9 + jx, y: rowY(0), z: ROW0_Z + 0.35, pose: fight
        ? { expr: "shout", blink: 0, legs: "wide", lean: 10 * Math.sin(ph), armL: { a: 90 + 50 * Math.sin(ph), e: 60 + 50 * Math.sin(ph * 1.3) }, armR: { a: 90 + 50 * Math.cos(ph), e: 40 }, mouth: 1 }
        : { expr: t < T_RED - LEAD ? "nervous" : "smug", blink: bl(1), armL: IDLE, armR: IDLE } });
    } else {
      const m = kaiserOut(t), s = kaiserOut(t + 0.55);
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.6, x: m.x, y: rowY(0), z: m.z, pose: { expr: "content", blink: bl(1), ...walkPose(m), armL: IDLE, armR: { a: 40, e: 0 } } });
      P({ id: "steward", look: STEW_L, lookId: "st", res: 1.2, x: s.x, y: rowY(0), z: s.z + 0.05, pose: { expr: "stern", blink: bl(6), ...walkPose(s), armL: { world: [m.x + 0.15, rowY(0) + 1.0, m.z], bend: 1 }, armR: IDLE } });
    }
    // the paid fans (one has the cash) cheering by the KAISER banner, then gloom
    FANS.forEach(([x, r, z], i) => {
      const paid = t < 30.6, up = paid && t > 28.9;
      P({ id: "fan" + i, look: FAN[i], lookId: "f" + i, res: 1.0, x, y: rowY(r), z, pose: { expr: paid ? (i % 2 ? "cheer" : "laugh") : t > 32.5 ? "pained" : "bored", blink: bl(40 + i),
        armL: up ? { a: 150 + 15 * Math.sin(t * 9 + i), e: 10 } : i === 1 && t < 29.25 ? { world: [KPAY[0] - 0.25, 1.4, 7.25] } : IDLE, armR: up ? { a: 150 + 15 * Math.cos(t * 9 + i), e: -10 } : IDLE,
        bob: up ? -Math.abs(Math.sin(t * 9 + i)) * 20 : 0, mouth: up ? 1 : 0 }, hold: i === 1 && t > 29.25 && t < 30.6 ? { R: { kind: "cash" } } : undefined });
    });
    // the fan he fights, and the people round them
    const brawl = t > JUMP1 + 0.25 && t < FIGHT[1];
    P({ id: "fan4", look: FAN[4], lookId: "f4", res: 1.1, x: FAN_X + (brawl ? 0.05 * Math.sin(t * 27) : 0), y: rowY(1), z: rowZ(1) + 0.35, pose: brawl
      ? { expr: "angry", blink: 0, legs: "wide", lean: -10 * Math.sin(t * 11), armL: { a: 90 + 50 * Math.cos(t * 12), e: 60 }, armR: { a: 90 + 45 * Math.sin(t * 12), e: 70 } }
      : { expr: t < RUN1 ? "stern" : t < JUMP1 ? "shock" : "angry", blink: bl(44), armL: { a: 30, e: 110 }, armR: { a: 30, e: 110 } } });
    ([[5.3, 2], [9.6, 2], [10.0, 1], [4.8, 1]] as const).forEach(([x, r], i) => P({ id: "nb" + i, look: FAN[(i + 5) % 7], lookId: "n" + i, res: 0.8, x, y: rowY(r), z: rowZ(r) + 0.35,
      pose: { expr: t > RUN1 && t < 42.5 ? (i % 2 ? "shock" : "laugh") : "bored", blink: bl(45 + i), armL: t > JUMP1 && t < 41 ? { a: 140, e: 20 } : IDLE, armR: IDLE } }));
    if (brawl) for (let i = 0; i < 4; i++) { const u = ((t - JUMP1) * 1.6 + i / 4) % 1; out.puffs.push({ x: 7.15 + Math.cos(i * 2.1 + t) * 0.5, y: rowY(0) + 0.5 + u * 1.2, z: ROW0_Z + 0.1, u, s: 0.9 + i * 0.15 }); }
    if (t > FIGHT[1] && t < FIGHT[1] + 0.6) out.puffs.push({ x: 7.2, y: rowY(0) + 1.0, z: ROW0_Z, u: (t - FIGHT[1]) / 0.6, s: 2.0 });
    // the owner up in his box
    const pointing = t > T_POINT - LEAD && t < 37;
    P({ id: "owner", look: OWNER_L, lookId: "ow", res: 1.2, x: OWNER_B[0], y: BOX[1], z: OWNER_B[1], pose: { expr: t < T_FURIOUS - LEAD ? "stern" : "shout", blink: bl(4), mouth: t > T_FURIOUS ? lipAt(t, 12) : 0,
      armR: pointing ? { a: 60, e: -10 } : { a: 30, e: 110 }, armL: { a: 30, e: 110 }, lean: pointing ? 8 : 0 } });
    // the bench and the coach
    MATES_B.forEach(([x, z], i) => P({ id: "mate" + i, look: MATES[i], lookId: "m" + i, res: 0.9, x, z, pose: { seated: true, expr: t > 32.4 ? (i % 2 ? "pained" : "nervous") : "bored", blink: bl(20 + i), ...SIT_ARMS } }));
    const cp = t > 36.0 && t < 37.2;
    P({ id: "coach", look: COACH_L, lookId: "co", res: 1.1, x: COACH[0], z: COACH[1], pose: { expr: t > 37.2 ? "shock" : cp ? "shout" : "stern", blink: bl(2), mouth: cp ? lipAt(t, 14) : 0, armL: cp ? { a: 95, e: 0 } : { a: 30, e: 120 }, armR: { a: 30, e: 120 } } });
    // the referee runs over and shows the red card
    if (t > 39.5) {
      const m = refWalk(t), card = t > T_RED - LEAD;
      P({ id: "ref", look: REF_L, lookId: "rf", res: 1.2, x: m.x, z: m.z, pose: { expr: card ? "angry" : "stern", blink: bl(5), ...(m.moving ? runPose(m) : {}), armR: card ? { a: 138, e: -15 } : m.moving ? runPose(m).armR : IDLE },
        hold: card ? { R: { kind: "card" } } : undefined });
    }
  }
  // ---- 7: back in the locker room: the owner, the lie, the new contract ----
  if (id === 7) {
    if (t < T_KSTAND) P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.8, x: K_L[0], z: K_L[1], pose: { seated: true, expr: t < T_DOOR - LEAD ? "content" : t < 46.9 ? "shock" : "nervous", blink: t > T_DOOR && t < 46.9 ? 0 : bl(1), ...SIT_ARMS, look: t > T_DOOR ? [1, 0] : [0, 0] } });
    else {
      const ex: Expr = t < T_LIE ? "stern" : t < T_THIEF + 0.4 ? "angry" : t < T_MOVED ? "stern" : t < T_DOUBLE - LEAD ? "grin" : "laugh";
      const lying = t > T_LIE && t < T_THIEF + 0.3, cash = t > T_DOUBLE;
      P({ id: "kaiser", look: KAISER, lookId: "k", res: 1.8, x: K_LS[0], z: K_LS[1], pose: { expr: ex, blink: t < T_LIE ? 0 : bl(1), look: t < T_MOVED ? [1, 0] : [0, 0], mouth: lying ? lipAt(t, 10) : cash ? 1 : 0,
        armL: lying ? { a: 70 + 20 * Math.sin(t * 5), e: 60 } : cash ? { a: 150, e: 20 } : IDLE, armR: cash ? { a: 150, e: -20 } : lying ? { a: 30, e: 80 } : IDLE, headTilt: lying ? 4 * Math.sin(t * 6) : 0,
        bob: cash ? -Math.abs(Math.sin(t * 8)) * 14 : 0 }, hold: cash ? { L: { kind: "cash" }, R: { kind: "cash" } } : undefined });
    }
    MATES_L.forEach(([x, z], i) => P({ id: "mate" + (i + 1), look: MATES[i + 1], lookId: "m" + (i + 1), res: 1.0, x, z,
      pose: { seated: true, expr: t < T_DOOR ? "pained" : t < T_MOVED ? "shock" : t < T_DOUBLE ? "grin" : "laugh", blink: bl(21 + i), ...SIT_ARMS, look: t > T_DOOR ? [-1, 0] : [0, 0] } }));
    if (t > OWNER_IN) {
      const m = ownerWalk(t);
      if (m.moving) P({ id: "owner", look: OWNER_L, lookId: "ow", res: 1.6, x: m.x, z: m.z, pose: { expr: "angry", blink: 0, ...walkPose(m), armL: { a: 30 + 25 * Math.sin(m.phase * 6.28), e: 40 }, armR: { a: 30 - 25 * Math.sin(m.phase * 6.28), e: 40 } } });
      else {
        const ex: Expr = t < T_THIEF - LEAD ? "shout" : t < T_MOVED - 0.3 ? "shock" : t < T_EXTEND ? "moved" : "laugh";
        const scroll = t > T_EXTEND - 0.1, point = t > 47.1 && t < 49.3;
        const amt = scroll ? smooth((t - T_EXTEND) / 0.95) : 0;
        P({ id: "owner", look: OWNER_L, lookId: "ow", res: 1.6, x: OWN_L[0], z: OWN_L[1], pose: { expr: ex, blink: t > T_THIEF - LEAD && t < T_MOVED ? 0 : bl(4), mouth: point || (t > 47 && t < T_KSTAND + 1) ? lipAt(t, 12) : 0,
          armL: point ? { a: 92, e: 0 } : scroll ? { a: 120, e: 10 } : { a: 30, e: 110 }, armR: scroll ? { a: 60, e: 70 } : { a: 30, e: 110 }, lean: point ? -6 : 0 },
          hold: scroll ? { L: { kind: "scroll", amount: amt } } : undefined });
      }
    }
    if (t > T_LIE + 0.25 && t < T_THIEF + 0.7) {
      const k = Math.min(1, smooth((t - T_LIE - 0.25) / 0.18) * 1.06);
      out.bubbles.push({ kind: "thief", i: 0, k, x: K_LS[0] - 0.75, y: 2.55, z: K_LS[1] - 0.25, w: 1.06, h: 0.92 });
    }
    if (t > T_DOUBLE - 0.05) out.rain = t - T_DOUBLE;
  }
  void OWNER_IN; void T_STAMP;
  return out;
};
