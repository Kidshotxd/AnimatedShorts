// Side (profile) view of the painted figures: same palettes, looks and shading vocabulary as figure.ts, plus jointed
// legs so a figure can walk sideways (sideWalk) or kneel (KNEEL_SIDE). Faces +x; `facing: -1` mirrors it (and the light).
// Coordinates as in figure.ts: ground at y = 0, ~1000 units tall. The body height comes from the legs: the lowest
// foot/knee always touches the ground, so the walk bob and the kneel drop are automatic.
import {
  Palette, FigOpts, Arm, HandPose, Pt, paintShape, path, stroke, soft, blur, rgba, mixHex, grain, tube, smoothPath, bbox,
  paintArm, setRim, lerp, TAU,
} from "./figure";
import { isModern, isModernHair, paintModernTorsoSide, paintModernHairSide, paintGlassesSide } from "./modern";

export type Leg = [number, number]; // [hip, knee] radians: hip + = thigh forward; knee bends the shin back
export type SideOpts = FigOpts & {
  facing?: 1 | -1;
  legN?: Leg; legF?: Leg; // near / far leg
  armN?: Arm; armF?: Arm; handN?: HandPose; handF?: HandPose; // arms: [shoulder +forward, elbow +forward]
  lean?: number; // torso lean forward, radians
};
export const THIGH = 245, SHIN = 224, ANKLE_H = 26;
/** units the body travels per walk cycle (two steps) for a given stride: move the figure this much so feet don't slide */
export const strideLength = (stride = 1) => 4 * (THIGH + SHIN) * Math.sin(0.42 * stride) * 0.97;
/** a sideways walk cycle; phase in cycles */
export const sideWalk = (ph: number, stride = 1): Partial<SideOpts> => {
  const w = ph * TAU;
  const leg = (q: number): Leg => [0.42 * stride * Math.sin(q), 0.06 + 0.78 * stride * Math.max(0, Math.cos(q)) ** 1.4];
  return {
    legN: leg(w), legF: leg(w + Math.PI),
    armN: [-0.34 * stride * Math.sin(w), 0.2 + 0.25 * Math.max(0, -Math.sin(w))], armF: [0.34 * stride * Math.sin(w), 0.2 + 0.25 * Math.max(0, Math.sin(w))],
    sway: -Math.cos(w) * 0.6, lean: 0.04 * stride,
  };
};
export const KNEEL_SIDE: Partial<SideOpts> = { legN: [0.02, 1.62], legF: [0.06, 1.66], armN: [0.15, -0.3], armF: [0.1, -0.2], lean: 0.05 };
export const SEIZA_SIDE: Partial<SideOpts> = { legN: [1.45, 2.95], legF: [1.42, 2.95], armN: [0.35, -0.55], armF: [0.3, -0.5] };

const shadePal = (p: Palette, u: number): Palette => {
  const d = (h: string) => mixHex(h, p.shadowTint, u);
  return { ...p, skin: d(p.skin), skinShade: d(p.skinShade), robe: d(p.robe), robeShade: d(p.robeShade), robeHi: d(p.robeHi), trim: d(p.trim), inner: d(p.inner),
    sash: d(p.sash), shoes: d(p.shoes), pants: p.pants && d(p.pants), wrap: p.wrap && d(p.wrap) };
};

