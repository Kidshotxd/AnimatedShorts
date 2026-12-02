// Modern dress for the painted figures (same rig, same shading vocabulary as figure.ts):
//   outfits  suit (jacket over a shirt + tie), shirt (tucked, belt), jacket (zip windbreaker, chest text), jumpsuit
//   hair     short (side part), side (swept volume), buzz, bob, pony
//   extras   glasses, necktie on a shirt, chest text on a jacket (o.badge)
// Palette mapping: robe* = the outer garment (jacket / shirt / jumpsuit), inner = the shirt under a jacket,
// tie = the necktie, pants = trousers, shoes. modernPal() builds one from a skin tone + clothes colours.
import {
  Palette, FigOpts, Pt, paintShape, path, stroke, soft, rgba, mixHex, grain, tube, bbox, paintHand, paintHead, setRim, lerp, TAU, blur,
} from "./figure";

type C = CanvasRenderingContext2D;
export const MODERN_OUTFITS = ["suit", "shirt", "jacket", "jumpsuit", "hoodie"] as const;
export const MODERN_HAIR = ["short", "side", "buzz", "bob", "pony"] as const;
export const isModern = (o: FigOpts) => (MODERN_OUTFITS as readonly string[]).includes(o.outfit ?? "");
export const isModernHair = (o: FigOpts) => (MODERN_HAIR as readonly string[]).includes(o.hair ?? "");

export const SKINS = {
  fair: { skin: "#f4dcc8", skinShade: "#c99a84", blush: "#e8a090" },
  light: { skin: "#eccbb0", skinShade: "#bb8c70", blush: "#df9682" },
  tan: { skin: "#d6a47c", skinShade: "#9a6648", blush: "#c98468" },
  brown: { skin: "#a8724c", skinShade: "#6e4430", blush: "#a8604a" },
  deep: { skin: "#7a4e34", skinShade: "#4a2c1e", blush: "#84483a" },
} as const;
/** a palette for modern clothes: skin tone, hair colour, outer garment, shirt, trousers, tie, shoes */
export const modernPal = (skin: keyof typeof SKINS, hair: string, outer: string, shirt: string, pants: string, tie = "#7a2a2a", shoes = "#24201e"): Palette => ({
  line: "#2b1a14", rim: "#ffcf96", shadowTint: "#3b3156", ...SKINS[skin],
  hair, hairHi: mixHex(hair, "#fff0e0", 0.35),
  robe: outer, robeShade: mixHex(outer, "#1d1830", 0.45), robeHi: mixHex(outer, "#fff4e0", 0.38), trim: mixHex(outer, "#120c10", 0.4),
  inner: shirt, sash: "#2a2220", shoes, tie, pants, wrap: pants,
});

// ------------------------------------------------------------------ arms
/** a sleeved arm (shoulder S, angles a/b as in paintArm) with a cuff and the hand */
export const paintModernArm = (c: C, pal: Palette, o: FigOpts, S: Pt, a: number, b: number, s: number, hand: FigOpts["handL"] & string, lit: boolean, handS = s) => {
  const L = o.light ?? 1, tint = pal.shadowTint, burly = o.build === "burly", k = burly ? 1.3 : o.build === "broad" ? 1.12 : o.fem ? 0.86 : 1;
  const UA = 190 * (o.fem ? 0.94 : 1), FA = 168 * (o.fem ? 0.94 : 1);
  const dir = (q: number): Pt => [s * Math.sin(q), Math.cos(q)];
  const d1 = dir(a), d2 = dir(a + b);
  const E: Pt = [S[0] + d1[0] * UA, S[1] + d1[1] * UA], Wr: Pt = [E[0] + d2[0] * FA, E[1] + d2[1] * FA];
  paintHand(c, pal, [Wr[0] + d2[0] * 8, Wr[1] + d2[1] * 8], d2, handS, hand, burly ? 1.2 : 1, L);
  const sl = tube([[S[0] - s * 2, S[1] + 4], E, Wr], [28 * k, 25 * k, 21 * k]);
  paintShape(c, sl, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: lit ? pal.rim : undefined, rimW: 5, L, ...bbox([S, E, Wr], 40 * k), core: 0.6, tint, line: pal.line, lineW: 1.6 });
  c.save(); c.clip(sl);
  stroke(c, [lerp(S[0], E[0], 0.7), lerp(S[1], E[1], 0.7)], [E[0] + d2[0] * 10, E[1] + d2[1] * 10 - 6], [lerp(E[0], Wr[0], 0.35), lerp(E[1], Wr[1], 0.35)], 4, 1, rgba(pal.robeShade, 0.8)); // elbow crease
  stroke(c, [S[0] + s * 8, S[1] + 30], [lerp(S[0], E[0], 0.5) + s * 10, lerp(S[1], E[1], 0.5)], [E[0], E[1]], 3, 0.6, rgba(pal.robeHi, 0.5));
  const gs = c.createLinearGradient(E[0], E[1], Wr[0], Wr[1]); gs.addColorStop(0, rgba(tint, 0)); gs.addColorStop(1, rgba(tint, 0.25));
  c.fillStyle = gs; c.fillRect(Math.min(S[0], Wr[0]) - 120, Math.min(S[1], Wr[1]) - 120, 400, 500);
  c.restore();
  // cuff: a shirt cuff under a suit sleeve, a ribbed band on a windbreaker
  const n: Pt = [-d2[1], d2[0]], cw = 23 * k, cuffC = o.outfit === "suit" ? pal.inner : o.outfit === "jacket" || o.outfit === "hoodie" ? mixHex(pal.robe, "#000000", 0.35) : mixHex(pal.robe, pal.robeShade, 0.3);
  const c0: Pt = [Wr[0] - d2[0] * 4, Wr[1] - d2[1] * 4];
  stroke(c, [c0[0] + n[0] * cw, c0[1] + n[1] * cw], [c0[0] + d2[0] * 3, c0[1] + d2[1] * 3], [c0[0] - n[0] * cw, c0[1] - n[1] * cw], 9, 9, cuffC);
};

