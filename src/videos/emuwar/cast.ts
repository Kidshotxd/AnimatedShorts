// The Emu War cast as lit flat sprites in the 3D world (machinery from the bridge template: canvas pool, lit
// billboards, unlit effect cards, contact blobs, blinks). Who stands where in each shot is decided in stage().
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxBurst, fxPuff, fxStars, fxShadow, fxContact, Outfit, Expr, FrontOpts, SideOpts, SKINS, INK } from "./toon";
import { emuSide, emuFront, EmuMode, EmuExpr } from "./emu";
import {
  FPS, SHOTS, V3, smooth, clamp01, LINE_Z, GUN, FLOCK6, SCATTER, TRUCK0, CHASE_Z, CHASE_T0, truckX, truckBump, BOARD, MAJOR_EMU,
  ROAD_X, TABLE, HERO_EMU, FIRE_T, HAMMER_T, LINEUP, GUNNER, LOADER, scatterEmu, SCATTER_N, MAJOR8, TRUCK_GUN, chaseEmu, CHASE_EMUS, gunnerAt,
  Move, marchIn, gunWalk, majorWalk, roadTruckZ,
} from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(BODY, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = { key: string; draw: (p: Pen) => void; x: number; y: number; z: number; scale?: number; mirror?: boolean; yaw?: number; roll?: number; size?: [number, number, number] };
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];
const tmp = new THREE.Vector3();
let SUN = new THREE.Vector3(0.5, 0.75, -0.4);
let LNAME: "day" | "golden" = "day";
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};
/** side or front view and mirroring for something at (x, z) heading along (dx, dz) */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- blinks ----------------
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number) => {
  const f = Math.round(t * FPS);
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

// ---------------- the people ----------------
const KHAKI = "#8d7c4f", KHAKI_D = "#6e6142";
const SOLDIER_A: Outfit = { jacket: KHAKI, pants: KHAKI_D, boots: "#3b2b1e", hat: "slouch", cap: "#7f6a43", belt: "#5a4a30", buttons: "#c9a85a", skin: SKINS[1] };
const SOLDIER_B: Outfit = { ...SOLDIER_A, skin: SKINS[2], moustache: "#3a2a1e" };
const MAJOR: Outfit = { jacket: "#7a6b45", pants: "#5f553a", boots: "#2e2219", hat: "slouch", cap: "#6c5a38", belt: "#4a3a26", buttons: "#e8c45a", sash: "#b8433a",
  moustache: "#5a3a22", build: "stout", skin: SKINS[0] };
const FARMER: Outfit = { jacket: "#a8553b", pants: "#46536d", boots: "#4a3426", hat: "slouch", cap: "#c9a669", skin: SKINS[3], moustache: "#6a5a4a" };

type Who = { i: number; o: Outfit; okey: string };
const WHO = {
  major: { i: 1, o: MAJOR, okey: "maj" }, solA: { i: 2, o: SOLDIER_A, okey: "sa" }, solB: { i: 3, o: SOLDIER_B, okey: "sb" }, farmer: { i: 4, o: FARMER, okey: "fa" },
} satisfies Record<string, Who>;

const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts = {}, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = (who.i * 5 + 3) % 7 + 1;
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return { key, x, y, z, scale, mirror, draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)), size: [w, h, k] };
};
const FRONT = { side: false, mirror: false };
/** walking is always drawn in profile (a front view with swinging legs while moving sideways reads as sliding);
 *  the step length follows the foreshortening so the feet keep pace with the ground */
const walking = (cam: CamInfo, who: Who, m: Move, fo: FrontOpts, y: number): Place => {
  const v = viewOf(cam, m.x, m.z, m.dx, m.dz);
  return person(cam, who, m.x, y, m.z, { side: true, mirror: v.mirror }, { ...fo, mode: "march", phase: m.phase },
    { mode: "march", phase: m.phase, expr: fo.expr, blink: fo.blink, stride: Math.max(0.35, v.fs) });
};
/** someone on a Move path: walking (side/3-4 view picked from the heading) or standing on the mark */
const walker = (cam: CamInfo, who: Who, m: Move, fo: FrontOpts, y = 0, standView = FRONT): Place =>
  m.moving
    ? walking(cam, who, m, fo, y)
    : person(cam, who, m.x, y, m.z, standView, fo, { mode: "stand", expr: fo.expr, blink: fo.blink });

