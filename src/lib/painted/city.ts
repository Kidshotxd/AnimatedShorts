// Modern painted scenery for the "painted" style (same vocabulary as scenery.ts: gradients, soft blobs, thin warm
// line, haze): a dusk skyline, glass HQ towers, a small office, a warehouse with a roll-up door, a shop front, a
// sidewalk + road, street lamps; interiors: an open-plan office, a desk with monitors, a concrete cell with steel bars;
// props: cardboard boxes, banknotes and cash stacks, e-mail envelopes, a cash register.
import { paintShape, path, stroke, soft, rgba, mixHex, blur } from "./figure";
import { LINE } from "./scenery";

type C = CanvasRenderingContext2D;
let seed = 3;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
export const SANS = "Arial, Helvetica, sans-serif";

/** a row of hazy towers along the horizon with warm lit windows; `tone` 0 far/pale .. 1 nearer/darker */
export const paintSkyline = (c: C, x0: number, x1: number, horizon: number, tone: number, s0 = 5) => {
  seed = s0;
  const col = mixHex("#b49aa8", "#5a4a68", tone), win = rgba("#ffd89a", 0.35 + tone * 0.4);
  for (let x = x0; x < x1;) {
    const w = 60 + rnd() * 120, h = (120 + rnd() * 380) * (0.6 + tone * 0.6), top = horizon - h;
    const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, mixHex(col, "#ffd0a8", 0.25)); g.addColorStop(1, col);
    c.fillStyle = g; c.fillRect(x, top, w, h + 40);
    if (rnd() > 0.6) { c.fillRect(x + w * 0.45, top - 40, 4, 40); }
    c.fillStyle = win;
    for (let yy = top + 14; yy < horizon - 8; yy += 18) for (let xx = x + 8; xx < x + w - 8; xx += 14) if (rnd() > 0.62) c.fillRect(xx, yy, 6, 8);
    x += w + 6 + rnd() * 30;
  }
  const hz = c.createLinearGradient(0, horizon - 500, 0, horizon + 40); hz.addColorStop(0, "rgba(246,200,170,0)"); hz.addColorStop(1, `rgba(246,206,170,${0.55 - tone * 0.25})`);
  c.fillStyle = hz; c.fillRect(x0, horizon - 500, x1 - x0, 540);
};

/** a glass HQ tower: curtain wall reflecting the dusk sky, floor bands, a lit lobby, the name in big letters on top
 *  and on a stone monument sign in front. (x, base) bottom-left */