// ------------------------------------------------------------------ hair
const hairShape = (c: C, pal: Palette, p: Path2D, L: number, box: [number, number, number, number]) =>
  paintShape(c, p, { base: pal.hair, shade: mixHex(pal.hair, "#000000", 0.55), hi: pal.hairHi, rim: pal.rim, rimW: 3.5, L, x0: box[0], x1: box[1], y0: box[2], y1: box[3], core: 0.45, line: pal.line, lineW: 1.3 });

/** hair that sits behind the head (bob volume, ponytail): call before the head, in head coordinates */
export const paintModernBackHair = (c: C, pal: Palette, o: FigOpts) => {
  const L = o.light ?? 1, sw = o.sway ?? 0;
  if (o.hair === "bob") hairShape(c, pal, path([[-50, -60], ["c", -70, -20, -64, 40, -54 + sw * 2, 62], ["q", 0, 74, 54 + sw * 2, 62], ["c", 64, 40, 70, -20, 50, -60]]), L, [-70, 70, -60, 74]);
  if (o.hair === "pony") hairShape(c, pal, path([[22, -78], ["c", 70, -70, 76 + sw * 4, 20, 60 + sw * 8, 110], ["q", 52 + sw * 8, 118, 46 + sw * 6, 104], ["c", 56, 30, 44, -40, 10, -70]]), L, [10, 80, -80, 118]);
};
/** modern hair on a front-view head (head coordinates as paintHead) */
export const paintModernHair = (c: C, pal: Palette, o: FigOpts) => {
  const L = o.light ?? 1, h = o.hair, fx = (o.turn ?? 0) * 10;
  const strands = (clip: Path2D, top: number, n = 8) => {
    c.save(); c.clip(clip);
    for (let i = 0; i < n; i++) stroke(c, [-40 + i * 11 + fx, top + 6], [-30 + i * 12 + fx, top + 26], [-46 + i * 12, -20], 1.4, 0.3, rgba(i % 2 ? pal.hairHi : "#000000", i % 2 ? 0.4 : 0.3));
    blur(c, 2.5); c.strokeStyle = rgba(pal.hairHi, 0.55); c.lineWidth = 5; c.beginPath(); c.arc(L * 6, -24, 58, Math.PI * (L > 0 ? 1.55 : 1.2), Math.PI * (L > 0 ? 1.8 : 1.45)); c.stroke(); c.filter = "none";
    c.restore();
  };
  if (h === "buzz") {
    const p = path([[-49, -12], ["c", -54, -66, -28, -90, 0, -90], ["c", 28, -90, 54, -66, 49, -12], ["c", 46, -36, 30, -54, 0, -56], ["c", -30, -54, -46, -36, -49, -12]]);
    c.save(); c.globalAlpha = 0.9; hairShape(c, pal, p, L, [-54, 54, -90, -12]); c.restore();
    return;
  }
  if (h === "short" || h === "side") {
    const v = h === "side" ? 14 : 0;
    const p = path([[-50, -6], ["c", -58, -64, -34, -96 - v, 4, -96 - v], ["c", 40, -96 - v, 60, -64, 50, -6], ["c", 48, -32, 42, -48, 28, -54],
      ["c", 12, -40 + v, -16, -56, -30, -50], ["c", -42, -42, -48, -26, -50, -6]]);
    hairShape(c, pal, p, L, [-58, 60, -96 - v, -6]); strands(p, -96 - v);
    stroke(c, [-30 + fx, -50], [0 + fx, -66 - v * 0.5], [24, -86 - v], 1.6, 0.5, rgba(pal.line, 0.45)); // the part
    return;
  }
  if (h === "bob" || h === "pony") {
    const p = path([[-52, 10], ["c", -62, -60, -34, -98, 2, -98], ["c", 38, -98, 62, -60, 52, 10], ["c", 46, -20, 40, -40, 30, -46],
      ["q", 0, -40 + (h === "bob" ? 4 : -6), -34, -46], ["c", -42, -38, -48, -20, -52, 10]]);
    hairShape(c, pal, p, L, [-62, 62, -98, 10]); strands(p, -98);
    if (h === "bob") for (const s of [-1, 1]) stroke(c, [s * 46, -40], [s * 56, 10], [s * 50, 56], 12, 6, mixHex(pal.hair, "#000000", 0.2));
  }
};
/** modern hair on a profile head (facing +x, head coordinates as paintHeadSide) */
export const paintModernHairSide = (c: C, pal: Palette, o: FigOpts) => {
  const L = o.light ?? 1, h = o.hair, sw = o.sway ?? 0;
  if (h === "bob") hairShape(c, pal, path([[-50, -40], ["c", -66, 0, -60, 50, -46 + sw * 2, 66], ["q", -20, 74, 0, 60], ["c", -20, 30, -24, -10, -10, -30]]), L, [-66, 0, -40, 74]);
  if (h === "pony") hairShape(c, pal, path([[-44, -62], ["c", -86 + sw * 4, -54, -92 + sw * 8, 20, -80 + sw * 10, 96], ["q", -70, 102, -66, 90], ["c", -72, 20, -66, -30, -36, -50]]), L, [-92, -36, -62, 102]);
  const v = h === "side" ? 12 : h === "buzz" ? -6 : 0;
  const p = path([[38, -56], ["c", 34, -100 - v, -40, -106 - v, -54, -46], ["c", -60, -20, -54, 6, -42, 18], ["q", -34, 4, -28, -8],
    ["c", -18, -30, 4, -40, 22, -42], ["c", 32, -44, 36, -50, 38, -56]]);
  if (h === "buzz") { c.save(); c.globalAlpha = 0.9; }
  hairShape(c, pal, p, L, [-60, 40, -106 - v, 18]);
  if (h === "buzz") { c.restore(); return; }
  c.save(); c.clip(p); for (let i = 0; i < 7; i++) stroke(c, [34 - i * 4, -58 + i * 3], [-8 - i * 5, -84 + i * 7], [-46 - i, -30 + i * 8], 1.4, 0.3, rgba(i % 2 ? pal.hairHi : "#000000", 0.35)); c.restore();
};
/** glasses on a front-view head */
export const paintGlasses = (c: C, pal: Palette, o: FigOpts) => {
  const fx = (o.turn ?? 0) * 14;
  c.save(); c.strokeStyle = mixHex(pal.line, "#000000", 0.3); c.lineWidth = 2.6;
  for (const s of [-1, 1]) {
    const ex = s * 19 + fx * (Math.sign(o.turn ?? 0) === s ? 1.12 : 0.85);
    c.fillStyle = o.shades ? "#121016" : "rgba(220,235,255,0.12)"; c.beginPath(); c.roundRect(ex - 15, -15, 30, 21, 7); c.fill(); c.stroke();
    c.save(); c.beginPath(); c.roundRect(ex - 15, -15, 30, 21, 7); c.clip(); c.strokeStyle = "rgba(255,255,255,0.45)"; c.lineWidth = 3; c.beginPath(); c.moveTo(ex - 8, 4); c.lineTo(ex + 6, -12); c.stroke(); c.restore();
    c.beginPath(); c.moveTo(ex + s * 15, -9); c.lineTo(s * 45, -12); c.stroke();
  }
  c.beginPath(); c.moveTo(fx - 4, -8); c.quadraticCurveTo(fx, -12, fx + 4, -8); c.stroke();
  c.restore();
};
export const paintGlassesSide = (c: C, pal: Palette, shades = false) => {
  c.save(); c.strokeStyle = mixHex(pal.line, "#000000", 0.3); c.lineWidth = 2.6;
  c.fillStyle = shades ? "#121016" : "rgba(220,235,255,0.12)"; c.beginPath(); c.ellipse(38, -6, 8, 10, 0, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(31, -10); c.lineTo(-8, -14); c.stroke(); c.restore();
};

// ------------------------------------------------------------------ the front-view body
export const paintFigureModern = (c: C, pal: Palette, o: FigOpts) => {
  setRim(o.rim ?? 1.3);
  const L = o.light ?? 1, br = Math.sin((o.breath ?? 0) * TAU), sw = o.sway ?? 0, out = o.outfit!;
  const burly = o.build === "burly", fem = !!o.fem, back = o.view === "back";
  const SH = burly ? 138 : o.build === "broad" ? 122 : fem ? 92 : 104, WA = burly ? 100 : o.build === "broad" ? 84 : fem ? 64 : 76;
  const stoop = (o.age ?? 0) * 10, drop = o.bob ?? 0;
  const by = br * 1.6 + drop, hy = -928 + by * 0.6 + drop * 0.4 + stoop, neckY = -842 + by, shY = -806 + by + stoop * 0.5;
  const waistY = -585 + drop, hipY = -470 + drop, tint = pal.shadowTint;
  const step = o.step ?? 0, liftL = Math.max(0, -step), liftR = Math.max(0, step), stn = o.stance ?? 0;
  const pants = out === "jumpsuit" ? pal.robe : pal.pants ?? "#3a3a44";
  const jacketed = out === "suit" || out === "jacket" || out === "hoodie";
  const hemY = out === "suit" ? -430 + drop : out === "jacket" || out === "hoodie" ? -468 + drop : out === "jumpsuit" ? hipY + 40 : waistY + 8;

  // hair behind the head
  if (!back) { c.save(); c.translate(0, hy); paintModernBackHair(c, pal, o); c.restore(); }

  // ---------- legs: trousers + shoes
  for (const s of [-1, 1]) {
    const lift = s < 0 ? liftL : liftR;
    const fxp = s * ((burly ? 40 : 30) + stn * 70), fyp = -lift * 46;
    const hip: Pt = [s * WA * 0.5, hipY + 6], ank: Pt = [fxp, fyp - 30], knee: Pt = [lerp(hip[0], ank[0], 0.5) + s * lift * 14, lerp(hip[1], ank[1], 0.5) - lift * 26];
    const leg = tube([hip, knee, ank], burly ? [52, 42, 36] : fem ? [40, 31, 27] : [44, 35, 31]);
    c.save(); c.translate(fxp, fyp);
    const shoe = path([[s * -24, -30], ["q", s * 12, -40, s * 28, -14], ["q", s * 28, 3, s * 4, 3], ["q", s * -22, 3, s * -26, -8]]);
    paintShape(c, shoe, { base: pal.shoes, shade: "#0d0a09", hi: mixHex(pal.shoes, "#ffffff", 0.3), rim: pal.rim, rimW: 2, L, x0: -28, x1: 28, y0: -40, y1: 3, core: 0.4 });
    c.restore();
    paintShape(c, leg, { base: pants, shade: mixHex(pants, tint, 0.5), hi: mixHex(pants, "#ffffff", 0.22), rim: pal.rim, rimW: 4, L, ...bbox([hip, ank], 50), core: 0.55, tint, line: pal.line, lineW: 1.6 });
    c.save(); c.clip(leg);
    stroke(c, [hip[0] + s * 4, hip[1] + 30], [knee[0] + s * 2, knee[1]], [ank[0] + s * 2, ank[1]], 2.5, 1.5, rgba(mixHex(pants, "#ffffff", 0.3), 0.45)); // crease
    stroke(c, [knee[0] - s * 18, knee[1] - 10], [knee[0], knee[1] + 8], [knee[0] + s * 18, knee[1] - 4], 4, 1, rgba(tint, 0.4));
    const gh = c.createLinearGradient(0, ank[1] - 60, 0, ank[1] + 10); gh.addColorStop(0, rgba(tint, 0)); gh.addColorStop(1, rgba(tint, 0.4)); c.fillStyle = gh; c.fillRect(ank[0] - 60, ank[1] - 60, 120, 80);
    c.restore();
  }
  const pelvis = path([[-WA - 2, waistY - 4], [WA + 2, waistY - 4], [WA * 0.98, hipY + 30], ["q", 0, hipY + 70, -WA * 0.98, hipY + 30]]);
  paintShape(c, pelvis, { base: pants, shade: mixHex(pants, tint, 0.5), hi: mixHex(pants, "#ffffff", 0.2), rim: pal.rim, rimW: 4, L, x0: -WA, x1: WA, y0: waistY, y1: hipY + 60, core: 0.5, tint, line: pal.line, lineW: 1.6 });

  // ---------- torso: shirt (tucked) or the jacket over it
  const fl = jacketed ? 8 : 0;
  const body = path([
    [0, neckY], [-20, neckY], ["c", -46, neckY + 6, -SH + 20, shY - 4, -SH, shY + 22], ["c", -SH - 4, shY + 80, -SH + 16, -690 + drop, -WA - 4, -640 + drop],
    ["q", -WA + 2, waistY - 10, -WA - fl, hemY], ["q", 0, hemY + (jacketed ? 10 : 6), WA + fl, hemY], ["q", WA - 2, waistY - 10, WA + 4, -640 + drop],
    ["c", SH - 16, -690 + drop, SH + 4, shY + 80, SH, shY + 22], ["c", SH - 20, shY - 4, 46, neckY + 6, 20, neckY],
  ]);
  paintShape(c, body, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 7, L, x0: -SH - 4, x1: SH + 4, y0: neckY, y1: hemY, core: 0.6, tint, line: pal.line, lineW: 2 });
  c.save(); c.clip(body);
  const fd = rgba(pal.robeShade, 0.75), fh = rgba(pal.robeHi, 0.5);
  for (const s of [-1, 1]) { stroke(c, [s * 70, -760 + by], [s * 62, -680 + by], [s * 44, hemY - 10], 5, 1, fd); stroke(c, [s * 50, -790 + by], [s * 46, -720 + by], [s * 30, -640 + drop], 3, 0.6, fh); soft(c, rgba(tint, s === -L ? 0.55 : 0.28), s * (SH - 20), -650 + drop, 34, 150, 0, 0.5); }
  if (!jacketed) for (const s of [-1, 1]) stroke(c, [s * 20, waistY - 40], [s * 30, waistY - 14], [s * 46, waistY + 4], 4, 1, fd); // blousing at the tuck
  if (burly && !back) for (const s of [-1, 1]) soft(c, rgba(pal.robeHi, s === L ? 0.4 : 0.15), s * 52, -742 + by, 46, 34, 0, 0.5);
  c.restore();

  if (!back) {
    const vBot = out === "suit" ? -650 + by : -720 + by;
    if (out === "suit" || out === "jumpsuit") { // the opening shows the shirt (tee under a jumpsuit)
      const v = path([[-26, neckY + 2], [26, neckY + 2], [4, vBot], [-4, vBot]]);
      paintShape(c, v, { base: pal.inner, shade: mixHex(pal.inner, tint, 0.35), L, x0: -26, x1: 26, y0: neckY, y1: vBot, core: 0.35, occl: 0.5, occlH: 24, tint });
    }
    if (out === "suit" || o.tie) { // necktie
      const tb = out === "suit" ? vBot + 4 : waistY - 20;
      const tie = path([[-7, neckY + 12], [7, neckY + 12], [12, tb - 30], [0, tb], [-12, tb - 30]]);
      paintShape(c, tie, { base: pal.tie, shade: mixHex(pal.tie, tint, 0.5), hi: mixHex(pal.tie, "#ffffff", 0.3), L, x0: -12, x1: 12, y0: neckY, y1: tb, core: 0.4, tint, line: pal.line, lineW: 1.1 });
      const knot = path([[-10, neckY + 2], [10, neckY + 2], [7, neckY + 16], [-7, neckY + 16]]);
      paintShape(c, knot, { base: pal.tie, shade: mixHex(pal.tie, tint, 0.5), L, x0: -10, x1: 10, y0: neckY, y1: neckY + 16, core: 0.3, line: pal.line, lineW: 1 });
    }
    if (out === "suit") { // lapels, buttons
      for (const s of [-1, 1]) {
        stroke(c, [s * 30, neckY - 2], [s * 34, (neckY + vBot) / 2 + 10], [s * 3, vBot + 8], 20, 6, pal.trim);
        stroke(c, [s * 27, neckY], [s * 30, (neckY + vBot) / 2 + 8], [s * 4, vBot + 6], 2, 1, rgba(pal.robeHi, 0.6));
        for (const s2 of [-1, 1]) stroke(c, [s * 18 + s2, neckY - 4], [s * 12, neckY + 6], [s * 6, neckY + 22], 7, 3, pal.inner); // shirt collar points
      }
      stroke(c, [-2, vBot], [-3, lerp(vBot, hemY, 0.5)], [-6, hemY + 4], 2, 2, rgba(pal.line, 0.6));
      for (const y of [-605, -548]) { c.fillStyle = mixHex(pal.robe, "#000000", 0.5); c.beginPath(); c.arc(4, y + drop, 5, 0, TAU); c.fill(); }
      for (const s of [-1, 1]) stroke(c, [s * 30, -520 + drop], [s * 52, -522 + drop], [s * 72, -518 + drop], 3, 3, rgba(pal.robeShade, 0.9)); // pocket flaps
    } else if (out === "shirt") { // collar, placket, buttons, belt
      for (const s of [-1, 1]) {
        const col = path([[s * 2, neckY + 18], [s * 26, neckY - 6], [s * 30, neckY + 8], [s * 18, neckY + 30]]);
        paintShape(c, col, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, L, x0: -30, x1: 30, y0: neckY - 6, y1: neckY + 30, core: 0.3, line: pal.line, lineW: 1.2 });
      }
      stroke(c, [2, neckY + 24], [3, (neckY + waistY) / 2], [2, waistY], 2, 2, rgba(pal.robeShade, 0.8));
      if (!o.tie) for (let y = neckY + 60; y < waistY - 10; y += 52) { c.fillStyle = mixHex(pal.robe, "#ffffff", 0.5); c.beginPath(); c.arc(8, y, 3.5, 0, TAU); c.fill(); }
      const belt = path([[-WA - 2, waistY - 8], [WA + 2, waistY - 8], [WA + 2, waistY + 14], [-WA - 2, waistY + 14]]);
      paintShape(c, belt, { base: "#2a201c", shade: "#0e0a08", hi: "#5a4a40", L, x0: -WA, x1: WA, y0: waistY - 8, y1: waistY + 14, core: 0.3, line: pal.line, lineW: 1 });
      c.fillStyle = "#c8b080"; c.fillRect(-10, waistY - 6, 20, 18);
    } else if (out === "jacket") { // collar band, zip, ribbed hem, chest text
      stroke(c, [-34, neckY + 4], [0, neckY + 20], [34, neckY + 4], 16, 16, mixHex(pal.robe, "#000000", 0.3));
      stroke(c, [0, neckY + 14], [1, (neckY + hemY) / 2], [0, hemY], 3, 3, rgba("#0a0a0a", 0.6));
      stroke(c, [-WA - 6, hemY - 10], [0, hemY], [WA + 6, hemY - 10], 18, 18, mixHex(pal.robe, "#000000", 0.35));
      if (o.badge) {
        c.save(); c.translate(-L * 30, -712 + by); c.font = "700 28px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#e8c84a"; c.fillText(o.badge, 0, 0); c.restore();
      }
    } else if (out === "hoodie") { // the hood bunched round the neck, drawstrings, kangaroo pocket, ribbed hem
      const hd = mixHex(pal.robe, "#000000", 0.18);
      const hood = path([[-58, neckY + 26], ["c", -70, neckY - 10, -40, neckY - 34, 0, neckY - 30], ["c", 40, neckY - 34, 70, neckY - 10, 58, neckY + 26], ["c", 30, neckY + 6, -30, neckY + 6, -58, neckY + 26]]);
      paintShape(c, hood, { base: hd, shade: mixHex(hd, tint, 0.5), hi: pal.robeHi, rim: pal.rim, rimW: 4, L, x0: -70, x1: 70, y0: neckY - 34, y1: neckY + 26, core: 0.5, tint, line: pal.line, lineW: 1.6 });
      for (const s of [-1, 1]) { stroke(c, [s * 14, neckY + 16], [s * 16, neckY + 60], [s * 12, neckY + 104], 3, 3, "#e8e4dc"); c.fillStyle = "#c8c0b0"; c.beginPath(); c.arc(s * 12, neckY + 108, 5, 0, TAU); c.fill(); }
      const pk2 = path([[-WA + 6, hemY - 120], [WA - 6, hemY - 120], [WA + 4, hemY - 24], [-WA - 4, hemY - 24]]);
      c.strokeStyle = rgba(pal.robeShade, 0.95); c.lineWidth = 3; c.stroke(pk2);
      stroke(c, [-WA - 6, hemY - 10], [0, hemY], [WA + 6, hemY - 10], 18, 18, mixHex(pal.robe, "#000000", 0.3));
    } else if (out === "jumpsuit") {
      const pk = path([[-L * 30 - 34, -760 + by], [-L * 30 + 24, -760 + by], [-L * 30 + 24, -700 + by], [-L * 30 - 34, -700 + by]]);
      c.strokeStyle = rgba(pal.robeShade, 0.9); c.lineWidth = 2.5; c.stroke(pk);
      stroke(c, [0, vBot], [1, -600 + drop], [0, hipY + 40], 2, 2, rgba(pal.robeShade, 0.8));
      if (o.badge) { c.save(); c.font = "700 26px Arial, sans-serif"; c.textAlign = "center"; c.fillStyle = rgba("#1a1010", 0.75); c.fillText(o.badge, -L * 30 - 5, -720 + by); c.restore(); }
    }
  } else if (out === "hoodie") { // the hood lying on the back
    const hd = mixHex(pal.robe, "#000000", 0.15);
    const hood = path([[-62, neckY - 20], ["c", -70, neckY + 60, -40, neckY + 120, 0, neckY + 126], ["c", 40, neckY + 120, 70, neckY + 60, 62, neckY - 20], ["c", 30, neckY - 30, -30, neckY - 30, -62, neckY - 20]]);
    paintShape(c, hood, { base: hd, shade: mixHex(hd, tint, 0.5), hi: pal.robeHi, rim: pal.rim, rimW: 4, L, x0: -70, x1: 70, y0: neckY - 30, y1: neckY + 126, core: 0.5, tint, line: pal.line, lineW: 1.6 });
  } else if (out === "jacket" && o.badge) { // big letters across the back
    c.save(); c.font = "700 92px Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#e8c84a"; c.fillText(o.badge, 0, -700 + by); c.restore();
  }

  // ---------- arms
  const armOrder: number[] = o.front === -1 ? [1, -1] : [-1, 1];
  for (const s of armOrder) {
    const [a, b] = (s < 0 ? o.armL : o.armR) ?? [0.06, -0.1];
    paintModernArm(c, pal, o, [s * (SH - 34), shY + 36], a, b, s, ((s < 0 ? o.handL : o.handR) ?? "relax") as "relax", s === L || Math.abs(a + b) > 1.2);
  }

  // ---------- neck + head
  const nw = burly ? 25 : fem ? 11 : 13;
  const neck = path([[-nw, hy + 40], ["c", -nw, hy + 70, -nw - 2, neckY - 6, -nw - 6, neckY + 4], [nw + 6, neckY + 4], ["c", nw + 2, neckY - 6, nw, hy + 70, nw, hy + 40]]);
  const skinT = mixHex(pal.skinShade, tint, 0.25);
  paintShape(c, neck, { base: pal.skin, shade: pal.skinShade, L, x0: -nw - 8, x1: nw + 8, y0: hy + 40, y1: neckY + 4, core: 0.65, tint: skinT, occl: back ? 0.2 : 0.8, occlH: 34 });
  if (out === "shirt" && !back) for (const s of [-1, 1]) { const col = path([[s * 2, neckY + 18], [s * 26, neckY - 6], [s * 30, neckY + 8], [s * 18, neckY + 30]]); paintShape(c, col, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, L, x0: -30, x1: 30, y0: neckY - 6, y1: neckY + 30, core: 0.3, line: pal.line, lineW: 1.2 }); }
  const hs = o.headScale ?? 1;
  c.save(); c.translate(0, hy + 60); c.scale(hs, hs); c.translate(0, -60);
  if (back) { // back of a modern head: just the hair mass over the skull
    const hb = path([[-50, -2], ["c", -58, -70, -30, -92, 0, -92], ["c", 30, -92, 58, -70, 50, -2], ["c", 44, 26, 30, 44, 0, 48], ["c", -30, 44, -44, 26, -50, -2]]);
    hairShape(c, pal, hb, L, [-58, 58, -92, 48]);
  } else paintHead(c, pal, o);
  c.restore();

  // ---------- grain + feet tint
  c.save(); c.globalCompositeOperation = "source-atop";
  { const m = c.getTransform(), pts = [[-320, -1180], [320, -1180], [-320, 20], [320, 20]].map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.07; c.fillStyle = grain(c);
    c.fillRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); c.restore(); }
  const gb = c.createLinearGradient(0, -300, 0, 0); gb.addColorStop(0, rgba(tint, 0)); gb.addColorStop(1, rgba(tint, 0.3));
  c.fillStyle = gb; c.fillRect(-400, -300, 800, 310);
  c.restore();
};

