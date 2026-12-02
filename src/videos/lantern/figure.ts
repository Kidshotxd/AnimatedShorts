// "Lantern" cast: flat 2D characters for the realistic-world look. Round white heads with a heavy hand-drawn
// outline, small deadpan faces (dash eyes under thick lids, dot nose), bean bodies filled with patterned cloth,
// single-stroke stick limbs with tiny ink hands and feet. Design space 600 x 1000 units, soles at y = FEET.
// drawFigure returns where the hands ended up (design units), so 3D props can be put in them.
import { rng } from "./tex";

export const INK = "#141210";
export const FACE = "#f6f3ec";
export const FEET = 985;
export type P2 = [number, number];

export type Cloth =
  | { kind: "solid"; a: string }
  | { kind: "stripesV" | "stripesH"; a: string; b: string; w: number }
  | { kind: "weave"; a: string; b: string; c: string }
  | { kind: "check"; a: string; b: string; w: number }
  | { kind: "sequin"; a: string; b: string };

export type Look = {
  seed: number;
  shirt: Cloth;
  shorts?: string;        // bottom band of the bean (football kit)
  socks?: string;         // thick coloured stroke on the lower legs
  boots?: string;
  hair?: { col: string; style: "curly" | "short" | "bald" | "cap" | "slick" | "afro" | "bun" | "side"; cap?: string };
  moustache?: string;
  collar?: string;
  number?: string;        // shirt number / crest text
  headW?: number;         // head radius multiplier
  bodyW?: number;
  blush?: boolean;
  suit?: { lapel: string; tie?: string; shirt?: string }; // jacket lapels + tie over the bean
  vest?: string;          // hi-vis reflective bands
  chain?: string;         // gold chain (party)
  shades?: boolean;       // sunglasses
  pants?: string;         // coloured legs (thick stroke) instead of bare stick legs
};
export type Expr = "smug" | "shock" | "grin" | "bored" | "cheer" | "angry" | "pained" | "laugh" | "nervous" | "shout" | "moved" | "content" | "stern";
/** shoulder angle from straight down (deg, + = outward) and elbow bend (deg); or a hand target (IK) in design units */
export type Arm = { a: number; e: number; front?: boolean } | { hand: P2; bend?: number; front?: boolean };
export type Legs = "stand" | "walk" | "run" | "tuck" | "ham" | "wide" | "sit" | "kick";
export type Pose = {
  seated?: boolean; lean?: number; headTilt?: number; turn?: number; // turn -1..1 slides the face sideways
  look?: P2; expr?: Expr; mouth?: number; blink?: number;
  armL?: Arm; armR?: Arm; walk?: number; bob?: number;
  legs?: Legs;
};
export type Hands = { L: P2; R: P2 };

const rad = (d: number) => (d * Math.PI) / 180;

/** wobbly closed shape: points around an ellipse-ish outline with seeded low-frequency jitter */
function blob(cx: number, cy: number, rx: number, ry: number, seed: number, amp = 0.012, sq = 2.15, n = 72): P2[] {
  const r = rng(seed), ph = [r() * 6.28, r() * 6.28, r() * 6.28], pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const k = 1 + amp * (Math.sin(3 * t + ph[0]) + 0.6 * Math.sin(5 * t + ph[1]) + 0.4 * Math.sin(9 * t + ph[2]));
    const sx = Math.sign(c) * Math.pow(Math.abs(c), 2 / sq), sy = Math.sign(s) * Math.pow(Math.abs(s), 2 / sq);
    pts.push([cx + rx * sx * k, cy + ry * sy * k]);
  }
  return pts;
}
const path = (g: CanvasRenderingContext2D, pts: P2[], close = true) => {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    if (!close && i === pts.length - 1) g.lineTo(p[0], p[1]); else g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  if (close) g.closePath();
};
/** hand-inked stroke: a main pass plus a thin offset pass, so lines read as drawn with a brush pen */
const ink = (g: CanvasRenderingContext2D, pts: P2[], w: number, close = true, col = INK) => {
  g.strokeStyle = col; g.lineJoin = g.lineCap = "round";
  g.lineWidth = w; path(g, pts, close); g.stroke();
  g.lineWidth = w * 0.45; g.save(); g.translate(w * 0.12, -w * 0.08); path(g, pts, close); g.stroke(); g.restore();
};
const line = (g: CanvasRenderingContext2D, pts: P2[], w: number, col = INK) => {
  g.strokeStyle = col; g.lineWidth = w; g.lineJoin = g.lineCap = "round";
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  if (pts.length === 3) g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); else pts.slice(1).forEach((p) => g.lineTo(p[0], p[1]));
  g.stroke();
};