export const paintTower = (c: C, x: number, base: number, w: number, h: number, name: string, glass: string, accent: string) => {
  const top = base - h;
  blur(c, 16); c.fillStyle = "rgba(50,30,50,0.4)"; c.fillRect(x + 14, top + 20, w, h); c.filter = "none";
  const g = c.createLinearGradient(0, top, 0, base); g.addColorStop(0, mixHex(glass, "#ffc8a0", 0.5)); g.addColorStop(0.45, glass); g.addColorStop(1, mixHex(glass, "#1a1830", 0.45));
  c.fillStyle = g; c.fillRect(x, top, w, h);
  const gx = c.createLinearGradient(x, 0, x + w, 0); gx.addColorStop(0, "rgba(255,220,180,0.35)"); gx.addColorStop(0.5, "rgba(255,220,180,0)"); gx.addColorStop(1, "rgba(30,20,50,0.4)");
  c.fillStyle = gx; c.fillRect(x, top, w, h);
  // reflected clouds + a sun streak on the glass
  c.save(); c.beginPath(); c.rect(x, top, w, h); c.clip();
  seed = Math.round(x + h);
  for (let i = 0; i < 6; i++) { blur(c, 8); c.fillStyle = `rgba(255,${210 + rnd() * 30},${180 + rnd() * 30},0.25)`; c.beginPath(); c.ellipse(x + rnd() * w, top + rnd() * h * 0.6, 60 + rnd() * 80, 6 + rnd() * 6, 0, 0, Math.PI * 2); c.fill(); c.filter = "none"; }
  c.fillStyle = "rgba(255,236,200,0.18)"; c.beginPath(); c.moveTo(x + w * 0.1, top); c.lineTo(x + w * 0.3, top); c.lineTo(x + w * 0.05, base); c.lineTo(x - w * 0.15, base); c.closePath(); c.fill();
  // mullions + floor bands; a few lit offices
  c.strokeStyle = "rgba(30,30,50,0.45)"; c.lineWidth = 2;
  for (let xx = x + w / 8; xx < x + w; xx += w / 8) { c.beginPath(); c.moveTo(xx, top); c.lineTo(xx, base); c.stroke(); }
  for (let yy = top + 30; yy < base - 60; yy += 34) {
    c.fillStyle = "rgba(40,36,60,0.35)"; c.fillRect(x, yy, w, 5);
    for (let k = 0; k < 8; k++) if (rnd() > 0.82) { c.fillStyle = "rgba(255,214,150,0.45)"; c.fillRect(x + (k * w) / 8 + 3, yy + 7, w / 8 - 6, 24); }
  }
  c.restore();
  c.strokeStyle = LINE; c.lineWidth = 2; c.strokeRect(x, top, w, h);
  c.fillStyle = "#3a3446"; c.fillRect(x - 6, top - 14, w + 12, 16); // roof edge
  // lobby: tall glass doors, warm light inside, a canopy
  const lh = 110, ly = base - lh;
  const lg = c.createLinearGradient(0, ly, 0, base); lg.addColorStop(0, "#ffd9a0"); lg.addColorStop(1, "#d8945c");
  c.fillStyle = lg; c.fillRect(x + 10, ly, w - 20, lh);
  c.strokeStyle = "#2a2836"; c.lineWidth = 4; for (let xx = x + 10; xx <= x + w - 10; xx += (w - 20) / 6) { c.beginPath(); c.moveTo(xx, ly); c.lineTo(xx, base); c.stroke(); }
  c.fillStyle = "#2e2a3a"; c.fillRect(x - 10, ly - 18, w + 20, 18);
  blur(c, 20); c.fillStyle = "rgba(255,200,130,0.35)"; c.fillRect(x, base - 30, w, 50); c.filter = "none";
  // name on the facade
  c.font = `700 ${Math.round(w * 0.13)}px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillStyle = "rgba(20,14,24,0.5)"; c.fillText(name, x + w / 2 + 2, top + 48 + 3);
  c.fillStyle = "#fff6ea"; c.fillText(name, x + w / 2, top + 48);
  // monument sign in front
  const mw = w * 0.62, mh = 58, mx = x + (w - mw) / 2, my = base + 26;
  const ms = path([[mx, my], [mx + mw, my], [mx + mw, my + mh], [mx, my + mh]]);
  paintShape(c, ms, { base: "#d8cfc4", shade: "#8e8478", hi: "#fff6ea", rim: "#ffcf96", rimW: 3, L: -1, x0: mx, x1: mx + mw, y0: my, y1: my + mh, core: 0.35, line: LINE, lineW: 1.5 });
  c.fillStyle = accent; c.fillRect(mx, my, 10, mh);
  c.font = `700 ${Math.round(mh * 0.5)}px ${SANS}`; c.fillStyle = "#2a2430"; c.fillText(name, mx + mw / 2 + 4, my + mh / 2 + 1);
  blur(c, 8); c.fillStyle = "rgba(50,30,40,0.45)"; c.fillRect(mx - 6, my + mh - 4, mw + 12, 12); c.filter = "none";
};

/** a modern sign panel: dark board, white sans letters; glint 0..1 sweeps light across */
export const paintSign = (c: C, x: number, y: number, w: number, h: number, text: string, glint = 0, board = "#22283a", ink = "#fff6ea") => {
  const b = path([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]);
  blur(c, 6); c.fillStyle = "rgba(30,20,30,0.45)"; c.fillRect(x - w / 2 + 6, y - h / 2 + 8, w, h); c.filter = "none";
  paintShape(c, b, { base: board, shade: mixHex(board, "#000000", 0.5), hi: mixHex(board, "#ffffff", 0.2), rim: "#ffcf96", rimW: 3, L: -1, x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, core: 0.3, line: LINE, lineW: 1.5 });
  let fs = h * 0.5; c.font = `700 ${Math.round(fs)}px ${SANS}`;
  while (c.measureText(text).width > w * 0.86 && fs > 6) { fs *= 0.92; c.font = `700 ${Math.round(fs)}px ${SANS}`; }
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = ink; c.fillText(text, x, y + 1);
  if (glint > 0) {
    c.save(); c.clip(b); const gx = x - w / 2 - 80 + (w + 160) * glint;
    const gg = c.createLinearGradient(gx - 50, 0, gx + 50, 0); gg.addColorStop(0, "rgba(255,240,210,0)"); gg.addColorStop(0.5, "rgba(255,240,210,0.6)"); gg.addColorStop(1, "rgba(255,240,210,0)");
    c.fillStyle = gg; c.fillRect(gx - 50, y - h, 100, h * 2); c.restore();
  }
};

/** a two-storey small office: rendered wall, window grid, glass door, a light over the door */
export const paintOffice = (c: C, x: number, base: number, w: number, h: number, wall = "#d8b898") => {
  const top = base - h;
  blur(c, 12); c.fillStyle = "rgba(50,30,50,0.4)"; c.fillRect(x + 10, top + 14, w, h); c.filter = "none";
  const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, mixHex(wall, "#fff0dc", 0.25)); g.addColorStop(1, mixHex(wall, "#5a4050", 0.3));
  c.fillStyle = g; c.fillRect(x, top, w, h);
  seed = Math.round(x);
  for (let i = 0; i < 24; i++) { blur(c, 3); c.fillStyle = rnd() > 0.5 ? "rgba(255,240,210,0.12)" : "rgba(80,50,50,0.1)"; c.fillRect(x + rnd() * w, top + rnd() * h, 30 + rnd() * 80, 6 + rnd() * 16); c.filter = "none"; }
  c.fillStyle = "#4a3c44"; c.fillRect(x - 8, top - 12, w + 16, 14);
  const cols = Math.max(2, Math.round(w / 110));
  for (let r = 0; r < 2; r++) for (let k = 0; k < cols; k++) {
    const ww = (w - 40) / cols - 20, wx = x + 20 + k * ((w - 40) / cols) + 10, wy = top + 30 + r * (h * 0.42), wh = h * 0.26;
    if (r === 1 && k === Math.floor(cols / 2)) continue;
    const lg = c.createLinearGradient(0, wy, 0, wy + wh); lg.addColorStop(0, "#8ea0c0"); lg.addColorStop(1, "#4a5470");
    c.fillStyle = lg; c.fillRect(wx, wy, ww, wh);
    if (rnd() > 0.4) { c.fillStyle = "rgba(255,210,140,0.5)"; c.fillRect(wx, wy + wh * 0.3, ww, wh * 0.7); }
    c.strokeStyle = "#e8e0d8"; c.lineWidth = 5; c.strokeRect(wx, wy, ww, wh);
    c.lineWidth = 2; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
  }
  // door
  const dw = Math.min(110, w * 0.3), dx = x + (w - dw) / 2, dh = h * 0.42;
  const dg = c.createLinearGradient(0, base - dh, 0, base); dg.addColorStop(0, "#ffd9a0"); dg.addColorStop(1, "#c88850");
  c.fillStyle = dg; c.fillRect(dx, base - dh, dw, dh);
  c.strokeStyle = "#2a2836"; c.lineWidth = 6; c.strokeRect(dx, base - dh, dw, dh); c.lineWidth = 3; c.beginPath(); c.moveTo(dx + dw / 2, base - dh); c.lineTo(dx + dw / 2, base); c.stroke();
  c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, top, w, h);
  blur(c, 8); c.fillStyle = "rgba(60,36,40,0.45)"; c.fillRect(x - 10, base - 6, w + 20, 18); c.filter = "none";
};

/** a warehouse: corrugated wall, a roll-up door open on stacked boxes, a loading dock */
export const paintWarehouse = (c: C, x: number, base: number, w: number, h: number) => {
  const top = base - h;
  blur(c, 12); c.fillStyle = "rgba(50,30,50,0.4)"; c.fillRect(x + 10, top + 14, w, h); c.filter = "none";
  const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "#b8b4b8"); g.addColorStop(1, "#6e6878");
  c.fillStyle = g; c.fillRect(x, top, w, h);
  for (let xx = x + 6; xx < x + w; xx += 14) { c.fillStyle = "rgba(255,240,230,0.18)"; c.fillRect(xx, top, 4, h); c.fillStyle = "rgba(40,30,50,0.18)"; c.fillRect(xx + 6, top, 4, h); }
  c.fillStyle = "#4a4458"; c.fillRect(x - 6, top - 10, w + 12, 14);
  const dw = w * 0.55, dx = x + w * 0.38, dh = h * 0.62, dy = base - dh;
  c.fillStyle = "#2a2230"; c.fillRect(dx, dy, dw, dh);
  const lg = c.createRadialGradient(dx + dw / 2, base, 10, dx + dw / 2, base - dh / 2, dh); lg.addColorStop(0, "rgba(255,200,130,0.6)"); lg.addColorStop(1, "rgba(255,200,130,0.05)");
  c.fillStyle = lg; c.fillRect(dx, dy, dw, dh);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) paintBox(c, dx + 40 + k * 62 + (r % 2) * 20, base - 4 - r * 50, 0.42, 0, 1);
  c.fillStyle = "#8a8494"; c.fillRect(dx - 6, dy - 24, dw + 12, 26); // rolled door
  for (let i = 0; i < 4; i++) { c.fillStyle = "rgba(40,30,50,0.35)"; c.fillRect(dx - 6, dy - 22 + i * 6, dw + 12, 2); }
  c.strokeStyle = "#e0c040"; c.lineWidth = 6; c.setLineDash([16, 12]); c.strokeRect(dx - 4, dy - 2, dw + 8, dh + 2); c.setLineDash([]);
  c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, top, w, h);
  blur(c, 8); c.fillStyle = "rgba(60,36,40,0.45)"; c.fillRect(x - 10, base - 6, w + 20, 18); c.filter = "none";
};

/** a corner shop: sign band, big lit window with shelves of goods, glass door */
export const paintShopFront = (c: C, x: number, base: number, w: number, h: number, name: string) => {
  const top = base - h;
  blur(c, 12); c.fillStyle = "rgba(50,30,50,0.4)"; c.fillRect(x + 10, top + 14, w, h); c.filter = "none";
  c.fillStyle = "#c86a4a"; c.fillRect(x, top, w, h);
  const sb = 70; c.fillStyle = "#2e5a4a"; c.fillRect(x - 6, top, w + 12, sb);
  c.font = `700 ${Math.round(sb * 0.5)}px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff6ea"; c.fillText(name, x + w / 2, top + sb / 2 + 2);
  // striped awning
  for (let i = 0; i < 10; i++) { const X0 = x + (w * i) / 10, X1 = x + (w * (i + 1)) / 10; c.fillStyle = i % 2 ? "#f2e6d2" : "#2e5a4a"; c.beginPath(); c.moveTo(X0, top + sb); c.lineTo(X1, top + sb); c.lineTo(X1 + 6, top + sb + 50); c.lineTo(X0 + 6, top + sb + 50); c.closePath(); c.fill(); }
  const wy = top + sb + 60, wh = base - wy - 30, ww = w * 0.62;
  const lg = c.createLinearGradient(0, wy, 0, wy + wh); lg.addColorStop(0, "#fff0c8"); lg.addColorStop(1, "#e8b070");
  c.fillStyle = lg; c.fillRect(x + 20, wy, ww, wh);
  seed = 17;
  for (let r = 0; r < 4; r++) { c.fillStyle = "#8a6a4a"; c.fillRect(x + 20, wy + 40 + r * (wh / 4), ww, 6); for (let k = 0; k < 14; k++) { c.fillStyle = ["#d84a3a", "#3a7ac8", "#e8c040", "#4aa860", "#f2f2f2"][Math.floor(rnd() * 5)]; c.fillRect(x + 28 + k * (ww / 14), wy + 40 + r * (wh / 4) - 26, ww / 14 - 6, 26); } }
  c.fillStyle = "rgba(255,255,255,0.18)"; c.beginPath(); c.moveTo(x + 40, wy); c.lineTo(x + 140, wy); c.lineTo(x + 60, wy + wh); c.lineTo(x - 40, wy + wh); c.closePath(); c.fill();
  c.strokeStyle = "#2a2836"; c.lineWidth = 8; c.strokeRect(x + 20, wy, ww, wh);
  const dx = x + 40 + ww, dw = w - ww - 60;
  const dg = c.createLinearGradient(0, wy, 0, base); dg.addColorStop(0, "#ffe2b0"); dg.addColorStop(1, "#d8945c");
  c.fillStyle = dg; c.fillRect(dx, wy, dw, base - wy); c.strokeStyle = "#2a2836"; c.lineWidth = 7; c.strokeRect(dx, wy, dw, base - wy);
  c.strokeStyle = LINE; c.lineWidth = 1.5; c.strokeRect(x, top, w, h);
  blur(c, 8); c.fillStyle = "rgba(60,36,40,0.45)"; c.fillRect(x - 10, base - 6, w + 20, 18); c.filter = "none";
};

