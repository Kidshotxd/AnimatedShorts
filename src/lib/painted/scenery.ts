// Painted scenery for the "painted" style: dusk sky with a sun glow, hazy far city wall + tower, a timber market house
// with a tiled roof and a striped awning, a dirt street. Each draws into its own layer canvas (static layers are
// cached by the caller); same shading vocabulary as figure.ts (gradients, soft blobs, thin warm line, grain).
type C = CanvasRenderingContext2D;
const zoom = (c: C) => { const m = c.getTransform(); return Math.hypot(m.a, m.b); };
const blur = (c: C, u: number) => { c.filter = `blur(${Math.max(0.3, u * zoom(c)).toFixed(2)}px)`; };
const rgba = (h: string, a: number) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export const LINE = "#3a2418";

/** dusk sky, full canvas: deep violet top -> peach -> gold at the horizon, a sun glow at (sx, sy), soft cloud streaks */
export const paintSky = (c: C, W: number, H: number, horizon: number, sx: number) => {
  const g = c.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, "#4f4f86"); g.addColorStop(0.45, "#a2829c"); g.addColorStop(0.78, "#e8a882"); g.addColorStop(1, "#f6cf96");
  c.fillStyle = g; c.fillRect(0, 0, W, horizon + 4);
  const gl = c.createRadialGradient(sx, horizon - 10, 10, sx, horizon - 10, W * 0.7);
  gl.addColorStop(0, "rgba(255,236,190,0.95)"); gl.addColorStop(0.18, "rgba(255,206,150,0.55)"); gl.addColorStop(1, "rgba(255,190,140,0)");
  c.fillStyle = gl; c.fillRect(0, 0, W, horizon + 4);
  seed = 11;
  for (let i = 0; i < 7; i++) {
    const y = horizon * (0.12 + rnd() * 0.6), x = rnd() * W, w = 200 + rnd() * 380;
    blur(c, 10); c.fillStyle = `rgba(255,${200 + Math.round(rnd() * 30)},${170 + Math.round(rnd() * 30)},${0.25 + rnd() * 0.25})`;
    c.beginPath(); c.ellipse(x, y, w, 9 + rnd() * 8, 0, 0, Math.PI * 2); c.fill(); c.filter = "none";
  }
};

/** far city wall with crenellations and a gate tower, flattened by haze */
export const paintFarWall = (c: C, W: number, horizon: number) => {
  const top = horizon - 70;
  const g = c.createLinearGradient(0, top, 0, horizon + 20);
  g.addColorStop(0, "#b48a7e"); g.addColorStop(1, "#c99a82");
  c.fillStyle = g; c.fillRect(-20, top, W + 40, 90);
  c.fillStyle = "#b48a7e";
  for (let x = -20; x < W + 20; x += 34) c.fillRect(x, top - 12, 20, 13);
  // gate tower
  const tx = W * 0.72;
  c.fillStyle = "#a97f75"; c.fillRect(tx - 70, top - 70, 140, 80);
  c.fillStyle = "#8e6a6a";
  c.beginPath(); c.moveTo(tx - 105, top - 64); c.quadraticCurveTo(tx, top - 92, tx + 105, top - 64); c.lineTo(tx + 80, top - 82); c.quadraticCurveTo(tx, top - 112, tx - 80, top - 82); c.closePath(); c.fill();
  c.fillRect(tx - 55, top - 130, 110, 50);
  c.beginPath(); c.moveTo(tx - 85, top - 124); c.quadraticCurveTo(tx, top - 150, tx + 85, top - 124); c.lineTo(tx + 60, top - 140); c.quadraticCurveTo(tx, top - 168, tx - 60, top - 140); c.closePath(); c.fill();
  // haze over everything far
  const hz = c.createLinearGradient(0, top - 170, 0, horizon + 20);
  hz.addColorStop(0, "rgba(246,200,160,0.15)"); hz.addColorStop(1, "rgba(246,206,160,0.55)");
  c.fillStyle = hz; c.fillRect(-20, top - 170, W + 40, 210);
};

/** dirt street from the horizon down, warm in the light, long cool shadow streaks, scattered pebbles */
export const paintGround = (c: C, W: number, H: number, horizon: number) => {
  const g = c.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, "#d9a878"); g.addColorStop(0.35, "#c58e5e"); g.addColorStop(1, "#8a5d3e");
  c.fillStyle = g; c.fillRect(0, horizon, W, H - horizon);
  seed = 21;
  for (let i = 0; i < 28; i++) { // worn tracks and dust tones
    const y = horizon + 30 + rnd() * (H - horizon), x = rnd() * W;
    blur(c, 6); c.fillStyle = rnd() > 0.5 ? "rgba(240,196,140,0.25)" : "rgba(110,70,60,0.18)";
    c.beginPath(); c.ellipse(x, y, 80 + rnd() * 200, 6 + rnd() * 12, 0, 0, Math.PI * 2); c.fill(); c.filter = "none";
  }
  for (let i = 0; i < 160; i++) {
    const y = horizon + 40 + rnd() ** 0.7 * (H - horizon), x = rnd() * W, r = 1 + (y - horizon) / (H - horizon) * 3.5;
    c.fillStyle = "rgba(90,58,40,0.55)"; c.beginPath(); c.ellipse(x, y, r * 1.4, r * 0.7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "rgba(255,220,170,0.4)"; c.beginPath(); c.ellipse(x + r * 0.4, y - r * 0.3, r * 0.6, r * 0.3, 0, 0, Math.PI * 2); c.fill();
  }
};

