// Painted inserts and small street props for the "painted" style:
//  - paintGripInsert: a full-frame close-up of a hand settling on a sword hilt worn through the sash (approach, the
//    fingers wrap, then a squeeze), drawn on 1080x1920 canvas coordinates
//  - paintBanner (a cloth shop banner on a pole), paintJars (a cluster of glazed pottery jars)
import { Palette, paintShape, path, stroke, soft, blur, rgba, mixHex, grain } from "./figure";

type C = CanvasRenderingContext2D;
type Pt = [number, number];
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };

/** frame-local progress: approach 0..1, wrap 0..1, squeeze 0..1 */
export const paintGripInsert = (c: C, pal: Palette, o: { approach: number; wrap: number; squeeze: number; t: number }) => {
  const W = 1080, H = 1920, L = -1, tint = pal.shadowTint;
  // --- robe fabric filling the frame (key light from the left)
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, mixHex(pal.robe, pal.robeHi, 0.45)); g.addColorStop(0.5, pal.robe); g.addColorStop(1, mixHex(pal.robeShade, tint, 0.2));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, w] of [[120, 26], [330, 18], [520, 30], [760, 22], [960, 28]]) { // long vertical folds
    stroke(c, [x, -40], [x + 40, 700], [x - 20, 1960], w, w * 0.6, rgba(pal.robeShade, 0.55));
    stroke(c, [x + w + 8, -40], [x + 52 + w, 700], [x + w - 6, 1960], w * 0.35, w * 0.2, rgba(pal.robeHi, 0.45));
  }
  // the body is a cylinder: the cloth turns away into shadow on the right, a soft bounce on the far left
  const gc = c.createLinearGradient(0, 0, W, 0);
  gc.addColorStop(0, rgba(tint, 0.12)); gc.addColorStop(0.18, rgba(tint, 0)); gc.addColorStop(0.62, rgba(tint, 0)); gc.addColorStop(1, rgba(tint, 0.5));
  c.fillStyle = gc; c.fillRect(0, 0, W, H);
  // the sword + hand group is drawn large and centred: local (600, 930) -> frame (540, 1100), x1.55
  c.save(); c.translate(540, 1100); c.scale(1.55, 1.55); c.translate(-600, -930);
  // --- sword axis: guard G, direction towards the pommel
  const G: Pt = [600, 930], ang = -62 * Math.PI / 180, dir: Pt = [Math.cos(ang), Math.sin(ang)];
  const rot = ang + Math.PI / 2; // local frame: -y runs to the pommel, +x ~ screen right
  // scabbard (behind the sash)
  c.save(); c.translate(G[0], G[1]); c.rotate(rot);
  const sc = path([[-34, 20], [34, 20], [30, 1400], [-30, 1400]]);
  paintShape(c, sc, { base: "#3c2a22", shade: "#140c0a", hi: "#86624a", rim: pal.rim, rimW: 6, L, x0: -34, x1: 34, y0: 20, y1: 1400, core: 0.45, line: pal.line, lineW: 2 });
  for (const yy of [40, 520]) { const fb = path([[-37, yy], [37, yy], [36, yy + 46], [-36, yy + 46]]); paintShape(c, fb, { base: "#c99a4a", shade: "#6e4a1e", hi: "#f6dc94", rim: "#fff0c0", rimW: 4, L, x0: -37, x1: 37, y0: yy, y1: yy + 46, core: 0.4, line: pal.line, lineW: 1.6 }); }
  c.restore();
  // --- sash: two wraps of woven cloth round the waist, the scabbard thrust under them (the cloth bunches there)
  const sy = (x: number) => 1085 - 0.06 * (x - 600);
  const band = (y0: number, y1: number, tilt: number, sag: number) => path([[-400, sy(-400) + y0 - tilt * 1000], ["q", 600, sy(600) + y0 + sag, 1600, sy(1600) + y0 + tilt * 1000],
    [1600, sy(1600) + y1 + tilt * 1000], ["q", 600, sy(600) + y1 + sag, -400, sy(-400) + y1 - tilt * 1000]]);
  const fillBand = (p: Path2D, y0: number, y1: number, k: number, tilt: number, sag: number) => {
    const gb = c.createLinearGradient(0, sy(600) + y0, 0, sy(600) + y1);
    gb.addColorStop(0, mixHex(pal.sash, "#fff6e0", 0.45 * k)); gb.addColorStop(0.3, mixHex(pal.sash, tint, 0.08 / k)); gb.addColorStop(1, mixHex(pal.sash, tint, 0.55));
    c.fillStyle = gb; c.fill(p);
    c.save(); c.clip(p);
    c.globalAlpha = 0.09; c.strokeStyle = "#3a2a18"; c.lineWidth = 1.4; // woven texture
    for (let x = -400; x < 1600; x += 9) { c.beginPath(); c.moveTo(x, sy(600) + y0 - 60); c.lineTo(x + 120, sy(600) + y1 + 60); c.stroke(); }
    c.globalAlpha = 0.06; c.strokeStyle = "#fff6e0";
    for (let x = -400; x < 1600; x += 13) { c.beginPath(); c.moveTo(x + 120, sy(600) + y0 - 60); c.lineTo(x, sy(600) + y1 + 60); c.stroke(); }
    c.globalAlpha = 1;
    // bunching where the scabbard passes under: curved wrinkles fanning out from it, a lifted ridge above
    for (const [dx, k2] of [[-150, 0.7], [-90, 1], [-30, 1], [40, 0.8], [110, 0.6]] as const) {
      const x0 = 520 + dx;
      stroke(c, [x0 - 30, sy(x0) + y0 + 8], [x0 + dx * 0.25, sy(x0) + (y0 + y1) / 2], [x0 + 30 + dx * 0.4, sy(x0) + y1 - 8], 9 * k2, 2, rgba(mixHex(pal.sash, tint, 0.7), 0.5));
      stroke(c, [x0 - 18, sy(x0) + y0 + 10], [x0 + 12 + dx * 0.25, sy(x0) + (y0 + y1) / 2 - 4], [x0 + 42 + dx * 0.4, sy(x0) + y1 - 14], 4 * k2, 1, rgba("#fff6e0", 0.4));
    }
    soft(c, rgba("#fff6e0", 0.35), 520, sy(520) + y0 + 18, 120, 10); // the top edge catching the light
    c.restore();
    stroke(c, [-400, sy(-400) + y0 - tilt * 1000 + 3], [600, sy(600) + y0 + sag + 3], [1600, sy(1600) + y0 + tilt * 1000 + 3], 3, 3, rgba("#fff6e0", 0.55)); // rolled lip
    c.strokeStyle = pal.line; c.lineWidth = 2.4; c.stroke(p);
  };
  const lower = band(-10, 104, 0, 10), upper = band(-104, 24, 0.012, -14);
  fillBand(lower, -10, 104, 0.8, 0, 10);
  c.save(); c.clip(lower); soft(c, rgba(tint, 0.6), 600, sy(600) + 34, 1100, 16); c.restore(); // the upper wrap's shadow
  fillBand(upper, -104, 24, 1, 0.012, -14);
  c.save(); c.clip(upper); soft(c, rgba(tint, 0.5), 640, sy(640) - 96, 260, 22); c.restore(); // the hilt's occlusion on the top
  // the knot and ties at the side
  const knot = path([[160, sy(160) - 70], ["c", 120, sy(160) - 40, 130, sy(160) + 60, 190, sy(160) + 70], ["c", 260, sy(160) + 60, 270, sy(160) - 40, 230, sy(160) - 70], ["q", 196, sy(160) - 84, 160, sy(160) - 70]]);
  paintShape(c, knot, { base: pal.sash, shade: mixHex(pal.sash, tint, 0.55), hi: mixHex(pal.sash, "#fff6e0", 0.45), rim: pal.rim, rimW: 6, L, x0: 125, x1: 270, y0: sy(160) - 84, y1: sy(160) + 70, core: 0.5, tint, line: pal.line, lineW: 2.2 });
  stroke(c, [180, sy(180) + 60], [150, 1300], [190, 1720], 40, 22, mixHex(pal.sash, tint, 0.3));
  stroke(c, [215, sy(215) + 60], [250, 1320], [236, 1720], 34, 18, pal.sash);
  stroke(c, [222, sy(222) + 70], [256, 1330], [242, 1700], 6, 3, rgba("#fff6e0", 0.45));
  // cast shadow of the sword on the robe/sash (light from the left -> falls right)
  c.save(); blur(c, 14); c.fillStyle = rgba(tint, 0.35); c.translate(G[0] + 40, G[1] + 10); c.rotate(rot); c.fillRect(-30, -470, 60, 480); c.restore();

  { // tassel cord from the pommel, hanging behind the hand
    const tas = Math.sin(o.t * 2.1) * 6;
    c.save(); c.translate(G[0], G[1]); c.rotate(rot);
    stroke(c, [0, -500], [40 + tas, -380], [70 + tas * 1.6, -240], 10, 6, "#9a2a22");
    stroke(c, [70 + tas * 1.6, -250], [76 + tas * 2, -200], [80 + tas * 2.2, -150], 22, 8, "#b8382c");
    c.restore();
  }
  // --- the hand: sleeve from the right edge, palm behind the grip, fingers wrap the front, thumb on top
  const ap = ease(o.approach), wr = ease(o.wrap), sq = ease(o.squeeze);
  const shake = sq * Math.sin(o.t * 50) * 1.2;
  const off: Pt = [(1 - ap) * 340 + shake, (1 - ap) * 120];
  c.save(); c.translate(G[0], G[1]); c.rotate(rot);
  // palm (behind the grip)
  c.save(); c.translate(off[0] * Math.cos(-rot) - off[1] * Math.sin(-rot), off[0] * Math.sin(-rot) + off[1] * Math.cos(-rot));
  const skinT = mixHex(pal.skinShade, tint, 0.25);
  const sp = { base: pal.skin, shade: pal.skinShade, hi: mixHex(pal.skin, "#fff4e6", 0.4), rim: pal.rim, rimW: 6, L, core: 0.55, tint: skinT, line: pal.line, lineW: 2.2 };
  const palm = path([[20, -350], ["c", 120, -372, 230, -330, 250, -250], ["c", 262, -190, 240, -140, 200, -120], ["c", 140, -100, 60, -112, 20, -130]]);
  paintShape(c, palm, { ...sp, x0: 20, x1: 262, y0: -372, y1: -100 });
  c.save(); c.clip(palm); stroke(c, [120, -330], [170, -250], [150, -140], 6, 2, rgba(skinT, 0.5)); stroke(c, [60, -340], [100, -300], [90, -250], 4, 1, rgba(pal.skinShade, 0.4)); c.restore();
  c.restore();
  // sleeve + cuff (comes in from the right edge)
  c.save(); c.translate(off[0] * Math.cos(-rot) - off[1] * Math.sin(-rot), off[0] * Math.sin(-rot) + off[1] * Math.cos(-rot));
  const sl = path([[220, -360], ["c", 400, -400, 700, -360, 900, -300], [900, 40], ["c", 700, -40, 420, -60, 230, -100], ["q", 260, -230, 220, -360]]);
  paintShape(c, sl, { base: pal.robe, shade: pal.robeShade, hi: pal.robeHi, rim: pal.rim, rimW: 8, L, x0: 220, x1: 900, y0: -400, y1: 40, core: 0.55, tint, line: pal.line, lineW: 2.4 });
  c.save(); c.clip(sl); stroke(c, [300, -300], [520, -240], [860, -230], 14, 6, rgba(pal.robeShade, 0.6)); stroke(c, [320, -160], [560, -120], [880, -60], 10, 4, rgba(pal.robeShade, 0.5)); c.restore();
  stroke(c, [228, -350], [250, -230], [236, -110], 16, 16, pal.inner);
  c.restore();
  c.restore();

  // --- grip, guard, pommel, tassel (in front of the palm)
  c.save(); c.translate(G[0], G[1]); c.rotate(rot);
  const grip = path([[-31, -22], [31, -22], [28, -462], [-28, -462]]);
  paintShape(c, grip, { base: "#2e2420", shade: "#0e0a09", hi: "#6a564a", rim: pal.rim, rimW: 5, L, x0: -31, x1: 31, y0: -462, y1: -22, core: 0.5, line: pal.line, lineW: 2 });
  c.save(); c.clip(grip); c.lineWidth = 7; // cord wrap: crossing diamonds
  for (let y = -30; y > -480; y -= 34) {
    c.strokeStyle = "rgba(120,96,80,0.6)"; c.beginPath(); c.moveTo(-31, y); c.lineTo(31, y - 30); c.stroke();
    c.strokeStyle = "rgba(10,6,5,0.55)"; c.beginPath(); c.moveTo(31, y); c.lineTo(-31, y - 30); c.stroke();
  }
  c.restore();
  const guard = path([[-74, -6], ["q", -40, -34, 0, -30], ["q", 40, -34, 74, -6], ["q", 40, 16, 0, 12], ["q", -40, 16, -74, -6]]);
  paintShape(c, guard, { base: "#c99a4a", shade: "#6a4418", hi: "#ffe6a0", rim: "#fff2c4", rimW: 5, L, x0: -74, x1: 74, y0: -34, y1: 16, core: 0.45, line: pal.line, lineW: 2 });
  const pom = path([[-36, -462], ["c", -44, -510, 44, -510, 36, -462], ["q", 0, -452, -36, -462]]);
  paintShape(c, pom, { base: "#c99a4a", shade: "#6a4418", hi: "#ffe6a0", rim: "#fff2c4", rimW: 5, L, x0: -40, x1: 40, y0: -500, y1: -455, core: 0.45, line: pal.line, lineW: 2 });
  c.save(); c.clip(pom); soft(c, "rgba(255,250,220,0.9)", -14, -488, 10, 5); c.restore();
  c.save(); c.clip(guard); soft(c, "rgba(255,250,220,0.9)", -40, -16, 16, 4); c.restore();
  c.restore();

  // --- fingers over the front of the grip + thumb (move with the hand; curl in with `wrap`)
  c.save(); c.translate(G[0], G[1]); c.rotate(rot);
  c.translate(off[0] * Math.cos(-rot) - off[1] * Math.sin(-rot), off[0] * Math.sin(-rot) + off[1] * Math.cos(-rot));
  const press = sq * 4;
  for (let i = 0; i < 4; i++) {
    const y = -318 + i * 52 + (i === 3 ? -6 : 0), w = i === 3 ? 19 : 23, len = lerp(0.35, 1, wr) * (i === 3 ? 0.86 : 1);
    const p0: Pt = [44, y], p1: Pt = [lerp(60, -4, len) - press, y + 4], p2: Pt = [lerp(70, -44, len) - press, y + lerp(-10, 14, wr)];
    const fg = new Path2D(); // finger as a fat stroke outline
    const pts: Pt[] = [p0, p1, p2];
    c.save();
    c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = pal.line; c.lineWidth = w * 2 + 4.4; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); c.stroke();
    const gf = c.createLinearGradient(0, y - w, 0, y + w); gf.addColorStop(0, mixHex(pal.skin, "#fff4e6", 0.35 + sq * 0.15)); gf.addColorStop(0.55, pal.skin); gf.addColorStop(1, skinT);
    c.strokeStyle = gf; c.lineWidth = w * 2; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); c.stroke();
    c.restore();
    void fg;
    // knuckle crease + nail at the tip, and the dark gap between fingers
    stroke(c, [lerp(p0[0], p1[0], 0.6), y - w * 0.7], [lerp(p0[0], p1[0], 0.62) - 4, y], [lerp(p0[0], p1[0], 0.6), y + w * 0.7], 1.2, 1.2, rgba(pal.line, 0.45));
    if (wr > 0.5) { c.fillStyle = rgba(mixHex(pal.skin, "#ffffff", 0.3), 0.8); c.beginPath(); c.ellipse(p2[0] + 6, p2[1] + 2, 7, 9, 0, 0, Math.PI * 2); c.fill(); }
    stroke(c, [44, y + w], [lerp(44, p2[0], 0.5), y + w + 2], [p2[0] + 6, p2[1] + w * 0.8], 2.4, 0.6, rgba(tint, 0.6));
  }
  // thumb wraps over the index from the pommel side
  const th = { a: [150, -360] as Pt, b: [lerp(110, 40, wr), -380] as Pt, c: [lerp(90, -10, wr) - press, lerp(-400, -352, wr)] as Pt };
  c.lineCap = "round"; c.strokeStyle = pal.line; c.lineWidth = 50; c.beginPath(); c.moveTo(th.a[0], th.a[1]); c.quadraticCurveTo(th.b[0], th.b[1], th.c[0], th.c[1]); c.stroke();
  const gt = c.createLinearGradient(0, -400, 0, -330); gt.addColorStop(0, mixHex(pal.skin, "#fff4e6", 0.45)); gt.addColorStop(1, pal.skin);
  c.strokeStyle = gt; c.lineWidth = 45.6; c.beginPath(); c.moveTo(th.a[0], th.a[1]); c.quadraticCurveTo(th.b[0], th.b[1], th.c[0], th.c[1]); c.stroke();
  c.fillStyle = rgba(mixHex(pal.skin, "#ffffff", 0.35), 0.85); c.beginPath(); c.ellipse(th.c[0] - 4, th.c[1] - 6, 10, 13, 0.5, 0, Math.PI * 2); c.fill();
  // tendons / knuckle whitening on the squeeze
  if (sq > 0.05) for (let i = 0; i < 4; i++) soft(c, rgba("#fff4ea", 0.4 * sq), 58, -318 + i * 52, 12, 10);
  c.restore();

  c.restore(); // end of the sword + hand group
  // grain + vignette
  c.save(); c.globalAlpha = 0.06; c.fillStyle = grain(c); c.fillRect(0, 0, W, H); c.restore();
  const vg = c.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.75);
  vg.addColorStop(0, "rgba(30,15,30,0)"); vg.addColorStop(1, "rgba(30,15,30,0.5)"); c.fillStyle = vg; c.fillRect(0, 0, W, H);
};