/** sidewalk (from `walk` to `curb`), curb, asphalt road with lane dashes; far ground haze from the horizon */
export const paintStreet = (c: C, x0: number, x1: number, horizon: number, walk: number, curb: number, H: number) => {
  const gf = c.createLinearGradient(0, horizon, 0, walk); gf.addColorStop(0, "#c8a090"); gf.addColorStop(1, "#a88478");
  c.fillStyle = gf; c.fillRect(x0, horizon, x1 - x0, walk - horizon);
  const gs = c.createLinearGradient(0, walk, 0, curb); gs.addColorStop(0, "#d8c0aa"); gs.addColorStop(1, "#b89a88");
  c.fillStyle = gs; c.fillRect(x0, walk, x1 - x0, curb - walk);
  c.strokeStyle = "rgba(90,60,60,0.35)"; c.lineWidth = 2;
  for (let x = x0; x < x1; x += 120) { c.beginPath(); c.moveTo(x, walk); c.lineTo(x - 40, curb); c.stroke(); }
  for (const y of [walk + (curb - walk) * 0.45]) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
  c.fillStyle = "#e8d8c8"; c.fillRect(x0, curb, x1 - x0, 14); c.fillStyle = "#7a6060"; c.fillRect(x0, curb + 14, x1 - x0, 10);
  const gr = c.createLinearGradient(0, curb + 24, 0, H); gr.addColorStop(0, "#5a4a58"); gr.addColorStop(1, "#3a2e3a");
  c.fillStyle = gr; c.fillRect(x0, curb + 24, x1 - x0, H - curb);
  c.fillStyle = "rgba(255,230,180,0.7)"; for (let x = x0; x < x1; x += 240) c.fillRect(x, curb + 170, 130, 12);
  seed = 29;
  for (let i = 0; i < 40; i++) { blur(c, 6); c.fillStyle = "rgba(255,210,170,0.08)"; c.beginPath(); c.ellipse(x0 + rnd() * (x1 - x0), curb + 40 + rnd() * (H - curb), 120 + rnd() * 200, 6, 0, 0, Math.PI * 2); c.fill(); c.filter = "none"; }
};