/** the modern torso + pelvis in a side view (called by paintFigureSide inside its lean transform) */
export const paintModernTorsoSide = (c: C, pal: Palette, o: FigOpts, Y: (v: number) => number, hipY: number, bw: number, L: number) => {
  const out = o.outfit!, tint = pal.shadowTint, burly = o.build === "burly", bust = o.fem ? 6 : 0, belly = burly ? 12 : 0;
  const pants = out === "jumpsuit" ? pal.robe : pal.pants ?? "#3a3a44";
  const neckY = Y(-842), shY = Y(-806), waistY = Y(-585);
  const pel = path([[-44 * bw, waistY - 4], [40 * bw + belly, waistY - 4], [42 * bw, hipY + 50], ["q", 0, hipY + 70, -46 * bw, hipY + 50]]);
  paintShape(c, pel, { base: pants, shade: mixHex(pants, tint, 0.5), hi: mixHex(pants, "#ffffff", 0.2), rim: pal.rim, rimW: 4, L, x0: -46 * bw, x1: 42 * bw, y0: waistY, y1: hipY + 60, core: 0.5, tint, line: pal.line, lineW: 1.6 });
  const jacketed = out === "suit" || out === "jacket" || out === "hoodie";
  const hem = out === "suit" ? Y(-430) : out === "jacket" || out === "hoodie" ? Y(-468) : out === "jumpsuit" ? hipY + 40 : waistY + 8;
  const torso = path([[-16, neckY], ["c", -34, neckY + 6, -46 * bw, shY, -48 * bw, shY + 40], ["c", -54 * bw, Y(-700), -48 * bw, Y(-640), -44 * bw, waistY],
    ["q", -48 * bw - (jacketed ? 6 : 0), lerp(waistY, hem, 0.6), -50 * bw - (jacketed ? 6 : 0), hem], ["q", 0, hem + 8, 46 * bw + belly + (jacketed ? 8 : 0), hem],
    ["q", 44 * bw + belly, lerp(waistY, hem, 0.4), 40 * bw + belly, waistY], ["c", 44 * bw + belly, Y(-640), 50 * bw + bust, Y(-700), 46 * bw + bust, Y(-745)], ["c", 42 * bw, Y(-792), 28, neckY + 10, 16, neckY + 2]]);
  paintShape(c, torso, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 7, L, x0: -54 * bw, x1: 50 * bw, y0: neckY, y1: hem, core: 0.55, tint, line: pal.line, lineW: 2 });
  c.save(); c.clip(torso);
  const fd = rgba(pal.robeShade, 0.8);
  stroke(c, [-30 * bw, shY + 40], [-10, Y(-700)], [-20 * bw, hem], 5, 1, fd);
  stroke(c, [20 * bw, Y(-760)], [30 * bw, Y(-680)], [26 * bw, hem], 4, 1, fd);
  soft(c, rgba(tint, 0.4), 0, shY + 70, 40, 60);
  c.restore();
  if (out === "suit") {
    stroke(c, [8, neckY + 2], [30, Y(-790)], [44 * bw + bust, Y(-690)], 12, 8, pal.inner);
    stroke(c, [38 * bw + bust, Y(-790)], [48 * bw + bust, Y(-720)], [46 * bw + belly, Y(-640)], 9, 6, pal.tie);
    stroke(c, [-6, neckY + 2], [22, Y(-780)], [40 * bw + bust, Y(-660)], 13, 6, pal.trim);
  } else if (out === "shirt") {
    stroke(c, [-10, neckY + 2], [12, neckY + 6], [30, neckY + 18], 10, 6, pal.robeHi);
    if (o.tie) stroke(c, [38 * bw + bust, Y(-800)], [48 * bw + bust, Y(-720)], [44 * bw + belly, Y(-610)], 9, 6, pal.tie);
    const belt = path([[-44 * bw, waistY - 6], [41 * bw + belly, waistY - 6], [41 * bw + belly, waistY + 14], [-44 * bw, waistY + 14]]);
    paintShape(c, belt, { base: "#2a201c", shade: "#0e0a08", hi: "#5a4a40", L, x0: -44 * bw, x1: 42 * bw, y0: waistY - 6, y1: waistY + 14, core: 0.3, line: pal.line, lineW: 1 });
  } else if (out === "jacket" || out === "hoodie") {
    stroke(c, [-18, neckY], [8, neckY + 12], [30, neckY + 4], 16, 14, mixHex(pal.robe, "#000000", 0.3));
    if (out === "hoodie") stroke(c, [-40 * bw, neckY - 6], [-56 * bw, neckY + 50], [-36 * bw, neckY + 110], 30, 18, mixHex(pal.robe, "#000000", 0.18)); // hood on the back
    stroke(c, [-50 * bw, hem - 10], [0, hem], [46 * bw, hem - 10], 18, 18, mixHex(pal.robe, "#000000", 0.35));
  }
};