/** a cloth shop banner hanging from a pole (x, top) with height h; sways with t */
export const paintBanner = (c: C, x: number, top: number, h: number, col: string, t: number) => {
  const sw = Math.sin(t * 1.3 + x) * 0.04;
  stroke(c, [x, top - 30], [x + 1, top + h * 0.8], [x, top + h * 1.6], 9, 9, "#3a2418");
  const w = h * 0.36, bx = x + 8;
  const b = path([[bx, top], [bx + w, top], ["q", bx + w + h * sw * 3, top + h * 0.5, bx + w + h * sw * 6, top + h], ["q", bx + w * 0.5 + h * sw * 4, top + h - 26, bx + h * sw * 3, top + h], ["q", bx + h * sw * 1.5, top + h * 0.5, bx, top]]);
  paintShape(c, b, { base: col, shade: mixHex(col, "#2a1a30", 0.5), hi: mixHex(col, "#ffe8c8", 0.35), rim: "#ffcf96", rimW: 5, L: -1, x0: bx, x1: bx + w, y0: top, y1: top + h, core: 0.45, line: "#3a2418", lineW: 2 });
  c.save(); c.clip(b); for (const k of [0.3, 0.62]) stroke(c, [bx + w * k, top], [bx + w * k + h * sw * 3, top + h * 0.5], [bx + w * k + h * sw * 5, top + h], 6, 3, rgba("#2a1a30", 0.3)); c.restore();
  stroke(c, [bx - 4, top + 2], [bx + w / 2, top - 6], [bx + w + 4, top + 2], 8, 8, "#3a2418");
};