export const paintLamp = (c: C, x: number, base: number, h: number) => {
  const g = c.createLinearGradient(x - 6, 0, x + 6, 0); g.addColorStop(0, "#6a6070"); g.addColorStop(1, "#2a2430");
  c.fillStyle = g; c.fillRect(x - 6, base - h, 12, h); c.fillRect(x - 14, base - 16, 28, 16);
  c.fillRect(x, base - h, 60, 8);
  const lg = c.createRadialGradient(x + 56, base - h + 16, 2, x + 56, base - h + 16, 70); lg.addColorStop(0, "rgba(255,230,170,0.95)"); lg.addColorStop(0.2, "rgba(255,210,140,0.5)"); lg.addColorStop(1, "rgba(255,200,130,0)");
  c.fillStyle = lg; c.beginPath(); c.arc(x + 56, base - h + 16, 70, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#3a3440"; c.fillRect(x + 36, base - h + 4, 40, 10);
};

/** a cardboard box with tape; open flaps; `fill` 0 empty .. 1 full */
export const paintBox = (c: C, x: number, base: number, s: number, open = 0, fill = 1) => {
  const w = 120 * s, h = 90 * s, d = 30 * s, x0 = x - w / 2, y0 = base - h;
  blur(c, 6 * s); c.fillStyle = "rgba(60,36,40,0.35)"; c.beginPath(); c.ellipse(x + 8 * s, base, w * 0.62, 12 * s, 0, 0, Math.PI * 2); c.fill(); c.filter = "none";
  c.fillStyle = open > 0 ? "#5a3e28" : "#d8a868"; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + d, y0 - d * 0.7); c.lineTo(x0 + w + d, y0 - d * 0.7); c.lineTo(x0 + w, y0); c.closePath(); c.fill(); c.strokeStyle = LINE; c.lineWidth = 1.2 * s; c.stroke();
  if (open > 0 && fill > 0) { c.fillStyle = "#8a9aa8"; c.fillRect(x0 + 12 * s, y0 - d * 0.6, w - 24 * s, d * 0.5); }
  c.fillStyle = "#a87a48"; c.beginPath(); c.moveTo(x0 + w, y0); c.lineTo(x0 + w + d, y0 - d * 0.7); c.lineTo(x0 + w + d, base - d * 0.7); c.lineTo(x0 + w, base); c.closePath(); c.fill(); c.stroke();
  const b = path([[x0, y0], [x0 + w, y0], [x0 + w, base], [x0, base]]);
  paintShape(c, b, { base: "#cf9c60", shade: "#8a6038", hi: "#ecc48a", rim: "#ffcf96", rimW: 3, L: -1, x0, x1: x0 + w, y0, y1: base, core: 0.3, line: LINE, lineW: 1.4 * s });
  if (open <= 0) { c.fillStyle = "rgba(200,170,120,0.9)"; c.fillRect(x - 8 * s, y0, 16 * s, h * 0.35); }
  else for (const sd of [-1, 1]) { // flaps
    c.save(); c.translate(sd < 0 ? x0 : x0 + w, y0); c.rotate(sd * (0.6 + open * 0.5));
    c.fillStyle = "#d8a868"; c.fillRect(sd < 0 ? -w * 0.45 : 0, -6 * s, w * 0.45, 8 * s); c.strokeStyle = LINE; c.strokeRect(sd < 0 ? -w * 0.45 : 0, -6 * s, w * 0.45, 8 * s); c.restore();
  }
};