/** cloth fill inside the current clip */
function cloth(g: CanvasRenderingContext2D, c: Cloth, x0: number, y0: number, x1: number, y1: number, seed: number) {
  const W = x1 - x0, H = y1 - y0;
  if (c.kind === "solid") { g.fillStyle = c.a; g.fillRect(x0, y0, W, H); }
  else if (c.kind === "stripesV" || c.kind === "stripesH") {
    g.fillStyle = c.a; g.fillRect(x0, y0, W, H); g.fillStyle = c.b;
    for (let k = -20; k < 40; k += 2) {
      if (c.kind === "stripesV") g.fillRect(300 + (k - 0.5) * c.w, y0, c.w, H);
      else g.fillRect(x0, y0 + k * c.w, W, c.w);
    }
  } else if (c.kind === "check") {
    g.fillStyle = c.a; g.fillRect(x0, y0, W, H); g.fillStyle = c.b; g.globalAlpha = 0.55;
    for (let k = 0; k * c.w < W + H; k += 2) { g.fillRect(x0 + k * c.w, y0, c.w, H); g.fillRect(x0, y0 + k * c.w, W, c.w); }
    g.globalAlpha = 1;
  } else if (c.kind === "weave") {
    // woven bands: base, contrasting bands with little zigzags
    g.fillStyle = c.a; g.fillRect(x0, y0, W, H);
    for (let y = y0 + 20; y < y1; y += 46) {
      g.fillStyle = c.b; g.fillRect(x0, y, W, 18);
      g.strokeStyle = c.c; g.lineWidth = 3; g.beginPath();
      for (let x = x0; x < x1; x += 12) g.lineTo(x, y + (((x - x0) / 12) % 2 ? 4 : 14));
      g.stroke();
    }
  } else if (c.kind === "sequin") {
    // party top: scales of two tones with bright specks (they catch the club lights)
    g.fillStyle = c.a; g.fillRect(x0, y0, W, H);
    const r = rng(seed + 3);
    for (let y = y0; y < y1; y += 14) for (let x = x0 + ((y / 14) % 2) * 8; x < x1; x += 16) {
      g.fillStyle = r() < 0.5 ? c.b : c.a; g.beginPath(); g.arc(x, y, 7, 0, Math.PI); g.fill();
      if (r() < 0.08) { g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(x - 2, y - 2, 4, 4); }
    }
  }
  // woven grain + soft form shading (light from upper left, darker right edge and hem)
  const r = rng(seed);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.05)"; g.fillRect(x0 + r() * W, y0 + r() * H, 2 + r() * 4, 1.2); }
  const sh = g.createLinearGradient(x0, 0, x1, 0);
  sh.addColorStop(0, "rgba(255,240,220,0.10)"); sh.addColorStop(0.55, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(20,10,30,0.22)");
  g.fillStyle = sh; g.fillRect(x0, y0, W, H);
}

const UP = 135, LO = 130;
/** two-bone IK: elbow on the `bend` side (+1 = clockwise of the shoulder->hand line) */
function ik(sh: P2, T: P2, bend: number): [P2, P2] {
  let dx = T[0] - sh[0], dy = T[1] - sh[1], d = Math.hypot(dx, dy) || 1;
  const max = UP + LO - 2;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const hand: P2 = [sh[0] + dx, sh[1] + dy];
  const ca = Math.max(-1, Math.min(1, (UP * UP + d * d - LO * LO) / (2 * UP * d))), a = Math.acos(ca) * bend;
  const ux = dx / d, uy = dy / d, c = Math.cos(a), s = Math.sin(a);
  return [[sh[0] + (ux * c - uy * s) * UP, sh[1] + (ux * s + uy * c) * UP], hand];
}