export const paintFigureSide = (c: CanvasRenderingContext2D, pal: Palette, o: SideOpts = {}) => {
  const face = o.facing ?? 1;
  c.save(); c.scale(face, 1);
  const L = (o.light ?? 1) * face, O: SideOpts = { ...o, light: L };
  setRim(o.rim ?? 1.3);
  const tint = pal.shadowTint, tunic = o.outfit === "tunic", burly = o.build === "burly";
  const bw = burly ? 1.35 : o.build === "broad" ? 1.12 : o.fem ? 0.92 : 1;
  const br = Math.sin((o.breath ?? 0) * TAU), sw = o.sway ?? 0;

  // ---------- legs (hip-relative), then ground contact sets the body height
  const legs = { N: o.legN ?? [0.02, 0.04], F: o.legF ?? [-0.02, 0.04] } as Record<"N" | "F", Leg>;
  const chain = (l: Leg) => {
    const k: Pt = [Math.sin(l[0]) * THIGH, Math.cos(l[0]) * THIGH], sa = l[0] - l[1];
    const a: Pt = [k[0] + Math.sin(sa) * SHIN, k[1] + Math.cos(sa) * SHIN];
    return { k, a, sa, rot: Math.max(-0.45, Math.min(1.0, -sa * 0.6)) };
  };
  const CN = chain(legs.N), CF = chain(legs.F);
  const low = Math.max(CN.a[1] + ANKLE_H, CF.a[1] + ANKLE_H, CN.k[1] + 22, CF.k[1] + 22);
  const hipY = -low, drop = hipY + (THIGH + SHIN + ANKLE_H) + br * 1.2;
  const Y = (v: number) => v + drop;
  const hip: Pt = [0, hipY];
  const at = (p: Pt): Pt => [hip[0] + p[0], hip[1] + p[1]];
  const neckY = Y(-842), shY = Y(-806), waistY = Y(-585), hy = Y(-928) + (o.age ?? 0) * 8;
  const lean = o.lean ?? 0;
  c.save(); // lean the upper body about the hip
  const leanTo = (f: () => void) => { c.save(); c.translate(hip[0], hip[1]); c.rotate(lean); c.translate(-hip[0], -hip[1]); f(); c.restore(); };

  const legPal = (far: boolean) => far ? shadePal(pal, 0.3) : pal;
  const drawLeg = (C: ReturnType<typeof chain>, far: boolean) => {
    const P = legPal(far), K = at(C.k), A = at(C.a), Hp: Pt = [hip[0] + (far ? -6 : 6), hip[1]];
    const pants = P.pants ?? mixHex(P.robeShade, "#3a3028", 0.4), wrapC = P.wrap ?? pants;
    {
      const md = isModern(o), sh = tube([K, A], burly ? [30, 22] : md ? [25, 21] : [23, 17]);
      paintShape(c, sh, { base: wrapC, shade: mixHex(wrapC, tint, 0.55), hi: mixHex(wrapC, "#ffffff", 0.3), rim: P.rim, rimW: 3, L, ...bbox([K, A], 30), core: 0.5, tint, line: P.line, lineW: 1.4 });
      if (tunic) { c.save(); c.clip(sh); c.strokeStyle = rgba(tint, 0.5); c.lineWidth = 3; for (let i = 1; i < 8; i++) { const q: Pt = [lerp(K[0], A[0], i / 8), lerp(K[1], A[1], i / 8)]; c.beginPath(); c.moveTo(q[0] - 40, q[1] - 12); c.lineTo(q[0] + 40, q[1] + 12); c.stroke(); } c.restore(); }
      const th = tube([Hp, K, [lerp(K[0], A[0], 0.22), lerp(K[1], A[1], 0.22)]], burly ? [56, 42, 33] : md ? [38, 30, 25] : [44, 34, 26]);
      paintShape(c, th, { base: pants, shade: mixHex(pants, tint, 0.5), hi: mixHex(pants, "#ffffff", 0.22), rim: P.rim, rimW: 4, L, ...bbox([Hp, K], 50), core: 0.55, tint, line: P.line, lineW: 1.6 });
      c.save(); c.clip(th); stroke(c, [Hp[0] + 10, Hp[1] + 60], [K[0] - 20, lerp(Hp[1], K[1], 0.6)], [K[0] + 10, K[1] + 6], 5, 1, rgba(tint, 0.45)); c.restore();
    }
    c.save(); c.translate(A[0], A[1]); c.rotate(C.rot);
    const shoe = path([[-20, -10], ["q", -26, 14, -12, ANKLE_H], [50, ANKLE_H], ["q", 70, ANKLE_H, 64, 14], ["q", 50, 2, 18, -8]]);
    paintShape(c, shoe, { base: P.shoes, shade: "#0d0a09", hi: mixHex(P.shoes, "#ffffff", 0.25), rim: P.rim, rimW: 2.5, L, x0: -26, x1: 70, y0: -10, y1: ANKLE_H, core: 0.4, line: P.line, lineW: 1.2 });
    c.restore();
  };

  // ---------- far arm, sword, far leg, near leg (all behind the body)
  const shoulderF: Pt = [-8, shY + 34], shoulderN: Pt = [6, shY + 30];
  leanTo(() => { const [a, b] = o.armF ?? [0.04, 0.12]; paintArm(c, shadePal(pal, 0.32), { ...O, rim: 0.6 }, shoulderF, a, b, 1, o.handF ?? "relax", false, -1); });
  if (o.sword) leanTo(() => {
    c.save(); c.translate(30, waistY + 4); c.rotate(0.72); // hilt forward-up, scabbard back-down
    const sc = path([[-7, -100], ["q", 0, -106, 7, -100], [6, 340], ["q", 0, 346, -6, 340]]);
    paintShape(c, sc, { base: "#3a2a22", shade: "#150e0b", hi: "#7a5a44", L, x0: -7, x1: 7, y0: -106, y1: 346, core: 0.3, line: pal.line, lineW: 1.4 });
    for (const yy of [-102, -20, 326]) { const f = path([[-8.5, yy], [8.5, yy], [8.5, yy + 11], [-8.5, yy + 11]]); paintShape(c, f, { base: "#c99a4a", shade: "#7a5422", hi: "#f2d48a", L, x0: -8.5, x1: 8.5, y0: yy, y1: yy + 11, core: 0.3 }); }
    c.restore();
  });
  drawLeg(CF, true);
  drawLeg(CN, false);

  // ---------- skirt / tunic hem following the legs, then the torso
  const kx = [at(CN.k)[0], at(CF.k)[0]], ax = [at(CN.a)[0], at(CF.a)[0]], ky = Math.max(at(CN.k)[1], at(CF.k)[1]);
  const kneeling = low - (THIGH + SHIN + ANKLE_H) < -120;
  const hemY = tunic ? Y(-410) : kneeling ? -6 : Math.max(at(CN.a)[1], at(CF.a)[1]) - 6;
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const front = kneeling ? Math.max(...kx) + 50 : clamp(Math.max(...ax) * 0.55 + 40, 66, 150), backX = kneeling ? Math.min(...ax) - 20 : clamp(Math.min(...ax) * 0.55 - 40, -150, -70);
  const fx = tunic ? 52 * bw + clamp(Math.max(...kx) * 0.3, 0, 30) : front, bx = tunic ? -56 * bw + clamp(Math.min(...kx) * 0.3, -30, 0) : backX;
  leanTo(() => {
    if (isModern(o)) paintModernTorsoSide(c, pal, o, Y, hip[1], bw, L); else {
    const sk = path([[-42 * bw, waistY], ["c", -56 * bw, Y(-500), lerp(-56 * bw, bx, 0.6), lerp(Y(-480), hemY, 0.5) + sw * 2, bx - sw * 6, hemY - 6],
      ["q", lerp(bx, fx, 0.5), hemY + 6, fx + sw * 4, hemY - 4],
      ["c", lerp(40 * bw, fx, 0.7) + 6, lerp(Y(-460), hemY, 0.45), tunic ? 46 * bw : Math.max(44 * bw, front - 30), tunic ? Y(-480) : Math.min(ky - 40, Y(-420)), 38 * bw, waistY]]);
    paintShape(c, sk, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 7, L, x0: bx, x1: fx, y0: waistY, y1: hemY, core: 0.55, tint, line: pal.line, lineW: 2 });
    c.save(); c.clip(sk);
    const fd = rgba(pal.robeShade, 0.8), fl = rgba(pal.robeHi, 0.55);
    for (const [u, k] of [[0.15, 1], [0.4, 0.7], [0.62, 1], [0.85, 0.8]] as const) {
      const xb = lerp(-40 * bw, 36 * bw, u), xe = lerp(bx, fx, u);
      stroke(c, [xb, waistY + 30], [lerp(xb, xe, 0.5) + sw * 6, lerp(waistY, hemY, 0.5)], [xe, hemY - 4], 7 * k, 1.5 * k, fd);
      stroke(c, [xb + 9, waistY + 36], [lerp(xb, xe, 0.5) + 10 + sw * 6, lerp(waistY, hemY, 0.5)], [xe + 10, hemY - 24], 3.4 * k, 0.4, fl);
    }
    const gh = c.createLinearGradient(0, hemY - 90, 0, hemY); gh.addColorStop(0, rgba(tint, 0)); gh.addColorStop(1, rgba(tint, 0.45));
    c.fillStyle = gh; c.fillRect(bx - 50, hemY - 90, fx - bx + 100, 100);
    soft(c, rgba(tint, 0.45), 0, waistY + 36, 70, 14);
    c.restore();

    // torso: back of neck -> shoulder blade -> small of the back -> waist -> belly -> chest -> throat
    const bust = o.fem ? 6 : 0, belly = burly ? 12 : 0;
    const torso = path([[-16, neckY], ["c", -34, neckY + 6, -46 * bw, shY, -48 * bw, shY + 40], ["c", -54 * bw, Y(-700), -48 * bw, Y(-640), -42 * bw, waistY + 4],
      [38 * bw + belly, waistY + 4], ["c", 44 * bw + belly, Y(-640), 50 * bw + bust, Y(-700), 46 * bw + bust, Y(-745)], ["c", 42 * bw, Y(-792), 28, neckY + 10, 16, neckY + 2]]);
    paintShape(c, torso, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 7, L, x0: -54 * bw, x1: 50 * bw, y0: neckY, y1: waistY, core: 0.55, tint, line: pal.line, lineW: 2 });
    c.save(); c.clip(torso);
    stroke(c, [-30 * bw, shY + 40], [-10, Y(-700)], [-20 * bw, waistY], 5, 1, fd);
    stroke(c, [20 * bw, Y(-760)], [30 * bw, Y(-680)], [26 * bw, waistY], 4, 1, fd);
    soft(c, rgba(tint, 0.4), 0, shY + 70, 40, 60); // the near arm's shadow on the side
    c.restore();
    // collar: inner layer at the throat, the trim band crossing down to the chest
    stroke(c, [4, neckY + 4], [24, Y(-800)], [40 * bw, Y(-725)], 10, 8, pal.inner);
    stroke(c, [-14, neckY + 2], [16, Y(-790)], [44 * bw + bust, Y(-715)], 15, 12, pal.trim);
    stroke(c, [-12, neckY + 4], [17, Y(-788)], [43 * bw + bust, Y(-713)], 2, 1.5, rgba(pal.robeHi, 0.6));
    // sash + ties at the front
    const sash = path([[-44 * bw, waistY - 18], ["q", 0, waistY - 24, 41 * bw + belly, waistY - 18], [41 * bw + belly, waistY + 20], ["q", 0, waistY + 26, -44 * bw, waistY + 20]]);
    paintShape(c, sash, { base: pal.sash, shade: mixHex(pal.sash, tint, 0.5), hi: mixHex(pal.sash, "#ffffff", 0.3), rim: pal.rim, rimW: 3, L, x0: -44 * bw, x1: 42 * bw, y0: waistY - 22, y1: waistY + 22, core: 0.45, tint, line: pal.line, lineW: 1.4 });
    stroke(c, [34 * bw, waistY + 10], [44 * bw + sw * 6, waistY + 80], [40 * bw + sw * 14, waistY + (tunic ? 110 : 170)], 9, 4, pal.sash);
    }

    // neck + head (head slightly forward of the shoulders)
    const nw = burly ? 24 : o.fem ? 11 : 13;
    const neck = path([[-nw + 2, hy + 44], ["c", -nw, hy + 70, -nw - 4, neckY - 4, -nw - 4, neckY + 8], [nw + 12, neckY + 8], ["c", nw + 10, neckY - 6, nw + 10, hy + 70, nw + 8, hy + 50]]);
    const skinT = mixHex(pal.skinShade, tint, 0.25);
    paintShape(c, neck, { base: pal.skin, shade: pal.skinShade, L, x0: -nw - 6, x1: nw + 12, y0: hy + 44, y1: neckY + 8, core: 0.6, tint: skinT, occl: 0.7, occlH: 36 });
    c.save(); c.translate(8, hy); const hs = o.headScale ?? 1; c.translate(0, 60); c.scale(hs, hs); c.translate(0, -60); paintHeadSide(c, pal, O); c.restore();

    // near arm last
    const [a, b] = o.armN ?? [0.02, 0.1];
    paintArm(c, pal, O, shoulderN, a, b, 1, o.handN ?? "relax", true, -1);
  });
  c.restore();

  // grain over this figure's box + feet tint
  c.save(); c.globalCompositeOperation = "source-atop";
  { const m = c.getTransform(), pts = [[-420, -1180], [420, -1180], [-420, 30], [420, 30]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.07; c.fillStyle = grain(c);
    c.fillRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); c.restore(); }
  const gb = c.createLinearGradient(0, -300, 0, 0); gb.addColorStop(0, rgba(tint, 0)); gb.addColorStop(1, rgba(tint, 0.3));
  c.fillStyle = gb; c.fillRect(-500, -300, 1000, 310);
  c.restore();
  c.restore();
};