// ---------------- the emus ----------------
const emu = (cam: CamInfo, i: number, x: number, y: number, z: number, dx: number, dz: number,
  o: { mode: EmuMode; phase?: number; expr?: EmuExpr; front?: boolean; scale?: number; t: number }): Place => {
  const sc = o.scale ?? 1;
  const v = o.front ? { side: false, mirror: false } : viewOf(cam, x, z, dx, dz);
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / sc;
  const [w, h, k] = tier(d);
  const mirror = v.side && v.mirror, light = light2D(cam, mirror), seed = (i % 5) + 1;
  const lid = o.mode === "run" ? 0 : lidAt(o.t, i + 500);
  const opts = { mode: o.mode, phase: q(o.phase ?? 0, 12), expr: o.expr ?? "neutral", lid, light, seed };
  const key = `E|${v.side ? "s" : "f"}|${fkey(opts)}`;
  return { key, x, y, z, scale: sc, mirror, draw: (p) => (v.side ? emuSide(p, opts) : emuFront(p, opts)), size: [w, h, k] };
};

// ---------------- ground shadows ----------------
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x, y: y + 0.022, z, w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
const puff = (out: Stage, x: number, z: number, u: number, s = 1) => {
  if (u < 0 || u >= 1) return;
  out.fx.push({ key: `puff${q(u, 20)}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, q(u, 20)), x, y: 0.35 * s, z, w: 1.3 * s, h: 1.3 * s, soft: true });
};

// ---------------- emu flocks ----------------
/** a grazing flock scattered over a patch of wheat: peck / stand / walk, random headings */
const flock = (cam: CamInfo, t: number, out: Stage, n: number, cx: number, cz: number, rx: number, rz: number, seed: number, scared = false) => {
  for (let i = 0; i < n; i++) {
    const a = hh(i, seed) * Math.PI * 2, x = cx + (hh(i, seed + 1) - 0.5) * 2 * rx, z = cz + (hh(i, seed + 2) - 0.5) * 2 * rz;
    const kind = hh(i, seed + 3), mode: EmuMode = scared ? "stand" : kind < 0.55 ? "peck" : kind < 0.8 ? "stand" : "walk";
    const sp = mode === "walk" ? 0.5 : 0;
    const px = x + Math.cos(a) * sp * t * 0.2, pz = z + Math.sin(a) * sp * t * 0.2;
    const phase = mode === "peck" ? (t * 0.9 + hh(i, 7)) % 1 : mode === "walk" ? (t * 1.4 + hh(i, 8)) % 1 : 0;
    out.places.push(emu(cam, i + seed * 100, px, 0, pz, Math.cos(a), Math.sin(a), { mode, phase, expr: scared ? "alarm" : "neutral", t }));
    if (cam.pos.distanceTo(tmp.set(px, 0, pz)) < 40) blob(out, px, 0, pz, 1.1);
  }
};

// ---------------- props held / drawn ----------------
/** 0 = hammer up, 1 = struck: 4 f wind-up, held up ~7 f, strike on the word */
const hammerK = (t: number) => {
  let k = 1;
  for (const th of HAMMER_T) {
    const n = (t - th) * FPS;
    if (n >= -11 && n < -7) k = Math.min(k, 1 - smooth((n + 11) / 4));
    else if (n >= -7 && n < 0) k = 0;
  }
  return k;
};
const flashAt = (t: number) => FIRE_T.some((t0) => t >= t0 && t < t0 + 2.5 / FPS) || (t > 22.0 && t < 23.2 && Math.round(t * FPS) % 4 === 0);

/** everything with a face in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo, light: "day" | "golden"): Stage => {
  const out: Stage = { places: [], fx: [] };
  LNAME = light; SUN = cam.sun.clone().normalize();
  const f = Math.round(t * FPS);
  const bl = (i: number) => lidAt(t, i);
  // ---- the line-up (shots 1, 5) ----
  if (id === 1 || id === 5) {
    const proud: Expr = id === 1 ? "smile" : "stern";
    // shot 1: they march in and halt on their marks (shot 5: already standing there)
    const at = (w: "major" | "solA" | "solB"): Move => (id === 1 ? marchIn(w, t) : { x: LINEUP[w][0], z: LINEUP[w][1], dx: 1, dz: 0, phase: 0, moving: false });
    const mj = at("major"), sa = at("solA"), sb = at("solB");
    out.places.push(walker(cam, WHO.major, mj, { mode: "stand", expr: id === 5 && f >= 432 ? "smile" : proud, blink: bl(1), facing: 1 }));
    out.places.push(walker(cam, WHO.solA, sa, { mode: "stand", expr: id === 5 && f >= 465 ? "grin" : "neutral", blink: bl(2) }));
    out.places.push(walker(cam, WHO.solB, sb, { mode: "stand", expr: id === 5 && f >= 465 ? "smile_closed" : "stern", blink: bl(3), facing: -1 }));
    for (const m of [mj, sa, sb]) blob(out, m.x, 0, m.z);
  }
  // ---- emu close-ups (2, 15) ----
  if (id === 2) out.places.push(emu(cam, 1, HERO_EMU[0], 0, HERO_EMU[2], 0, -1, { mode: "stand", expr: t < 4.12 - LEAD ? "neutral" : "smug", front: true, t }));
  if (id === 15) out.places.push(emu(cam, 1, HERO_EMU[0], 0, HERO_EMU[2], 0, -1, { mode: "chew", phase: (t * 0.9) % 1, expr: "smug", front: true, t }));
  if (id === 2 || id === 15) { blob(out, HERO_EMU[0], 0, HERO_EMU[2], 1.3); flock(cam, t, out, 14, HERO_EMU[0], HERO_EMU[2] + 14, 12, 8, 31); }
  // ---- the flock in the wheat (3) ----
  if (id === 3) { flock(cam, t, out, 70, 0, 62, 34, 30, 3); flock(cam, t, out, 12, 1, 36, 5, 3, 13); }
  // ---- telegram: the farmer behind the table (4) ----
  // (4) the telegram alone: a farmer standing behind the table only showed as a headless torso in the top-down framing
  // ---- day one (6): two soldiers at the gun, fifty emus far off ----
  if (id === 6) {
    const firing = t >= 22.0 - LEAD;
    const close = f >= 655;
    // gunner behind the gun, loader beside it
    // they walk up to the gun (tracked by the camera), then stand at it facing the flock
    const gw = gunWalk("gunner", t), lw = gunWalk("loader", t);
    out.places.push(walker(cam, WHO.solA, gw, { mode: "stand", expr: firing ? "grin" : "stern", blink: firing ? 0 : bl(2) }, 0, close ? FRONT : viewOf(cam, gw.x, gw.z, 0, 1)));
    out.places.push(walker(cam, WHO.solB, lw, { mode: "stand", expr: firing ? "laugh" : "neutral", blink: bl(3) }, 0, close ? FRONT : viewOf(cam, lw.x, lw.z, 0, 1)));
    blob(out, gw.x, 0, gw.z); blob(out, lw.x, 0, lw.z);
    flock(cam, t, out, 50, FLOCK6[0], FLOCK6[2], 9, 5, 61, false);
    if (firing && flashAt(t)) {
      const u = q(((t - 22.0) * FPS) % 3 / 3, 6);
      out.fx.push({ key: `flash${u}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#ffe27a", 9, 30, 200), x: GUN[0], y: 0.86, z: GUN[2] + 0.95, w: 0.75, h: 0.75 });
    }
  }
  // ---- the scatter (7): fifty emus burst outward on "split" ----
  if (id === 7) {
    for (let i = 0; i < SCATTER_N; i++) {
      const { x, z, a, u } = scatterEmu(i, t);
      const running = u > 0;
      out.places.push(emu(cam, i + 700, x, 0, z, Math.cos(a), Math.sin(a),
        { mode: running ? "run" : "stand", phase: running ? (u * 2.8 + hh(i, 75)) % 1 : 0, expr: running ? "alarm" : "neutral", t }));
      if (running) puff(out, x - Math.cos(a) * 0.8, z - Math.sin(a) * 0.8, ((u * 2.8 + hh(i, 75)) % 1), 1);
      else blob(out, x, 0, z, 1.1);
    }
  }
  // ---- bolting the gun on (8) ----
  if (id === 8) {
    out.places.push(person(cam, WHO.major, MAJOR8[0], 0, MAJOR8[1], FRONT, { mode: "stand", expr: "stern", prop: ["hammer", q(hammerK(t), 30)], blink: bl(1), facing: -1 }));
    blob(out, MAJOR8[0], 0, MAJOR8[1], 1.1);
    out.places.push(person(cam, WHO.solA, TRUCK0[0] + 2.2, 0, TRUCK0[2] + 1.6, FRONT, { mode: "stand", expr: f > 870 ? "nervous" : "neutral", blink: bl(2) }));
    blob(out, TRUCK0[0] + 2.2, 0, TRUCK0[2] + 1.6);
    for (const th of HAMMER_T) if (t >= th && t < th + 5 / FPS) {
      const u = q((t - th) / (5 / FPS), 30);
      out.fx.push({ key: `burst${u}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u), x: TRUCK_GUN[0], y: 1.55, z: TRUCK_GUN[2] + 0.55, w: 0.8, h: 0.8 });
    }
  }
  // ---- the chase (9): emus pull away from the bouncing truck ----
  if (id === 9) {
    const tx = truckX(t), b = truckBump(t);
    for (let i = 0; i < CHASE_EMUS; i++) {
      const [x, z] = chaseEmu(i, t);
      const ph = (t * 2.8 + hh(i, 93)) % 1;
      out.places.push(emu(cam, i + 900, x, 0, z, 1, 0, { mode: "run", phase: ph, expr: i % 3 === 0 ? "smug" : "neutral", t }));
      puff(out, x - 0.9, z, ph, 0.9);
    }
    // gunner standing on the bed, bouncing with it; tracers miss high
    const [gx, gy] = gunnerAt(t);
    const shaken = f >= 939;
    out.places.push(person(cam, WHO.solB, gx, gy, CHASE_Z - 0.15, FRONT, { mode: "stand", expr: shaken ? (t > 33.4 ? "dazed" : "nervous") : "stern", blink: 0,
      tilt: 8 * Math.sin(t * 9.3), headTilt: 6 * Math.sin(t * 11) }));
    if (t > 32.7 && Math.round(t * FPS) % 3 === 0) {
      const u = q((t * 10) % 1, 6);
      out.fx.push({ key: `flash${u}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, u, "#ffe27a", 9, 30, 200), x: tx - 0.2, y: 2.2 + b.y, z: CHASE_Z + 0.1, w: 0.7, h: 0.7 });
    }
    puff(out, tx - 2.6, CHASE_Z + 0.8, (t * 2.2) % 1, 1.6);
    puff(out, tx + 1.6, CHASE_Z + 0.9, (t * 2.2 + 0.5) % 1, 1.4);
  }
  // ---- five weeks later (10): two dazed soldiers by the empty crates ----
  if (id === 10) {
    out.places.push(person(cam, WHO.solA, BOARD[0] + 1.7, 0, BOARD[2] + 0.9, FRONT, { mode: "sit", expr: "dazed", blink: 0 }));
    out.places.push(person(cam, WHO.solB, BOARD[0] + 3.6, 0, BOARD[2] + 1.1, FRONT, { mode: "sit", expr: "pained", blink: bl(3) }));
    blob(out, BOARD[0] + 1.7, 0, BOARD[2] + 0.9, 1.1); blob(out, BOARD[0] + 3.6, 0, BOARD[2] + 1.1, 1.1);
    const u = (t * 0.9) % 1;
    out.fx.push({ key: `stars${q(u, 30)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, q(u, 30)), x: BOARD[0] + 1.7, y: 1.35, z: BOARD[2] + 0.9, w: 0.75, h: 0.375 });
  }
  // ---- the major's quote (11) ----
  if (id === 11) {
    const ex: Expr = f < 1272 ? "relief" : f < 1360 ? "relief_open" : "grin";
    const mw = majorWalk(t);
    out.places.push(walker(cam, WHO.major, mw, { mode: "stand", expr: ex, blink: bl(1), facing: 1, look: 1 }));
    out.places.push(emu(cam, 2, MAJOR_EMU[0] + 1.25, 0, MAJOR_EMU[2] - 0.2, 0, 1, { mode: "stand", expr: f >= 1272 ? "proud" : "smug", front: true, t }));
    blob(out, mw.x, 0, mw.z, 1.1); blob(out, MAJOR_EMU[0] + 1.25, 0, MAJOR_EMU[2] - 0.2, 1.3);
    flock(cam, t, out, 10, MAJOR_EMU[0] + 4, MAJOR_EMU[2] - 22, 14, 6, 111);
  }
  // ---- the road home (12): emus line the road and watch ----
  if (id === 12) {
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, z = -11 - (i >> 1) * 3.4 - hh(i, 121) * 1.2, x = ROAD_X + side * (3.6 + hh(i, 122) * 1.8);
      out.places.push(emu(cam, i + 1200, x, 0, z, -side, 0, { mode: "stand", expr: i % 3 ? "smug" : "neutral", t }));
      blob(out, x, 0, z, 1.1);
    }
  }
  return out;
};

export const truckPose = (t: number, id: number) => {
  if (id === 9) { const b = truckBump(t); return { x: truckX(t), y: b.y, z: CHASE_Z, yaw: 0, pitch: b.pitch, roll: b.roll }; }
  if (id === 12) return { x: ROAD_X, y: 0.03 * Math.abs(Math.sin(t * 7)), z: roadTruckZ(t), yaw: Math.PI / 2, pitch: 0, roll: 0 };
  return { x: TRUCK0[0], y: 0, z: TRUCK0[2], yaw: 0, pitch: 0, roll: 0 };
};
export { INK };