/** a market house: plastered wall, timber frame, tiled roof with rows of tiles, striped awning, hanging goods.
 *  (x, base) = bottom-left corner of the wall; w x h wall size; lit from the left (the sun) */
export const paintHouse = (c: C, x: number, base: number, w: number, h: number) => {
  const top = base - h;
  // wall
  const gw = c.createLinearGradient(x, 0, x + w, 0); gw.addColorStop(0, "#e8c39a"); gw.addColorStop(1, "#c09272");
  c.fillStyle = gw; c.fillRect(x, top, w, h);
  seed = 31;
  for (let i = 0; i < 40; i++) { blur(c, 3); c.fillStyle = rnd() > 0.5 ? "rgba(255,230,190,0.18)" : "rgba(120,80,60,0.12)"; c.fillRect(x + rnd() * w, top + rnd() * h, 30 + rnd() * 90, 8 + rnd() * 20); c.filter = "none"; }
  // timber posts + beam
  for (const px of [x + 8, x + w * 0.5, x + w - 22]) {
    const gp = c.createLinearGradient(px, 0, px + 16, 0); gp.addColorStop(0, "#8a5a3a"); gp.addColorStop(1, "#5a3826");
    c.fillStyle = gp; c.fillRect(px, top, 16, h); c.strokeStyle = LINE; c.lineWidth = 1.2; c.strokeRect(px, top, 16, h);
  }
  c.fillStyle = "#6a4430"; c.fillRect(x, top, w, 14);
  // window lattice
  const wx = x + w * 0.16, wy = top + h * 0.22, ww = w * 0.22, wh = h * 0.28;
  c.fillStyle = "#3a2a24"; c.fillRect(wx, wy, ww, wh);
  c.strokeStyle = "#9a6a48"; c.lineWidth = 4;
  for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(wx + (ww * i) / 5, wy); c.lineTo(wx + (ww * i) / 5, wy + wh); c.stroke(); }
  c.strokeRect(wx, wy, ww, wh);
  // shadow under the roof
  const gs = c.createLinearGradient(0, top, 0, top + 70); gs.addColorStop(0, "rgba(60,40,60,0.55)"); gs.addColorStop(1, "rgba(60,40,60,0)");
  c.fillStyle = gs; c.fillRect(x, top, w, 70);
  // roof: sweeping eaves, tile rows (curved courses), ridge
  const ov = 50, rt = top - h * 0.38;
  const roof = new Path2D();
  roof.moveTo(x - ov, top + 6); roof.quadraticCurveTo(x + w * 0.5, top - 6, x + w + ov, top + 6);
  roof.lineTo(x + w + ov * 0.4, rt + 10); roof.quadraticCurveTo(x + w * 0.5, rt - 8, x - ov * 0.4, rt + 10); roof.closePath();
  const gr = c.createLinearGradient(0, rt, 0, top); gr.addColorStop(0, "#4e4a58"); gr.addColorStop(1, "#6b6470");
  c.fillStyle = gr; c.fill(roof);
  c.save(); c.clip(roof);
  for (let i = 0; i < 26; i++) { // tile columns
    const u = i / 25, xb = x - ov + u * (w + 2 * ov), xt = x - ov * 0.4 + u * (w + 0.8 * ov);
    c.strokeStyle = "rgba(30,26,36,0.55)"; c.lineWidth = 3; c.beginPath(); c.moveTo(xt, rt); c.lineTo(xb, top + 8); c.stroke();
    c.strokeStyle = "rgba(190,180,200,0.35)"; c.lineWidth = 2; c.beginPath(); c.moveTo(xt + 5, rt); c.lineTo(xb + 7, top + 8); c.stroke();
  }
  for (let r = 1; r < 6; r++) { const y = rt + ((top - rt) * r) / 6; c.strokeStyle = "rgba(30,26,36,0.25)"; c.lineWidth = 2; c.beginPath(); c.moveTo(x - ov, y); c.quadraticCurveTo(x + w / 2, y - 8, x + w + ov, y); c.stroke(); }
  const rimg = c.createLinearGradient(x - ov, 0, x + w * 0.5, 0); rimg.addColorStop(0, "rgba(255,200,150,0.5)"); rimg.addColorStop(1, "rgba(255,200,150,0)");
  c.fillStyle = rimg; c.fillRect(x - ov, rt, w * 0.6, top - rt);
  c.restore();
  c.strokeStyle = LINE; c.lineWidth = 2; c.stroke(roof);
  c.fillStyle = "#3a3644"; c.fillRect(x - ov * 0.4, rt - 8, w + ov * 0.8, 14); // ridge
  for (const s of [0, 1]) { const ex = s ? x + w + ov * 0.4 : x - ov * 0.4; c.beginPath(); c.moveTo(ex, rt - 8); c.quadraticCurveTo(ex + (s ? 18 : -18), rt - 14, ex + (s ? 26 : -26), rt - 34); c.lineWidth = 7; c.strokeStyle = "#3a3644"; c.stroke(); }
  // awning (striped, sagging) over the stall
  const ay = top + h * 0.06, ax0 = x + w * 0.44, ax1 = x + w + 40;
  for (let i = 0; i < 9; i++) {
    const u0 = i / 9, u1 = (i + 1) / 9, X0 = ax0 + (ax1 - ax0) * u0, X1 = ax0 + (ax1 - ax0) * u1;
    c.fillStyle = i % 2 ? "#e9d4b4" : "#c0603e";
    c.beginPath(); c.moveTo(X0, ay); c.lineTo(X1, ay); c.lineTo(X1 + 6, ay + 66); c.quadraticCurveTo((X0 + X1) / 2 + 3, ay + 74, X0 + 6, ay + 66); c.closePath(); c.fill();
  }
  const ga = c.createLinearGradient(0, ay, 0, ay + 74); ga.addColorStop(0, "rgba(60,30,40,0.35)"); ga.addColorStop(1, "rgba(60,30,40,0)");
  c.fillStyle = ga; c.fillRect(ax0, ay, ax1 - ax0 + 8, 76);
  // hanging goods under the awning (cured meat / gourds)
  for (let i = 0; i < 4; i++) {
    const hx = ax0 + 40 + i * ((ax1 - ax0 - 60) / 4), hy = ay + 86;
    c.strokeStyle = "#3a2a20"; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, ay + 66); c.lineTo(hx, hy); c.stroke();
    const gm = c.createLinearGradient(hx - 16, 0, hx + 16, 0); gm.addColorStop(0, "#d8806a"); gm.addColorStop(1, "#8a3a30");
    c.fillStyle = gm; c.beginPath(); c.ellipse(hx, hy + 34, 15, 36, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = LINE; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = "rgba(255,230,210,0.5)"; c.fillRect(hx - 10, hy + 20, 20, 3);
  }
  // counter
  const cy = base - h * 0.3;
  const gc = c.createLinearGradient(0, cy, 0, base); gc.addColorStop(0, "#9a6a46"); gc.addColorStop(1, "#5e3c2a");
  c.fillStyle = gc; c.fillRect(ax0 - 10, cy, ax1 - ax0 - 20, base - cy);
  c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(ax0 - 10, cy, ax1 - ax0 - 20, base - cy);
  // contact shadow at the base
  blur(c, 8); c.fillStyle = "rgba(60,36,40,0.45)"; c.fillRect(x - 20, base - 8, w + 60, 22); c.filter = "none";
};