/** draw the whole figure on a canvas sized to 600x1000 units * scale; returns the hand positions */
/** `frame` = the design-space window the canvas shows (default: the 600 x 1000 figure box). A wider/taller window
 *  leaves room for leaning, tilted heads, raised arms and big hair; figure coordinates (and the returned hands) stay the same. */
export type Frame = { x: number; y: number; w: number };
export function drawFigure(c: HTMLCanvasElement, L: Look, P: Pose = {}, fr: Frame = { x: 0, y: 0, w: 600 }): Hands {
  const g = c.getContext("2d")!, s = c.width / fr.w;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(s, 0, 0, s, -fr.x * s, -fr.y * s);
  const mode: Legs = P.legs ?? (P.seated ? "sit" : P.walk ? "walk" : "stand");
  const seat = mode === "sit" ? 90 : mode === "run" ? 20 : mode === "tuck" ? 10 : 0, bob = P.bob ?? 0;
  const hr = 150 * (L.headW ?? 1), bw = 112 * (L.bodyW ?? 1);
  const bodyTop = 290 + seat + bob, bodyBot = 650 + seat + bob, bx = 300;
  const lean = rad(P.lean ?? 0);
  const OL = 11;

  // ----- legs -----
  const hipL: P2 = [bx - 38, bodyBot - 20], hipR: P2 = [bx + 38, bodyBot - 20];
  const walk = P.walk ?? 0, footY = FEET - 8;
  let legs: [P2, P2, P2][];
  if (mode === "sit") legs = [[hipL, [bx - 62, bodyBot + 40], [bx - 78, footY]], [hipR, [bx + 62, bodyBot + 40], [bx + 78, footY]]];
  else if (mode === "tuck") legs = [[hipL, [bx - 95, bodyBot + 30], [bx - 70, bodyBot + 150]], [hipR, [bx + 95, bodyBot + 10], [bx + 80, bodyBot + 130]]];
  else if (mode === "ham") legs = [[hipL, [bx - 50, (bodyBot + footY) / 2], [bx - 60, footY]], [hipR, [bx + 70, bodyBot + 150], [bx + 175, bodyBot + 100]]];
  else if (mode === "wide") legs = [[hipL, [bx - 95, (bodyBot + footY) / 2 - 10], [bx - 135, footY]], [hipR, [bx + 95, (bodyBot + footY) / 2 - 10], [bx + 135, footY]]];
  else if (mode === "kick") legs = [[hipL, [bx - 50, (bodyBot + footY) / 2], [bx - 60, footY]], [hipR, [bx + 120, bodyBot + 90], [bx + 230, bodyBot + 40]]];
  else {
    // stand / walk / run: legs swing in the picture plane (profile stride); the back foot lifts, the knee bends forward
    const amp = mode === "run" ? 1.0 : mode === "walk" ? 0.6 : 0.0, sw = Math.sin(walk) * amp, lift = mode === "run" ? 120 : 55;
    const leg = (hip: P2, side: number, ph: number): [P2, P2, P2] => {
      const k = Math.sin(walk + ph) * amp, up = Math.max(0, -Math.cos(walk + ph)) * lift * (amp > 0 ? 1 : 0);
      const foot: P2 = [bx + side * 52 + k * 120, footY - up];
      const knee: P2 = [(hip[0] + foot[0]) / 2 + k * 30 + (mode === "run" ? 25 * Math.sign(k || 1) : 0), (hip[1] + foot[1]) / 2 - up * 0.3];
      return [hip, knee, foot];
    };
    legs = amp ? [leg(hipL, -1, 0), leg(hipR, 1, Math.PI)] : [[hipL, [bx - 46 - sw * 40, (bodyBot + footY) / 2], [bx - 52, footY]], [hipR, [bx + 46, (bodyBot + footY) / 2], [bx + 52, footY]]];
  }
  for (const [i, lg] of legs.entries()) {
    if (L.pants) { line(g, lg, 30); line(g, lg, 20, L.pants); } else line(g, lg, 10);
    if (L.socks) { // socks: thick coloured stroke over the shin
      const k = lg[1], f = lg[2], a: P2 = [k[0] + (f[0] - k[0]) * 0.25, k[1] + (f[1] - k[1]) * 0.25];
      line(g, [a, [f[0], f[1] - 14]], 22, INK); line(g, [a, [f[0], f[1] - 14]], 13, L.socks);
    }
    const f = lg[2], dir = i ? 1 : -1;
    g.fillStyle = L.boots ?? INK; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.ellipse(f[0] + dir * 14, f[1], 30, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  }

  g.save();
  g.translate(bx, bodyBot); g.rotate(lean); g.translate(-bx, -bodyBot);
  const rot = (p: P2): P2 => { const dx = p[0] - bx, dy = p[1] - bodyBot, c2 = Math.cos(lean), s2 = Math.sin(lean); return [bx + dx * c2 - dy * s2, bodyBot + dx * s2 + dy * c2]; };

  // ----- arms (behind body when hanging) -----
  const shL: P2 = [bx - bw * 0.97, bodyTop + 85], shR: P2 = [bx + bw * 0.97, bodyTop + 85];
  const solve = (sh: P2, A: Arm | undefined, side: number): [P2, P2] => {
    if (A && "hand" in A) return ik(sh, A.hand, (A.bend ?? 1) * -side);
    const a = rad((A?.a ?? 22) * side), e = rad((A?.e ?? 10) * side);
    const el: P2 = [sh[0] + Math.sin(a) * UP, sh[1] + Math.cos(a) * UP];
    return [el, [el[0] + Math.sin(a - e) * LO, el[1] + Math.cos(a - e) * LO]];
  };
  const armL = solve(shL, P.armL, -1), armR = solve(shR, P.armR, 1);
  const inFront = (A: Arm | undefined, j: [P2, P2]) => A?.front ?? (A && "hand" in A ? true : (A?.a ?? 12) > 70 || j[1][1] < bodyTop + 40);
  const fL = inFront(P.armL, armL), fR = inFront(P.armR, armR);
  const sleeve = L.suit ? (L.shirt.kind === "solid" ? L.shirt.a : undefined) : undefined;
  const arm = (sh: P2, j: [P2, P2]) => {
    if (sleeve) { line(g, [sh, j[0], j[1]], 30); line(g, [sh, j[0], j[1]], 20, sleeve); }
    else line(g, [sh, j[0], j[1]], 9);
    g.fillStyle = INK; g.beginPath(); g.arc(j[1][0], j[1][1], 12, 0, Math.PI * 2); g.fill();
  };
  if (!fL) arm(shL, armL);
  if (!fR) arm(shR, armR);

  // ----- body bean -----
  const body = blob(bx, (bodyTop + bodyBot) / 2, bw, (bodyBot - bodyTop) / 2, L.seed + 5, 0.01, 2.6);
  g.save(); path(g, body); g.clip();
  cloth(g, L.shirt, bx - bw - 10, bodyTop - 10, bx + bw + 10, bodyBot + 10, L.seed + 9);
  if (L.vest) {
    g.fillStyle = L.vest; g.fillRect(bx - bw - 10, bodyTop - 10, bw * 2 + 20, bodyBot - bodyTop + 20);
    for (const y of [bodyTop + 150, bodyTop + 230]) { g.fillStyle = "#d9dcde"; g.fillRect(bx - bw - 10, y, bw * 2 + 20, 22); g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(bx - bw - 10, y + 4, bw * 2 + 20, 5); }
  }
  if (L.shorts) {
    const sy = bodyBot - (bodyBot - bodyTop) * 0.24;
    g.fillStyle = L.shorts; g.fillRect(bx - bw - 10, sy, bw * 2 + 20, 200);
    line(g, [[bx - bw - 10, sy], [bx + bw + 10, sy]], 6);
    line(g, [[bx, sy + 30], [bx, bodyBot + 10]], 4, "rgba(0,0,0,0.5)");
  }
  if (L.suit) {
    // shirt V, tie, lapels, buttons
    g.fillStyle = L.suit.shirt ?? "#f4f1ea"; g.beginPath(); g.moveTo(bx - 62, bodyTop - 10); g.lineTo(bx, bodyTop + 170); g.lineTo(bx + 62, bodyTop - 10); g.closePath(); g.fill();
    if (L.suit.tie) { g.fillStyle = L.suit.tie; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(bx - 14, bodyTop + 22); g.lineTo(bx + 14, bodyTop + 22); g.lineTo(bx + 20, bodyTop + 150); g.lineTo(bx, bodyTop + 172); g.lineTo(bx - 20, bodyTop + 150); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = L.suit.lapel; g.strokeStyle = INK; g.lineWidth = 5;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(bx + sd * 64, bodyTop - 10); g.lineTo(bx + sd * 6, bodyTop + 180); g.lineTo(bx + sd * 40, bodyTop + 120); g.lineTo(bx + sd * 92, bodyTop + 60); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = INK; for (const y of [bodyTop + 220, bodyTop + 280]) { g.beginPath(); g.arc(bx + 6, y, 7, 0, Math.PI * 2); g.fill(); }
    line(g, [[bx + 52, bodyTop + 190], [bx + 92, bodyTop + 186]], 5); // breast pocket
  }
  if (L.collar) { line(g, [[bx - 46, bodyTop + 4], [bx, bodyTop + 52], [bx + 46, bodyTop + 4]], 16, L.collar); line(g, [[bx - 54, bodyTop], [bx, bodyTop + 62], [bx + 54, bodyTop]], 5); }
  if (L.chain) { g.strokeStyle = L.chain; g.lineWidth = 7; g.setLineDash([8, 5]); g.beginPath(); g.moveTo(bx - 60, bodyTop + 4); g.quadraticCurveTo(bx, bodyTop + 120, bx + 60, bodyTop + 4); g.stroke(); g.setLineDash([]); }
  if (L.number) {
    g.font = "900 64px Poppins, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 8; g.strokeStyle = INK; g.strokeText(L.number, bx + 44, bodyTop + 125); g.fillStyle = "#ffffff"; g.fillText(L.number, bx + 44, bodyTop + 125);
  }
  g.restore();
  ink(g, body, OL);

  if (fL) arm(shL, armL);
  if (fR) arm(shR, armR);

  // ----- head -----
  const hx = bx + (P.turn ?? 0) * 6, hy = bodyTop - hr * 0.62;
  g.save();
  g.translate(hx, hy + hr); g.rotate(rad(P.headTilt ?? 0)); g.translate(-hx, -hy - hr);
  const head = blob(hx, hy, hr, hr * 1.02, L.seed + 1, 0.014, 2.08);
  if (L.hair?.style === "afro" || L.hair?.style === "bun") hairBack(g, L, hx, hy, hr);
  g.fillStyle = FACE; path(g, head); g.fill();
  // very soft form shade on the far side and under the jaw
  g.save(); path(g, head); g.clip();
  const hs = g.createRadialGradient(hx - hr * 0.35, hy - hr * 0.4, hr * 0.3, hx, hy, hr * 1.15);
  hs.addColorStop(0, "rgba(255,252,245,0)"); hs.addColorStop(0.75, "rgba(210,200,200,0.10)"); hs.addColorStop(1, "rgba(150,140,160,0.28)");
  g.fillStyle = hs; g.fillRect(hx - hr * 1.2, hy - hr * 1.2, hr * 2.4, hr * 2.4);
  hairDraw(g, L, hx, hy, hr, true);
  g.restore();
  ink(g, head, OL + 1);
  hairDraw(g, L, hx, hy, hr, false);
  face(g, L, P, hx + (P.turn ?? 0) * hr * 0.32, hy + hr * 0.08, hr);
  g.restore();

  g.restore();
  return { L: rot(armL[1]), R: rot(armR[1]) };
}

function hairBack(g: CanvasRenderingContext2D, L: Look, hx: number, hy: number, hr: number) {
  const H = L.hair!;
  g.fillStyle = H.col; g.strokeStyle = INK; g.lineWidth = 9;
  if (H.style === "afro") { g.beginPath(); g.ellipse(hx, hy - hr * 0.25, hr * 1.32, hr * 1.12, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
  else { g.beginPath(); g.arc(hx, hy - hr * 1.08, hr * 0.38, 0, Math.PI * 2); g.fill(); g.stroke(); }
}

function hairDraw(g: CanvasRenderingContext2D, L: Look, hx: number, hy: number, hr: number, inside: boolean) {
  const H = L.hair; if (!H || H.style === "bald" || H.style === "afro") return;
  if (H.style === "side") {
    // grey fringe round the sides of a bald dome
    if (inside) return;
    g.fillStyle = H.col; g.strokeStyle = INK; g.lineWidth = 6;
    for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(hx + sd * hr * 0.9, hy - hr * 0.05, hr * 0.2, hr * 0.32, sd * 0.3, 0, Math.PI * 2); g.fill(); g.stroke(); }
    return;
  }
  if (inside) {
    // hair mass clipped to the skull
    g.fillStyle = H.col; g.beginPath();
    const top = H.style === "slick" ? 0.25 : 0.12;
    g.moveTo(hx - hr * 1.1, hy - hr * top);
    g.quadraticCurveTo(hx - hr * 0.6, hy - hr * 0.62, hx, hy - hr * 0.5);
    g.quadraticCurveTo(hx + hr * 0.6, hy - hr * 0.62, hx + hr * 1.1, hy - hr * top);
    g.lineTo(hx + hr * 1.1, hy - hr * 1.3); g.lineTo(hx - hr * 1.1, hy - hr * 1.3); g.closePath(); g.fill();
    // strand lines
    g.strokeStyle = "rgba(255,255,255,0.22)"; g.lineWidth = 3;
    for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(hx + i * hr * 0.16, hy - hr * 0.55); g.quadraticCurveTo(hx + i * hr * 0.2, hy - hr * 0.85, hx + i * hr * 0.12, hy - hr * 1.05); g.stroke(); }
    line(g, [[hx - hr * 1.05, hy - hr * top], [hx - hr * 0.6, hy - hr * 0.62], [hx, hy - hr * 0.5]], 6);
    line(g, [[hx, hy - hr * 0.5], [hx + hr * 0.6, hy - hr * 0.62], [hx + hr * 1.05, hy - hr * top]], 6);
    return;
  }
  if (H.style === "curly") {
    // curls bulging past the outline on top
    const r = rng(L.seed + 77);
    for (let i = 0; i < 9; i++) {
      const a = rad(-160 + i * 17.5), cx = hx + Math.cos(a) * hr * 0.98, cy = hy + Math.sin(a) * hr * 0.98, rr = hr * (0.17 + r() * 0.05);
      g.fillStyle = H.col; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 3; g.beginPath(); g.arc(cx - rr * 0.1, cy - rr * 0.1, rr * 0.5, 3.6, 5.6); g.stroke();
    }
  } else if (H.style === "cap") {
    g.fillStyle = H.cap ?? "#2b4a8a"; g.strokeStyle = INK; g.lineWidth = 9;
    g.beginPath(); g.ellipse(hx, hy - hr * 0.55, hr * 1.02, hr * 0.62, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(hx + hr * 0.5, hy - hr * 0.55, hr * 0.75, hr * 0.14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}

function face(g: CanvasRenderingContext2D, L: Look, P: Pose, fx: number, fy: number, hr: number) {
  const ex = hr * 0.36, ey = fy - hr * 0.06, e = P.expr ?? "smug", bl = P.blink ?? 0, lk = P.look ?? [0, 0];
  g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
  const closedHappy = e === "laugh" || e === "moved" || e === "content";
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    if (L.shades && e !== "shock") {
      g.fillStyle = "#121212"; g.lineWidth = 6; g.beginPath(); g.ellipse(x, ey, hr * 0.2, hr * 0.13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(x - hr * 0.1, ey - hr * 0.07, hr * 0.06, hr * 0.03);
      if (side === 1) line(g, [[fx - ex + hr * 0.2, ey], [fx + ex - hr * 0.2, ey]], 6);
      continue;
    }
    if (e === "shock" || e === "cheer" || e === "shout") {
      // round white eyes with small pupils
      const r = hr * (e === "shock" ? 0.17 : 0.13);
      g.fillStyle = "#ffffff"; g.lineWidth = 7; g.beginPath(); g.ellipse(x, ey, r, r * (1 - bl * 0.9), 0, 0, Math.PI * 2); g.fill(); g.stroke();
      if (bl < 0.5) { g.fillStyle = INK; g.beginPath(); g.arc(x + lk[0] * r * 0.35, ey + lk[1] * r * 0.35, r * 0.38, 0, Math.PI * 2); g.fill(); }
      g.lineWidth = 9; g.beginPath();
      if (e === "shout") { g.moveTo(x - r * 0.9, ey - r * 1.5 - side * r * 0.4); g.lineTo(x + r * 0.9, ey - r * 1.5 + side * r * 0.4); }
      else { g.moveTo(x - side * r * 0.2 - r * 0.6, ey - r * 1.65); g.lineTo(x - side * r * 0.2 + r * 0.6, ey - r * 1.8); }
      g.stroke();
    } else if (e === "pained") {
      // squeezed > < eyes, brows knotted up in the middle
      const w = hr * 0.14;
      g.lineWidth = 9; g.beginPath(); g.moveTo(x + side * w, ey - w * 0.7); g.lineTo(x - side * w * 0.6, ey); g.lineTo(x + side * w, ey + w * 0.7); g.stroke();
      g.lineWidth = 11; g.beginPath(); g.moveTo(x - hr * 0.13, ey - hr * 0.26 + side * hr * 0.06); g.lineTo(x + hr * 0.13, ey - hr * 0.26 - side * hr * 0.06); g.stroke();
    } else if (closedHappy) {
      // closed happy arcs
      const w = hr * 0.14;
      g.lineWidth = 9; g.beginPath(); g.arc(x, ey + w * 0.45, w, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.lineWidth = 11; g.beginPath(); g.moveTo(x - hr * 0.12, ey - hr * 0.3); g.lineTo(x + hr * 0.12, ey - hr * 0.31); g.stroke();
      if (e === "moved") { // tear streams
        g.fillStyle = "rgba(120,190,235,0.9)"; g.strokeStyle = "#2a5a8a"; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 10, ey + 14); g.quadraticCurveTo(x - 16, ey + hr * 0.5, x - 6, ey + hr * 0.7); g.lineTo(x + 8, ey + hr * 0.7); g.quadraticCurveTo(x + 10, ey + hr * 0.4, x + 6, ey + 14); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = INK; g.fillStyle = INK;
      }
    } else {
      // deadpan: dark almond under a heavy straight lid
      const w = hr * 0.22, h = hr * (e === "angry" ? 0.07 : e === "nervous" ? 0.1 : 0.085) * (1 - bl);
      const px = x + lk[0] * w * 0.25;
      g.fillStyle = INK; g.beginPath(); g.ellipse(px, ey + h * 0.4, w * 0.5, Math.max(2, h), 0, 0, Math.PI * 2); g.fill();
      g.lineWidth = 9; g.beginPath(); g.moveTo(x - w * 0.62, ey - h * 0.3); g.lineTo(x + w * 0.62, ey - h * 0.3 - (e === "angry" ? side * 8 : 0)); g.stroke();
      // thick brow
      const by = ey - hr * (e === "grin" ? 0.3 : e === "nervous" ? 0.32 : 0.24);
      const tilt = e === "angry" || e === "stern" ? side * (e === "angry" ? 16 : 7) : e === "bored" ? -side * 4 : e === "nervous" ? -side * 10 : side * -2;
      g.lineWidth = 13; g.beginPath(); g.moveTo(x - w * 0.55, by - tilt); g.lineTo(x + w * 0.55, by + tilt); g.stroke();
    }
  }
  // nose: small ink dot
  g.fillStyle = INK; g.beginPath(); g.ellipse(fx + hr * 0.02, fy + hr * 0.2, hr * 0.055, hr * 0.04, 0, 0, Math.PI * 2); g.fill();
  if (L.blush || e === "moved" || e === "laugh") {
    g.fillStyle = "rgba(232,120,120,0.35)";
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(fx + side * hr * 0.55, fy + hr * 0.25, hr * 0.14, hr * 0.07, 0, 0, Math.PI * 2); g.fill(); }
  }
  if (e === "nervous" || e === "pained") { // sweat drop
    const sx = fx + hr * 0.78, sy = fy - hr * 0.45;
    g.fillStyle = "#bfe6ff"; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(sx, sy - hr * 0.16); g.quadraticCurveTo(sx + hr * 0.12, sy + hr * 0.04, sx, sy + hr * 0.08); g.quadraticCurveTo(sx - hr * 0.12, sy + hr * 0.04, sx, sy - hr * 0.16); g.fill(); g.stroke();
  }
  if (L.moustache) {
    g.fillStyle = L.moustache; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath();
    g.moveTo(fx - hr * 0.3, fy + hr * 0.38); g.quadraticCurveTo(fx - hr * 0.2, fy + hr * 0.22, fx, fy + hr * 0.28);
    g.quadraticCurveTo(fx + hr * 0.2, fy + hr * 0.22, fx + hr * 0.3, fy + hr * 0.38); g.quadraticCurveTo(fx, fy + hr * 0.36, fx - hr * 0.3, fy + hr * 0.38);
    g.fill(); g.stroke();
  }
  // mouth
  const my = fy + hr * (L.moustache ? 0.5 : 0.42), m = P.mouth ?? 0;
  g.lineWidth = 8; g.strokeStyle = INK;
  const open = e === "shock" || e === "cheer" || e === "laugh" || e === "shout" || m > 0.15;
  if (open) {
    const big = e === "cheer" || e === "laugh";
    const w = hr * (big ? 0.26 : e === "shout" ? 0.2 : 0.15), h = hr * (e === "shock" ? 0.17 : e === "shout" ? 0.16 + 0.06 * m : 0.06 + 0.12 * Math.max(m, big ? 1 : 0));
    g.fillStyle = "#3a1414"; g.beginPath();
    if (big) { g.moveTo(fx - w, my - h * 0.3); g.quadraticCurveTo(fx, my + h * 1.6, fx + w, my - h * 0.3); g.closePath(); }
    else g.ellipse(fx, my, w, h, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    if (big || e === "shout") { g.save(); g.clip(); g.fillStyle = "#c9585a"; g.beginPath(); g.ellipse(fx, my + h * (big ? 0.9 : 0.8), w * 0.6, h * 0.45, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  } else if (e === "grin" || e === "moved" || e === "content") {
    g.beginPath(); g.moveTo(fx - hr * 0.24, my - hr * 0.05); g.quadraticCurveTo(fx, my + hr * 0.14, fx + hr * 0.26, my - hr * 0.08); g.stroke();
  } else if (e === "angry" || e === "stern") {
    g.beginPath(); g.moveTo(fx - hr * 0.14, my + hr * 0.03); g.quadraticCurveTo(fx, my - hr * 0.05, fx + hr * 0.14, my + hr * 0.03); g.stroke();
  } else if (e === "pained" || e === "nervous") {
    // wobbly line
    g.beginPath(); g.moveTo(fx - hr * 0.2, my);
    for (let i = 1; i <= 6; i++) g.lineTo(fx - hr * 0.2 + (i * hr * 0.4) / 6, my + (i % 2 ? -1 : 1) * hr * 0.035);
    g.stroke();
  } else {
    g.beginPath(); g.moveTo(fx - hr * 0.1, my); g.quadraticCurveTo(fx + hr * 0.02, my + hr * 0.03, fx + hr * 0.13, my - hr * 0.02); g.stroke();
  }
}