/** a head in profile facing +x, centred at (0, 0) like paintHead */
export const paintHeadSide = (c: CanvasRenderingContext2D, pal: Palette, o: FigOpts) => {
  const L = o.light ?? 1, blink = o.blink ?? 0, sw = o.sway ?? 0, mo = o.mouth ?? 0, smile = o.smile ?? 0, age = o.age ?? 0, brow = o.brow ?? 0;
  const jaw = o.jaw ?? 0.15, tint = pal.shadowTint, skinT = mixHex(pal.skinShade, tint, 0.25), fem = !!o.fem, ly = (o.look ?? [0, 0])[1];
  c.save(); c.rotate(o.tilt ?? 0);
  const jy = jaw * 6;
  const P: Pt[] = [[-6, -90], [22, -84], [38, -66], [45, -42], [47, -24], [44, -13], [44, -12], [50, 4], [57, 17], [57, 21], [50, 26], [49, 26],
    [50, 33], [46, 39], [48 - mo * 2, 44 + mo * 8], [42, 52 + mo * 8], [46 + jaw * 2, 62 + mo * 8], [42 + jaw * 3, 71 + mo * 7], [26, 74 + jy], [6 - jaw * 6, 62 + jy],
    [-4 - jaw * 4, 46 + jy], [-24, 40], [-42, 28], [-53, 0], [-50, -40], [-36, -74]];
  const head = smoothPath(P);
  paintShape(c, head, { base: pal.skin, shade: pal.skinShade, hi: mixHex(pal.skin, "#fff6ea", 0.5), rim: pal.rim, rimW: 4, L, x0: -54, x1: 58, y0: -90, y1: 76, core: 0.5, tint: skinT, line: pal.line, lineW: 1.5 });
  c.save(); c.clip(head);
  soft(c, rgba(pal.blush, fem ? 0.4 : 0.3), 26, 16, 12, 7);
  soft(c, rgba(skinT, 0.5), 8, 40, 22, 26); // cheek/jaw plane
  soft(c, rgba(skinT, 0.5), 28, 78, 30, 8); // under the jaw
  soft(c, rgba(skinT, 0.35), 36, -12, 10, 8); // eye socket
  if (o.beard === "stubble" || o.beard === "full" || o.beard === "goatee") { blur(c, 6); c.fillStyle = rgba(mixHex(pal.hair, pal.skinShade, 0.4), o.beard === "stubble" ? 0.38 : 0.2); c.beginPath(); c.ellipse(24, 54, 34, 26, 0.2, 0, TAU); c.fill(); c.filter = "none"; }
  c.restore();
  // ear
  const ear = path([[-14, -20], ["c", -2, -24, 2, 6, -8, 16], ["q", -16, 6, -14, -20]]);
  paintShape(c, ear, { base: pal.skin, shade: pal.skinShade, L, x0: -18, x1: 2, y0: -24, y1: 16, core: 0.5, tint: skinT, line: pal.line, lineW: 1.2 });
  stroke(c, [-10, -12], [-4, -4], [-9, 6], 1.2, 0.6, rgba(pal.line, 0.5));
  // eye in profile: a wedge open towards the front
  const open = 1 - blink;
  c.save(); c.translate(34, -8);
  if (open > 0.1) {
    const e = path([[-8, 0], ["q", 0, -6 * open, 7, -4 * open], ["q", 6, 1, 6, 3 * open], ["q", 0, 5 * open, -8, 0]]);
    c.fillStyle = "#f1e8dc"; c.fill(e);
    c.save(); c.clip(e); c.fillStyle = "#2a1a12"; c.beginPath(); c.ellipse(3.2, ly * 1.5, 3.2, 4.4, 0, 0, TAU); c.fill(); c.fillStyle = "rgba(255,255,255,0.9)"; c.beginPath(); c.arc(4, -1.5 + ly, 0.9, 0, TAU); c.fill(); c.restore();
  }
  stroke(c, [-9, 0.5], [0, lerp(-7, 1.5, blink)], [8, lerp(-4.6, 1.8, blink)], 1.6, fem ? 4 : 3.2, pal.line);
  if (blink < 0.6) stroke(c, [-6, -7], [1, -10], [7, -8], 0.5, 1, rgba(pal.line, 0.4));
  if (age > 0.3) { stroke(c, [-12, -2], [-16, 0], [-18, 3], 0.8, 0.3, rgba(pal.line, 0.4 * age)); stroke(c, [-11, 3], [-15, 6], [-16, 9], 0.8, 0.3, rgba(pal.line, 0.35 * age)); }
  c.restore();
  const bwid = 3.2 + (o.browW ?? 0) * 4, byy = -27 - brow * 3;
  stroke(c, [22, byy + 1], [34, byy - 4 - Math.max(0, -brow) * -2], [46, byy + Math.max(0, -brow) * 3], bwid * 0.6, bwid, age > 0.5 ? mixHex(pal.line, pal.hair, 0.5) : pal.line);
  // nostril, mouth
  stroke(c, [47, 22], [50, 25], [53, 24], 1, 0.6, rgba(pal.line, 0.6));
  if (mo > 0.05) { const m = path([[48, 40], [37, 42 - smile * 3], [47, 42 + mo * 8]]); c.fillStyle = "#4a1f1e"; c.fill(m); }
  stroke(c, [47, 40], [42, 41.5], [36, 41 - smile * 3], 1.2, 1, rgba(pal.line, 0.8));
  c.save(); c.clip(head); soft(c, rgba(pal.lips ?? pal.blush, fem ? 0.7 : 0.4), 46, 40 + mo * 3, 4, 5); c.restore();
  if (age > 0.3 || smile > 0.3) stroke(c, [42, 22], [34, 30], [34, 42], 0.5, 1, rgba(pal.line, 0.3 + 0.2 * Math.max(age, smile)));
  // beard
  if (o.beard === "moustache" || o.beard === "goatee" || o.beard === "full") stroke(c, [50, 30], [42, 33], [33, 42 + age * 6], 5, 1.2, pal.hair);
  if (o.beard === "goatee") stroke(c, [44, 60], [50, 80 + age * 14], [44, 96 + age * 20], 9, 2, pal.hair);
  if (o.beard === "full") {
    const bd = path([[-6, 10], ["c", 0, 50, 20, 80, 50, 96 + age * 14], ["c", 52, 80, 50, 62, 44, 50], ["q", 30, 52, 20, 44], ["c", 10, 40, 2, 26, -6, 10]]);
    paintShape(c, bd, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.45), hi: pal.hairHi, rim: pal.rim, rimW: 3, L, x0: -6, x1: 52, y0: 10, y1: 100, core: 0.45, line: pal.line, lineW: 1.2 });
  }
  // hair (unless a cloth hat covers it)
  if (o.glasses || o.shades) paintGlassesSide(c, pal, o.shades);
  const hat = o.hat ?? "none";
  if (hat === "none" && isModernHair(o)) paintModernHairSide(c, pal, o);
  else if (hat !== "wrap" && hat !== "cap") {
    const hr = path([[34, -64], ["c", 26, -92, -30, -100, -50, -50], ["c", -60, -20, -56, 14, -42, 34], ["q", -30, 24, -24, 14], ["c", -24, -6, -20, -26, -4, -30], ["c", 10, -40, 24, -46, 34, -64]]);
    paintShape(c, hr, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 4, L, x0: -58, x1: 36, y0: -96, y1: 34, core: 0.45, line: pal.line, lineW: 1.3 });
    c.save(); c.clip(hr); for (let i = 0; i < 8; i++) stroke(c, [30 - i * 3, -62 + i * 4], [-10 - i * 4, -80 + i * 8], [-44 - i, -30 + i * 9], 1.4, 0.3, rgba(i % 2 ? pal.hairHi : "#000000", 0.35));
    blur(c, 3); c.strokeStyle = rgba(pal.hairHi, 0.6); c.lineWidth = 6; c.beginPath(); c.arc(-4, -20, 64, Math.PI * 1.2, Math.PI * 1.5); c.stroke(); c.filter = "none"; c.restore();
    if (o.locks || o.hair === "lady") { const lk = path([[-44, 0], ["c", -54 + sw * 3, 80, -46 + sw * 6, 160, -40 + sw * 10, 236], ["q", -22, 246, -14 + sw * 10, 230], ["c", -20, 160, -26, 80, -24, 20]]); paintShape(c, lk, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 4, L, x0: -54, x1: -14, y0: 0, y1: 240, core: 0.45, line: pal.line, lineW: 1.2 }); }
    if (o.locks) stroke(c, [24, -50], [30 + sw * 3, 0], [22 + sw * 8, 70], 4, 0.6, pal.hair); // the temple lock in front of the ear
    const hair = o.hair ?? "bun";
    if (hat !== "straw" && (hair === "bun" || hair === "topknot" || hair === "lady")) {
      const k = hair === "topknot" ? 0.75 : 1;
      const bun = path([[-30, -84], ["c", -40, -84 - 40 * k, 6, -84 - 44 * k, 4, -90], ["q", -12, -80, -30, -84]]);
      paintShape(c, bun, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 3, L, x0: -40, x1: 6, y0: -126, y1: -80, core: 0.4, line: pal.line, lineW: 1.2 });
      stroke(c, [-26, -88], [-12, -86], [0, -92], 5.5, 5.5, pal.tie);
    }
    if (hair === "kid") for (const dx of [-30, 4]) { const b = path([[dx - 12, -82], ["c", dx - 16, -112, dx + 16, -112, dx + 12, -82]]); paintShape(c, b, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.5), hi: pal.hairHi, L, x0: dx - 16, x1: dx + 16, y0: -110, y1: -80, core: 0.4, line: pal.line, lineW: 1.2 }); }
  }
  if (hat === "band") { const hc = o.hatCol ?? "#7a2f22"; stroke(c, [-52, -30], [0, -50], [40, -54], 12, 10, hc); stroke(c, [-50, -30], [-64 + sw * 4, -10], [-62 + sw * 10, 20], 6, 2, hc); }
  if (hat === "wrap" || hat === "cap") {
    const hc = hat === "cap" ? (o.hatCol ?? "#2a2422") : (o.hatCol ?? "#a8392a");
    const wp = path([[38, -50], ["c", 30, -110, -50, -116, -56, -40], ["c", -58, -10, -50, 10, -40, 20], ["q", -30, -10, -10, -24], ["c", 10, -34, 24, -40, 38, -50]]);
    paintShape(c, wp, { base: hc, shade: mixHex(hc, tint, 0.55), hi: mixHex(hc, "#ffffff", 0.25), rim: pal.rim, rimW: 4, L, x0: -58, x1: 40, y0: -110, y1: 20, core: 0.5, tint, line: pal.line, lineW: 1.3 });
    const kn = path([[-24, -98], ["c", -34, -130, 4, -134, 0, -100]]);
    paintShape(c, kn, { base: hc, shade: mixHex(hc, tint, 0.55), hi: mixHex(hc, "#ffffff", 0.25), L, x0: -34, x1: 4, y0: -130, y1: -98, core: 0.4, tint, line: pal.line, lineW: 1.1 });
  }
  if (hat === "straw") {
    c.save(); c.clip(head); const gs = c.createLinearGradient(0, -70, 0, 10); gs.addColorStop(0, rgba(skinT, 0.7)); gs.addColorStop(1, rgba(skinT, 0)); c.fillStyle = gs; c.fillRect(-60, -80, 130, 92); c.restore();
    const hc = o.hatCol ?? "#c9a865";
    const hp = path([[-104, -34], ["q", -50, -70, -4, -134], ["q", 2, -138, 8, -132], ["q", 60, -76, 116, -44], ["q", 10, -24, -104, -34]]);
    paintShape(c, hp, { base: hc, shade: mixHex(hc, tint, 0.55), hi: mixHex(hc, "#fff2d0", 0.4), rim: pal.rim, rimW: 4, L, x0: -104, x1: 116, y0: -136, y1: -28, core: 0.5, tint, line: pal.line, lineW: 1.4 });
  }
  c.restore();
};