/** one banknote flying; flutter bends it */
export const paintBill = (c: C, x: number, y: number, s: number, rot: number, flutter = 0, alpha = 1) => {
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(rot); c.scale(s, s * (1 - 0.4 * Math.abs(flutter)));
  const g = c.createLinearGradient(-40, -18, 40, 18); g.addColorStop(0, "#d8e6c0"); g.addColorStop(1, "#8aa878");
  c.fillStyle = g; c.fillRect(-40, -18, 80, 36);
  c.strokeStyle = "#4a6a48"; c.lineWidth = 2; c.strokeRect(-36, -14, 72, 28);
  c.fillStyle = "#5a7a56"; c.beginPath(); c.ellipse(0, 0, 9, 11, 0, 0, Math.PI * 2); c.fill();
  c.font = `700 12px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("100", -26, -6); c.fillText("100", 26, 7);
  c.restore();
};
/** a heap of strapped cash bundles; size 0..1 builds it up row by row */
export const paintCashStack = (c: C, x: number, base: number, w: number, size: number) => {
  if (size <= 0.01) return;
  const bw = 90, bh = 26, cols = Math.max(1, Math.round(w / bw));
  const total = Math.round(cols * (cols + 1) / 2 * 2), n = Math.round(total * clamp01(size));
  blur(c, 10); c.fillStyle = "rgba(40,30,30,0.45)"; c.beginPath(); c.ellipse(x, base + 4, w * 0.6, 14, 0, 0, Math.PI * 2); c.fill(); c.filter = "none";
  let k = 0;
  for (let row = 0; k < n; row++) {
    const inRow = Math.max(1, cols - Math.floor(row / 2));
    for (let i = 0; i < inRow && k < n; i++, k++) {
      const bx = x - (inRow * bw) / 2 + i * bw + (row % 2) * 10, by = base - (row + 1) * bh;
      const p = path([[bx, by], [bx + bw - 6, by], [bx + bw - 6, by + bh - 2], [bx, by + bh - 2]]);
      paintShape(c, p, { base: "#a8c090", shade: "#5a7a50", hi: "#e0ecc8", rim: "#fff4d0", rimW: 3, L: -1, x0: bx, x1: bx + bw, y0: by, y1: by + bh, core: 0.3, line: "#3a4a34", lineW: 1.2 });
      c.fillStyle = "#e8d8a8"; c.fillRect(bx + bw * 0.42, by, 12, bh - 2);
      c.fillStyle = "rgba(255,255,240,0.5)"; c.fillRect(bx + 2, by + 2, bw - 10, 3);
    }
  }
};

/** an e-mail envelope (white, a blue @ stamp) */
export const paintEmail = (c: C, x: number, y: number, s: number, rot: number, flutter = 0) => {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s * (1 - 0.3 * Math.abs(flutter)));
  blur(c, 4); c.fillStyle = "rgba(30,20,30,0.3)"; c.fillRect(-56, -32, 120, 74); c.filter = "none";
  const env = path([[-60, -38], [60, -38], [60, 38], [-60, 38]]);
  paintShape(c, env, { base: "#f6f4f0", shade: "#b8b4c0", hi: "#ffffff", rim: "#ffe2b0", rimW: 3, L: -1, x0: -60, x1: 60, y0: -38, y1: 38, core: 0.3, line: "#3a3440", lineW: 1.5 });
  c.strokeStyle = "rgba(90,90,120,0.7)"; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-60, -38); c.lineTo(0, 6); c.lineTo(60, -38); c.stroke();
  c.fillStyle = "#3a6ac8"; c.beginPath(); c.arc(0, 8, 15, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#fff"; c.font = `700 20px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("@", 0, 8);
  c.restore();
};