/** glazed pottery jars on the ground at (x, base) */
export const paintJars = (c: C, x: number, base: number, k = 1) => {
  for (const [dx, h, col] of [[0, 120, "#5a3a2a"], [80, 90, "#7a4a2c"], [-60, 70, "#4a3a34"]] as const) {
    const hx = x + dx * k, hh = h * k, w = hh * 0.42;
    const j = path([[hx - w * 0.45, base - hh], ["c", hx - w * 1.3, base - hh * 0.85, hx - w * 1.2, base - hh * 0.1, hx - w * 0.6, base], [hx + w * 0.6, base], ["c", hx + w * 1.2, base - hh * 0.1, hx + w * 1.3, base - hh * 0.85, hx + w * 0.45, base - hh]]);
    paintShape(c, j, { base: col, shade: "#1a1012", hi: mixHex(col, "#ffd8a8", 0.4), rim: "#ffcf96", rimW: 4, L: -1, x0: hx - w * 1.3, x1: hx + w * 1.3, y0: base - hh, y1: base, core: 0.55, line: "#3a2418", lineW: 1.6 });
    c.save(); c.clip(j); soft(c, "rgba(255,240,210,0.55)", hx - w * 0.6, base - hh * 0.6, w * 0.16, hh * 0.18); c.restore();
  }
};