/** a leafy tree (layered blobs, lit from the left), for mid/foreground */
export const paintTree = (c: C, x: number, base: number, h: number) => {
  const gt = c.createLinearGradient(x - 14, 0, x + 14, 0); gt.addColorStop(0, "#8a6248"); gt.addColorStop(1, "#4a3022");
  c.fillStyle = gt; c.beginPath(); c.moveTo(x - 14, base); c.quadraticCurveTo(x - 6, base - h * 0.4, x - 4, base - h * 0.6); c.lineTo(x + 6, base - h * 0.6); c.quadraticCurveTo(x + 8, base - h * 0.4, x + 16, base); c.closePath(); c.fill();
  seed = Math.round(x * 13 + h);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * h * 0.28, bx = x + Math.cos(a) * r * 1.2, by = base - h * 0.72 + Math.sin(a) * r * 0.8, rr = h * (0.08 + rnd() * 0.07);
    const lit = Math.cos(a) < 0; // left side faces the sun
    const g = c.createRadialGradient(bx - rr * 0.4, by - rr * 0.4, rr * 0.1, bx, by, rr);
    g.addColorStop(0, lit ? "#c9c46a" : "#7f8a4a"); g.addColorStop(1, lit ? "#6f8a40" : "#3e5232");
    c.fillStyle = g; c.beginPath(); c.arc(bx, by, rr, 0, Math.PI * 2); c.fill();
  }
};

/** floating dust motes in the sun (deterministic per frame) */
export const paintDust = (c: C, W: number, H: number, f: number) => {
  seed = 41;
  for (let i = 0; i < 46; i++) {
    const x0 = rnd() * W, y0 = rnd() * H, sp = 0.3 + rnd() * 0.8, r = 1.5 + rnd() * 3.5, ph = rnd() * 6;
    const x = (x0 + f * sp * 1.2 + Math.sin(f * 0.03 + ph) * 20) % W, y = (y0 - f * sp * 0.4 + H) % H;
    const a = 0.25 + 0.35 * Math.sin(f * 0.05 + ph) ** 2;
    const g = c.createRadialGradient(x, y, 0, x, y, r * 3); g.addColorStop(0, `rgba(255,232,190,${a})`); g.addColorStop(1, "rgba(255,232,190,0)");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3, 0, Math.PI * 2); c.fill();
  }
};
export { rgba };