// ------------------------------------------------------------------ interiors
/** open-plan office wall: big windows on the dusk city, ceiling light strips, a plant, carpet */
export const paintOfficeRoom = (c: C, W: number, H: number, floorY: number) => {
  const g = c.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, "#8a8698"); g.addColorStop(1, "#d8ccc4");
  c.fillStyle = g; c.fillRect(0, 0, W, floorY);
  for (let wx = 80; wx < W - 200; wx += 640) {
    const wy = floorY - 980, ww = 520, wh = 640;
    const sk = c.createLinearGradient(0, wy, 0, wy + wh); sk.addColorStop(0, "#6a6a9a"); sk.addColorStop(0.6, "#e8a888"); sk.addColorStop(1, "#f6cf98");
    c.fillStyle = sk; c.fillRect(wx, wy, ww, wh);
    c.save(); c.beginPath(); c.rect(wx, wy, ww, wh); c.clip(); paintSkyline(c, wx - 40, wx + ww + 40, wy + wh, 0.5, wx); c.restore();
    c.strokeStyle = "#3a3644"; c.lineWidth = 12; c.strokeRect(wx, wy, ww, wh); c.lineWidth = 6;
    for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(wx + (ww * i) / 3, wy); c.lineTo(wx + (ww * i) / 3, wy + wh); c.stroke(); }
    c.save(); blur(c, 30); c.globalCompositeOperation = "lighter"; c.fillStyle = "rgba(255,190,130,0.1)";
    c.beginPath(); c.moveTo(wx, wy + wh); c.lineTo(wx + ww, wy + wh); c.lineTo(wx + ww + 300, floorY + 400); c.lineTo(wx + 200, floorY + 400); c.closePath(); c.fill(); c.restore();
  }
  for (let x = 40; x < W; x += 420) { c.fillStyle = "rgba(255,250,235,0.9)"; c.fillRect(x, 40, 300, 14); blur(c, 14); c.fillStyle = "rgba(255,240,210,0.4)"; c.fillRect(x - 20, 50, 340, 40); c.filter = "none"; }
  const gf = c.createLinearGradient(0, floorY, 0, H); gf.addColorStop(0, "#6a6070"); gf.addColorStop(1, "#3e3644");
  c.fillStyle = gf; c.fillRect(0, floorY, W, H - floorY);
  c.fillStyle = "#4a4250"; c.fillRect(0, floorY - 14, W, 16);
};
/** an office desk (front), top edge at y, x0..x1 */
export const paintOfficeDesk = (c: C, x0: number, x1: number, y: number, h = 230) => {
  const top = path([[x0 - 10, y - 24], [x1 + 10, y - 24], [x1 + 22, y + 6], [x0 - 22, y + 6]]);
  paintShape(c, top, { base: "#e8e2dc", shade: "#a8a0a0", hi: "#ffffff", rim: "#ffe2c0", rimW: 4, L: -1, x0, x1, y0: y - 24, y1: y + 6, core: 0.3, line: "#3a3440", lineW: 1.5 });
  const fr = path([[x0 - 18, y + 6], [x1 + 18, y + 6], [x1 + 18, y + h], [x0 - 18, y + h]]);
  paintShape(c, fr, { base: "#9a96a4", shade: "#4a4652", hi: "#c8c4d0", L: -1, x0, x1, y0: y, y1: y + h, core: 0.45, line: "#3a3440", lineW: 1.5, occl: 0.5, occlH: 50 });
  c.strokeStyle = "rgba(30,26,40,0.4)"; c.lineWidth = 3; for (let x = x0 + 40; x < x1 - 60; x += 200) c.strokeRect(x, y + 30, 150, h - 60);
};
/** a monitor on its stand; the screen content is drawn by `screen` in a 0..sw x 0..sh box */
export const paintMonitor = (c: C, x: number, base: number, sw: number, sh: number, screen?: (c: C) => void) => {
  c.fillStyle = "#2a2830"; c.fillRect(x - 40, base - 8, 80, 8); c.fillRect(x - 7, base - 50, 14, 44);
  const fx = x - sw / 2 - 8, fy = base - 50 - sh - 16;
  c.fillStyle = "#1e1c24"; c.beginPath(); c.roundRect(fx, fy, sw + 16, sh + 16, 6); c.fill();
  c.save(); c.translate(fx + 8, fy + 8); c.beginPath(); c.rect(0, 0, sw, sh); c.clip();
  c.fillStyle = "#e8eef4"; c.fillRect(0, 0, sw, sh); screen?.(c);
  const gl = c.createLinearGradient(0, 0, sw, sh); gl.addColorStop(0, "rgba(255,255,255,0.18)"); gl.addColorStop(0.5, "rgba(255,255,255,0)"); c.fillStyle = gl; c.fillRect(0, 0, sw, sh);
  c.restore();
  blur(c, 18); c.fillStyle = "rgba(180,210,255,0.15)"; c.fillRect(fx - 20, fy - 10, sw + 56, sh + 40); c.filter = "none";
};

