// Shared building blocks for the lantern sets of Scammed Soccer: mesh helpers and the extra procedural textures
// (all canvas-drawn from seeded noise: deterministic, no downloads).
import * as THREE from "three";
import { canvas, fbm, rng, tex } from "../lantern/tex";

export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
export const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = true) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = shadow; b.receiveShadow = true; return b;
};
/** box from min/max corners */
export const bxx = (m: THREE.Material | THREE.Material[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shadow = true) =>
  box(x1 - x0, y1 - y0, z1 - z0, m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, shadow);
export const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; return c;
};
export const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) => {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0, "YXZ"); p.receiveShadow = true; return p;
};
export const floor = (w: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; return p;
};
export const rep = (c: HTMLCanvasElement, rx: number, ry: number, srgb = true) => tex(c, [rx, ry], srgb);
const hex = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** noise tinted base: for walls, plaster, fabric */
export function plasterTex(col: string, seed = 1, amt = 0.16, W = 512) {
  const c = canvas(W, W), n = fbm(W, W, seed, 96, 6, 0.55), g = c.getContext("2d")!, img = g.createImageData(W, W), [R, G, B] = hex(col);
  for (let i = 0; i < n.length; i++) { const k = 1 - amt / 2 + n[i] * amt; img.data[i * 4] = Math.min(255, R * k); img.data[i * 4 + 1] = Math.min(255, G * k); img.data[i * 4 + 2] = Math.min(255, B * k); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c;
}
/** square tiles with grout and grime */
export function tileTex(a: string, b: string, grout: string, n = 8, seed = 5) {
  const W = 512, c = plasterTex(a, seed, 0.12), g = c.getContext("2d")!, r = rng(seed), s = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = r() < 0.3 ? b : "rgba(0,0,0,0)"; g.globalAlpha = 0.5; g.fillRect(i * s, j * s, s, s); g.globalAlpha = 1; }
  g.fillStyle = grout; for (let i = 0; i <= n; i++) { g.fillRect(i * s - 2, 0, 4, W); g.fillRect(0, i * s - 2, W, 4); }
  const gr = g.createLinearGradient(0, 0, 0, W); gr.addColorStop(0, "rgba(255,255,255,0.05)"); gr.addColorStop(1, "rgba(40,40,30,0.12)"); g.fillStyle = gr; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 20; i++) { const x = r() * W, y = r() * W, rr = 20 + r() * 60, q = g.createRadialGradient(x, y, 0, x, y, rr); q.addColorStop(0, "rgba(60,55,40,0.12)"); q.addColorStop(1, "rgba(60,55,40,0)"); g.fillStyle = q; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  return c;
}
/** wood planks (floors, desks) */
export function plankTex(a: string, b: string, seed = 7, rows = 8) {
  const W = 512, c = canvas(W, W), g = c.getContext("2d")!, r = rng(seed), h = W / rows;
  for (let i = 0; i < rows; i++) {
    g.fillStyle = r() < 0.5 ? a : b; g.fillRect(0, i * h, W, h);
    for (let k = 0; k < 14; k++) { const y = i * h + r() * h; g.strokeStyle = `rgba(40,20,8,${0.1 + r() * 0.2})`; g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + k) * 2); g.stroke(); }
    g.fillStyle = "rgba(25,12,5,0.55)"; g.fillRect(0, i * h, W, 2.5); g.fillRect(((i * 197) % W), i * h, 3, h);
  }
  return c;
}
/** carpet with a woven border pattern */
export function carpetTex(a: string, b: string, seed = 9) {
  const W = 512, c = plasterTex(a, seed, 0.22), g = c.getContext("2d")!, r = rng(seed);
  g.strokeStyle = b; g.lineWidth = 14; g.strokeRect(30, 30, W - 60, W - 60); g.lineWidth = 4; g.strokeRect(56, 56, W - 112, W - 112);
  for (let i = 0; i < 9; i++) { g.save(); g.translate(W / 2, W / 2); g.rotate((i / 9) * Math.PI * 2); g.fillStyle = b; g.globalAlpha = 0.45; g.beginPath(); g.ellipse(80, 0, 60, 18, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * W, r() * W, 1.5, 1.5); }
  return c;
}
/** damask-ish wallpaper with a dado band */
export function wallpaperTex(a: string, b: string, seed = 11) {
  const W = 512, c = plasterTex(a, seed, 0.1), g = c.getContext("2d")!;
  g.fillStyle = b; g.globalAlpha = 0.35;
  for (let y = 0; y < W; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, y - 18); g.quadraticCurveTo(x + 14, y, x, y + 18); g.quadraticCurveTo(x - 14, y, x, y - 18); g.fill(); }
  g.globalAlpha = 1;
  for (let x = 0; x < W; x += 32) { g.fillStyle = "rgba(0,0,0,0.05)"; g.fillRect(x, 0, 2, W); }
  return c;
}
/** city skyline at golden hour (seen through the office window) */
export function skylineTex() {
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext("2d")!, r = rng(71);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#6f93c4"); sky.addColorStop(0.45, "#c7b9a6"); sky.addColorStop(0.75, "#f2c48a"); sky.addColorStop(1, "#f6d7a6");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // soft clouds
  const n = fbm(W, H / 2, 72, 128, 5, 0.55), img = g.getImageData(0, 0, W, H / 2), d = img.data;
  for (let i = 0; i < n.length; i++) { const a = Math.max(0, (n[i] - 0.55) * 2.2); d[i * 4] += (250 - d[i * 4]) * a; d[i * 4 + 1] += (235 - d[i * 4 + 1]) * a; d[i * 4 + 2] += (220 - d[i * 4 + 2]) * a; }
  g.putImageData(img, 0, 0);
  // sugarloaf-ish hills far back, then towers
  g.fillStyle = "#8f8aa0"; g.beginPath(); g.moveTo(0, H * 0.7); g.quadraticCurveTo(W * 0.18, H * 0.38, W * 0.3, H * 0.62); g.quadraticCurveTo(W * 0.55, H * 0.5, W * 0.72, H * 0.66); g.quadraticCurveTo(W * 0.85, H * 0.3, W, H * 0.6); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  for (let layer = 0; layer < 2; layer++) for (let x = 0; x < W;) {
    const w = 30 + r() * 70, h = (layer ? 80 : 130) + r() * (layer ? 120 : 160), y = H - h;
    g.fillStyle = layer ? "#5b5866" : "#77738a"; g.fillRect(x, y, w, h);
    for (let wy = y + 8; wy < H - 6; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (r() < 0.35) { g.fillStyle = r() < 0.5 ? "#ffd28a" : "#f6e6b8"; g.fillRect(wx, wy, 5, 6); }
    x += w + 4 + r() * 10;
  }
  return c;
}
/** locker doors: painted steel with vents, name plates, a few dents */
export function lockerTex(col = "#3b5f8f") {
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext("2d")!, n = fbm(W, H, 81, 64, 5, 0.55), img = g.createImageData(W, H), [R, G, B] = hex(col);
  for (let i = 0; i < n.length; i++) { const k = 0.8 + n[i] * 0.35; img.data[i * 4] = R * k; img.data[i * 4 + 1] = G * k; img.data[i * 4 + 2] = B * k; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const cols = 8, w = W / cols, r = rng(82);
  for (let i = 0; i < cols; i++) {
    const x = i * w;
    g.fillStyle = "rgba(10,15,25,0.8)"; g.fillRect(x, 0, 4, H);
    for (let k = 0; k < 6; k++) { g.fillStyle = "rgba(10,15,25,0.75)"; g.fillRect(x + w * 0.25, 30 + k * 14, w * 0.5, 6); }
    g.fillStyle = "#d9d4c4"; g.fillRect(x + w * 0.3, 150, w * 0.4, 26); g.fillStyle = "#333"; g.font = "700 16px Arial"; g.textAlign = "center"; g.fillText(String(i + 2), x + w * 0.5, 169);
    g.fillStyle = "#c9ccd0"; g.fillRect(x + w * 0.78, 230, 8, 60); g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(x + w * 0.78 + 8, 232, 3, 60);
    for (let k = 0; k < 6; k++) { g.fillStyle = "rgba(10,15,25,0.7)"; g.fillRect(x + w * 0.25, 400 + k * 14, w * 0.5, 6); }
    if (r() < 0.5) { const q = g.createRadialGradient(x + w * 0.5, 300, 2, x + w * 0.5, 300, 40); q.addColorStop(0, "rgba(0,0,0,0.25)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x, 260, w, 80); }
  }
  return c;
}
/** disco floor: grid of glass tiles; lit cells set per frame by the club set */
export function discoFloorCanvas() { return canvas(512, 512); }
export function paintDisco(c: HTMLCanvasElement, t: number, n = 8) {
  const g = c.getContext("2d")!, s = c.width / n, cols = ["#ff3d8b", "#3dc8ff", "#ffd23c", "#8a5aff", "#3dff9a"];
  g.fillStyle = "#08060c"; g.fillRect(0, 0, c.width, c.height);
  const beat = Math.floor(t * 2.2);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = Math.sin(i * 12.9898 + j * 78.233 + beat * 3.17) * 43758.5453, h = v - Math.floor(v);
    const on = h < 0.55;
    g.fillStyle = on ? cols[Math.floor(h * 100) % cols.length] : "#1a1424";
    g.fillRect(i * s + 4, j * s + 4, s - 8, s - 8);
    if (on) { const q = g.createRadialGradient(i * s + s / 2, j * s + s / 2, 2, i * s + s / 2, j * s + s / 2, s * 0.6); q.addColorStop(0, "rgba(255,255,255,0.55)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(i * s + 4, j * s + 4, s - 8, s - 8); }
  }
}
/** the contract: letterhead, typed lines, signature lines; `stamped` adds the red APPROVED stamp */
export function contractTex(stamped: boolean) {
  const W = 512, H = 680, c = canvas(W, H), g = c.getContext("2d")!, r = rng(91);
  g.fillStyle = "#f4efe2"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#1e3f7a"; g.font = "900 46px Georgia, serif"; g.textAlign = "center"; g.fillText("CONTRACT", W / 2, 80);
  g.fillStyle = "#555"; g.font = "600 20px Georgia, serif"; g.fillText("PROFESSIONAL PLAYER AGREEMENT", W / 2, 112);
  g.fillStyle = "#8a2a2a"; g.font = "700 26px Georgia, serif"; g.fillText("C. KAISER", W / 2, 152);
  for (let y = 190; y < H - 150; y += 22) { g.fillStyle = "rgba(40,40,50,0.55)"; g.fillRect(50, y, 120 + r() * 290, 6); }
  g.strokeStyle = "#333"; g.lineWidth = 2; g.beginPath(); g.moveTo(60, H - 80); g.lineTo(220, H - 80); g.moveTo(290, H - 80); g.lineTo(450, H - 80); g.stroke();
  g.strokeStyle = "#1e2a6a"; g.lineWidth = 3; g.beginPath(); g.moveTo(70, H - 88); for (let x = 70; x < 210; x += 10) g.lineTo(x, H - 88 - Math.sin(x * 0.15) * 12 - r() * 6); g.stroke();
  if (stamped) {
    g.save(); g.translate(W * 0.64, H * 0.6); g.rotate(-0.25); g.strokeStyle = "rgba(200,30,40,0.85)"; g.lineWidth = 8; g.strokeRect(-150, -48, 300, 96);
    g.fillStyle = "rgba(200,30,40,0.85)"; g.font = "900 54px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("SIGNED", 0, 4); g.restore();
  }
  const n = fbm(W, H, 92, 64, 4), img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < n.length; i++) { const k = 0.93 + n[i] * 0.1; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
  g.putImageData(img, 0, 0);
  return c;
}
/** a banknote (green, generic currency) */
export function noteTex() {
  const W = 256, H = 112, c = canvas(W, H), g = c.getContext("2d")!;
  g.fillStyle = "#9ec48a"; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#4e7a42"; g.lineWidth = 5; g.strokeRect(6, 6, W - 12, H - 12);
  g.fillStyle = "#6e9a5e"; g.beginPath(); g.ellipse(W / 2, H / 2, 30, 36, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2f5a2a"; g.font = "900 34px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("100", 44, 32); g.fillText("100", W - 44, H - 30);
  g.fillStyle = "#e8f2d8"; g.font = "900 40px Arial"; g.fillText("$", W / 2, H / 2 + 2);
  return c;
}
/** stadium scoreboard: "goals" mode = KAISER career goals 0; "score" mode = home - away */
export function scoreboardCanvas() { return canvas(1024, 512); }
export function paintScore(c: HTMLCanvasElement, mode: "goals" | "score", a: number, b: number, flash = false) {
  const W = c.width, H = c.height, g = c.getContext("2d")!;
  g.fillStyle = "#0d0f12"; g.fillRect(0, 0, W, H);
  g.textAlign = "center"; g.textBaseline = "middle";
  if (mode === "goals") {
    g.fillStyle = "#ffd25a"; g.font = "800 96px Poppins, Arial"; g.fillText("KAISER  #10", W / 2, H * 0.24);
    g.fillStyle = "#cfd6dc"; g.font = "700 70px Poppins, Arial"; g.fillText("CAREER GOALS", W / 2, H * 0.47);
    g.fillStyle = flash ? "#ff4a3a" : "#ffffff"; g.font = "900 200px Poppins, Arial"; g.fillText("0", W / 2, H * 0.76);
  } else {
    g.fillStyle = "#ffd25a"; g.font = "800 100px Poppins, Arial"; g.fillText("HOME", W * 0.25, H * 0.25); g.fillText("AWAY", W * 0.75, H * 0.25);
    g.fillStyle = "#ffffff"; g.font = "900 230px Poppins, Arial"; g.fillText(`${a} - ${b}`, W / 2, H * 0.66);
    g.fillStyle = "#ff8a3a"; g.font = "700 54px Poppins, Arial"; g.fillText("78'", W / 2, H * 0.9);
  }
  g.fillStyle = "rgba(0,0,0,0.45)";
  for (let x = 0; x < W; x += 8) g.fillRect(x, 0, 2, H);
  for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 2);
}
/** cloth banner painted by hand */
export function bannerTex(text: string, bg: string, fg: string) {
  const W = 1024, H = 220, c = canvas(W, H), g = c.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = fg; g.font = "900 150px Poppins, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
  g.save(); g.translate(W / 2, H / 2 + 6); g.rotate(-0.02); g.fillText(text, 0, 0); g.restore();
  for (const x of [60, W - 60]) { g.fillStyle = fg; g.beginPath(); g.arc(x, H / 2, 34, 0, Math.PI * 2); g.fill(); }
  const n = fbm(W, H, 93, 64, 4), img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < n.length; i++) { const k = 0.85 + n[i] * 0.22; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
  g.putImageData(img, 0, 0);
  return c;
}
/** tactics whiteboard */
export function boardTex() {
  const W = 512, H = 340, c = canvas(W, H), g = c.getContext("2d")!, r = rng(95);
  g.fillStyle = "#eef0ee"; g.fillRect(0, 0, W, H); g.strokeStyle = "#2a7a3a"; g.lineWidth = 4; g.strokeRect(30, 30, W - 60, H - 60); g.beginPath(); g.moveTo(W / 2, 30); g.lineTo(W / 2, H - 30); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 40, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 10; i++) { const x = 60 + r() * (W - 120), y = 60 + r() * (H - 120); g.strokeStyle = i % 2 ? "#c8202a" : "#1e3f7a"; g.lineWidth = 5; if (i % 2) { g.beginPath(); g.moveTo(x - 10, y - 10); g.lineTo(x + 10, y + 10); g.moveTo(x + 10, y - 10); g.lineTo(x - 10, y + 10); g.stroke(); } else { g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.stroke(); } }
  g.strokeStyle = "#1e3f7a"; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(90, 250); g.quadraticCurveTo(250, 90, 420, 160); g.stroke(); g.setLineDash([]);
  return c;
}
/** book spines for shelves */
export function booksTex(seed = 97) {
  const W = 512, H = 128, c = canvas(W, H), g = c.getContext("2d")!, r = rng(seed), cols = ["#7a2a2a", "#2a4a7a", "#3a6a3a", "#8a6a2a", "#4a3a2a", "#6a5a7a", "#a89a7a"];
  g.fillStyle = "#2a1c12"; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W;) { const w = 10 + r() * 18, h = 80 + r() * 44; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, H - h, w, h); g.fillStyle = "rgba(255,230,160,0.5)"; g.fillRect(x + 2, H - h + 12, w - 4, 3); g.fillRect(x + 2, H - 20, w - 4, 3); x += w + 1; }
  return c;
}
/** framed photo / poster */
export function posterTex(kind: "team" | "trophy" | "club", seed = 99) {
  const W = 256, H = 320, c = canvas(W, H), g = c.getContext("2d")!, r = rng(seed);
  g.fillStyle = kind === "club" ? "#1e3f7a" : "#d8cdb4"; g.fillRect(0, 0, W, H);
  if (kind === "team") {
    g.fillStyle = "#5a8a4a"; g.fillRect(0, H * 0.6, W, H * 0.4);
    for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) { const x = 30 + k * 48 + i * 20, y = H * 0.38 + i * 70; g.fillStyle = "#c8352e"; g.fillRect(x - 14, y, 28, 40); g.fillStyle = "#f4efe2"; g.beginPath(); g.arc(x, y - 10, 15, 0, Math.PI * 2); g.fill(); }
  } else if (kind === "trophy") {
    g.fillStyle = "#d8a93a"; g.beginPath(); g.moveTo(80, 80); g.lineTo(176, 80); g.quadraticCurveTo(170, 180, 128, 190); g.quadraticCurveTo(86, 180, 80, 80); g.fill(); g.fillRect(118, 190, 20, 50); g.fillRect(90, 240, 76, 20);
  } else {
    g.fillStyle = "#f4efe2"; g.beginPath(); g.moveTo(W / 2, 40); g.lineTo(W - 40, 90); g.lineTo(W - 60, 230); g.lineTo(W / 2, 280); g.lineTo(60, 230); g.lineTo(40, 90); g.closePath(); g.fill();
    g.fillStyle = "#c8352e"; for (let i = 0; i < 5; i++) g.fillRect(70 + i * 26, 100, 13, 140); g.fillStyle = "#1e3f7a"; g.font = "900 40px Georgia"; g.textAlign = "center"; g.fillText("FC", W / 2, 90);
  }
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * W, r() * H, 2, 2); }
  return c;
}
/** soft radial gradient sprite (glows, light pools, dust) */
export function glowTex(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
  const c = canvas(128, 128), g = c.getContext("2d")!, q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  q.addColorStop(0, inner); q.addColorStop(1, outer); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  return tex(c);
}