/** a POS cash register; drawer 0..1 slides out with bills */
export const paintRegister = (c: C, x: number, base: number, s: number, drawer: number) => {
  c.save(); c.translate(x, base); c.scale(s, s);
  const d = clamp01(drawer) * 70;
  const dr = path([[-90, -40 + d * 0.2], [90, -40 + d * 0.2], [96 + d * 0.1, 0 + d * 0.4], [-96 - d * 0.1, 0 + d * 0.4]]);
  paintShape(c, dr, { base: "#4a4652", shade: "#1e1c24", hi: "#8a8494", L: -1, x0: -96, x1: 96, y0: -40, y1: d * 0.4, core: 0.4, line: "#1a1820", lineW: 1.5 });
  if (d > 10) for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#9ab888" : "#b8cc9c"; c.fillRect(-80 + i * 33, -36 + d * 0.15, 28, 14); }
  const body = path([[-100, -150], [100, -150], [110, -40], [-110, -40]]);
  paintShape(c, body, { base: "#3a3844", shade: "#16141a", hi: "#7a7688", rim: "#ffcf96", rimW: 3, L: -1, x0: -110, x1: 110, y0: -150, y1: -40, core: 0.4, line: "#1a1820", lineW: 1.5 });
  c.fillStyle = "#1a1820"; c.fillRect(-20, -230, 40, 82);
  const sc = path([[-80, -300], [80, -300], [80, -220], [-80, -220]]);
  paintShape(c, sc, { base: "#2a2830", shade: "#121016", L: -1, x0: -80, x1: 80, y0: -300, y1: -220, core: 0.3, line: "#1a1820", lineW: 1.5 });
  c.fillStyle = drawer > 0.2 ? "#8ae0a0" : "#6aa0e0"; c.fillRect(-70, -292, 140, 64);
  c.fillStyle = "#1a2a20"; c.font = `700 30px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(drawer > 0.2 ? "OPEN" : "$0.00", 0, -260);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { c.fillStyle = "#cfc8d4"; c.fillRect(-80 + k * 34, -136 + r * 28, 26, 20); }
  c.restore();
};

/** a concrete cell: painted block wall, a high barred window with moonlight, a cot, a floor */
export const paintCellModern = (c: C, W: number, H: number, floorY: number) => {
  c.fillStyle = "#8a9a98"; c.fillRect(0, 0, W, floorY);
  for (let r = 0, y = 0; y < floorY; r++, y += 70) for (let x = -(r % 2) * 80; x < W; x += 160) {
    c.fillStyle = (r + Math.floor(x / 160)) % 3 ? "#93a3a0" : "#86968f"; c.fillRect(x + 3, y + 3, 154, 64);
  }
  c.strokeStyle = "rgba(40,50,50,0.35)"; c.lineWidth = 3;
  for (let r = 0, y = 0; y < floorY; r++, y += 70) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); for (let x = -(r % 2) * 80; x < W; x += 160) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 70); c.stroke(); } }
  const gw = c.createLinearGradient(0, 0, 0, floorY); gw.addColorStop(0, "rgba(20,30,50,0.45)"); gw.addColorStop(0.6, "rgba(20,30,50,0)"); c.fillStyle = gw; c.fillRect(0, 0, W, floorY);
  const gf = c.createLinearGradient(0, floorY, 0, H); gf.addColorStop(0, "#5a6060"); gf.addColorStop(1, "#2e3234");
  c.fillStyle = gf; c.fillRect(0, floorY, W, H - floorY);
  const wx = W * 0.6, wy = 220, ww = 220, wh = 150;
  const lg = c.createLinearGradient(wx, wy, wx + ww, wy + wh); lg.addColorStop(0, "#cfe0ff"); lg.addColorStop(1, "#7a8ab8");
  c.fillStyle = lg; c.fillRect(wx, wy, ww, wh);
  c.fillStyle = "#f4f2e0"; c.beginPath(); c.arc(wx + ww * 0.7, wy + wh * 0.35, 26, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#3a4044"; for (let i = 1; i < 5; i++) c.fillRect(wx + (ww * i) / 5 - 5, wy, 10, wh);
  c.strokeStyle = "#3a4044"; c.lineWidth = 14; c.strokeRect(wx, wy, ww, wh);
  c.save(); blur(c, 40); c.globalCompositeOperation = "lighter"; c.fillStyle = "rgba(150,180,255,0.12)";
  c.beginPath(); c.moveTo(wx, wy); c.lineTo(wx + ww, wy); c.lineTo(wx - 60, floorY + 400); c.lineTo(wx - 480, floorY + 400); c.closePath(); c.fill(); c.restore();
  // cot along the right wall
  const cx = W * 0.62, cy = floorY - 40;
  c.fillStyle = "#3a4044"; c.fillRect(cx, cy, 520, 18); c.fillRect(cx + 10, cy + 18, 12, 60); c.fillRect(cx + 498, cy + 18, 12, 60);
  const bl = path([[cx - 6, cy - 34], [cx + 526, cy - 34], [cx + 530, cy + 6], [cx - 10, cy + 6]]);
  paintShape(c, bl, { base: "#6a7a8a", shade: "#3a4652", hi: "#9aaabb", L: -1, x0: cx, x1: cx + 530, y0: cy - 34, y1: cy + 6, core: 0.4, line: "#1e2428", lineW: 1.4 });
  c.fillStyle = "#e8e8e0"; c.beginPath(); c.ellipse(cx + 70, cy - 40, 60, 18, 0, 0, Math.PI * 2); c.fill();
};
/** steel bars across the frame (vertical tubes + two cross bars) */
export const paintSteelBars = (c: C, x0: number, x1: number, top: number, bottom: number, gap = 170) => {
  for (let x = x0; x <= x1; x += gap) {
    const g = c.createLinearGradient(x - 14, 0, x + 14, 0); g.addColorStop(0, "#4a5058"); g.addColorStop(0.35, "#b8c0c8"); g.addColorStop(0.6, "#6a7078"); g.addColorStop(1, "#1e2226");
    c.fillStyle = g; c.fillRect(x - 14, top, 28, bottom - top);
  }
  for (const y of [top + (bottom - top) * 0.2, top + (bottom - top) * 0.78]) {
    const g = c.createLinearGradient(0, y - 18, 0, y + 18); g.addColorStop(0, "#b8c0c8"); g.addColorStop(1, "#2a2e34");
    c.fillStyle = g; c.fillRect(x0 - 60, y - 18, x1 - x0 + 120, 36);
  }
};
