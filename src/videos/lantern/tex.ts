// Procedural textures for the "lantern" look (realistic lit world behind flat 2D characters).
// Everything is drawn on canvases from seeded noise, so renders are deterministic and need no downloads.
import * as THREE from "three";

export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** tileable value-noise fbm, returns a Float32Array w*h in [0,1] */
export function fbm(w: number, h: number, seed: number, cell = 32, oct = 5, gain = 0.5): Float32Array {
  const out = new Float32Array(w * h);
  let amp = 1, tot = 0, c = cell;
  const r = rng(seed);
  for (let o = 0; o < oct; o++) {
    const gx = Math.max(1, Math.round(w / c)), gy = Math.max(1, Math.round(h / c));
    const g = new Float32Array(gx * gy).map(() => r());
    for (let y = 0; y < h; y++) {
      const fy = (y / h) * gy, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      const y1 = (y0 + 1) % gy;
      for (let x = 0; x < w; x++) {
        const fx = (x / w) * gx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % gx;
        const a = g[y0 * gx + x0], b = g[y0 * gx + x1], cc = g[y1 * gx + x0], d = g[y1 * gx + x1];
        out[y * w + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (cc + (d - cc) * sx) * sy);
      }
    }
    tot += amp; amp *= gain; c /= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

const hex = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

/** paint a canvas from noise through a colour ramp (stops: [t, hex]) */
function ramp(c: HTMLCanvasElement, n: Float32Array, stops: [number, string][], contrast = 1) {
  const g = c.getContext("2d")!, img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  const S = stops.map(([t, h]) => [t, ...hex(h)] as number[]);
  for (let i = 0; i < n.length; i++) {
    const v = Math.min(1, Math.max(0, (n[i] - 0.5) * contrast + 0.5));
    let k = 0; while (k < S.length - 2 && v > S[k + 1][0]) k++;
    const a = S[k], b = S[k + 1], t = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0] || 1)));
    d[i * 4] = a[1] + (b[1] - a[1]) * t; d[i * 4 + 1] = a[2] + (b[2] - a[2]) * t; d[i * 4 + 2] = a[3] + (b[3] - a[3]) * t; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

export const tex = (c: HTMLCanvasElement, rep: [number, number] = [1, 1], srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** mown pitch: soft broad mowing stripes + clumpy noise + worn patches */
export function grassTex() {
  const W = 1024, c = canvas(W, W), n = fbm(W, W, 11, 64, 6, 0.55), m = fbm(W, W, 12, 8, 3, 0.6);
  for (let i = 0; i < n.length; i++) n[i] = n[i] * 0.7 + m[i] * 0.3;
  ramp(c, n, [[0, "#3c5a26"], [0.45, "#557a34"], [0.7, "#6b8c40"], [1, "#8a9e52"]], 1.8);
  const g = c.getContext("2d")!;
  // fine blade speckle
  const r = rng(13);
  for (let i = 0; i < 60000; i++) {
    const x = r() * W, y = r() * W, l = 2 + r() * 5;
    g.strokeStyle = r() < 0.5 ? "rgba(30,50,18,0.35)" : "rgba(150,170,90,0.25)";
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 2, y - l); g.stroke();
  }
  return c;
}
/** stripes overlay for the pitch, one canvas across the whole pitch (no repeat) */
export function mowTex() {
  const c = canvas(1024, 64), g = c.getContext("2d")!;
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#ffffff" : "#c9d3b6"; g.fillRect(i * 64, 0, 64, 64); }
  return c;
}

export function concreteTex(seed = 21, base = ["#6d6a64", "#8d8982", "#a7a39a", "#bdb8ad"]) {
  const W = 512, c = canvas(W, W), n = fbm(W, W, seed, 128, 7, 0.6);
  ramp(c, n, [[0, base[0]], [0.4, base[1]], [0.65, base[2]], [1, base[3]]], 1.6);
  const g = c.getContext("2d")!, r = rng(seed + 1);
  // stains and pits
  for (let i = 0; i < 40; i++) {
    const x = r() * W, y = r() * W, rr = 10 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(40,36,30,${0.12 + r() * 0.12})`); gr.addColorStop(1, "rgba(40,36,30,0)");
    g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(30,28,25,${r() * 0.4})`; g.fillRect(r() * W, r() * W, 1.5, 1.5); }
  // a few hairline cracks
  g.strokeStyle = "rgba(35,32,28,0.45)"; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    let x = r() * W, y = r() * W; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { x += (r() - 0.5) * 30; y += (r() - 0.3) * 20; g.lineTo(x, y); }
    g.stroke();
  }
  return c;
}

export function paintedMetalTex(col: string, seed = 31) {
  const W = 256, c = canvas(W, W), n = fbm(W, W, seed, 64, 5, 0.55), [R, G, B] = hex(col);
  const g = c.getContext("2d")!, img = g.createImageData(W, W);
  for (let i = 0; i < n.length; i++) {
    const k = 0.82 + n[i] * 0.3;
    img.data[i * 4] = Math.min(255, R * k); img.data[i * 4 + 1] = Math.min(255, G * k); img.data[i * 4 + 2] = Math.min(255, B * k); img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** plastic stadium seat colour with a soft sheen and scuffs */
export function woodTex(seed = 41) {
  const W = 512, c = canvas(W, W / 4), g = c.getContext("2d")!, r = rng(seed);
  g.fillStyle = "#8a5a32"; g.fillRect(0, 0, W, W / 4);
  for (let i = 0; i < 90; i++) {
    const y = r() * (W / 4);
    g.strokeStyle = r() < 0.5 ? `rgba(60,34,16,${0.2 + r() * 0.35})` : `rgba(190,140,90,${0.15 + r() * 0.2})`;
    g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.5 + (r() - 0.5) * 1.5);
    g.stroke();
  }
  return c;
}

/** daytime sky: equirect-ish strip (u = azimuth, v = elevation 0 at bottom .. 90 at top) with soft cumulus */
export function skyTex() {
  const W = 2048, H = 512, c = canvas(W, H), g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, H, 0, 0);
  gr.addColorStop(0, "#e9dcc8"); gr.addColorStop(0.05, "#b7cbe0"); gr.addColorStop(0.16, "#7fa6d6"); gr.addColorStop(0.4, "#5287c9"); gr.addColorStop(1, "#2f62a8");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const n = fbm(W, H, 51, 256, 6, 0.55), img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) {
    const el = 1 - y / H, band = Math.max(0, 1 - Math.abs(el - 0.26) / 0.22); // clouds mostly low-mid sky
    for (let x = 0; x < W; x++) {
      const i = y * W + x, v = n[i], cov = Math.min(1, Math.max(0, (v - 0.47) * 4)) * band;
      if (cov <= 0) continue;
      const sh = Math.min(1, Math.max(0, (v - 0.6) * 4)); // denser = brighter tops
      const cr = 214 + 38 * sh, cg = 220 + 33 * sh, cb = 232 + 22 * sh;
      d[i * 4] = d[i * 4] * (1 - cov) + cr * cov; d[i * 4 + 1] = d[i * 4 + 1] * (1 - cov) + cg * cov; d[i * 4 + 2] = d[i * 4 + 2] * (1 - cov) + cb * cov;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** advertising board panel */
export function adTex(text: string, bg: string, fg: string, w = 1024, h = 128) {
  const c = canvas(w, h), g = c.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = `900 ${h * 0.62}px Poppins, Arial`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, w / 2, h * 0.54);
  // weathering
  const n = fbm(w, h, text.length * 7 + 3, 64, 4), img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < n.length; i++) { const k = 0.88 + n[i] * 0.2; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
  g.putImageData(img, 0, 0);
  return c;
}

/** classic black-and-white ball */
export function ballTex() {
  const W = 512, c = canvas(W, W / 2), g = c.getContext("2d")!;
  g.fillStyle = "#f4f2ec"; g.fillRect(0, 0, W, W / 2);
  const r = rng(61);
  for (let i = 0; i < 12; i++) {
    const x = (i % 6) * (W / 6) + (i >= 6 ? W / 12 : 0) + 20, y = i >= 6 ? W / 2 * 0.72 : W / 2 * 0.28;
    g.fillStyle = "#1b1b1b"; g.beginPath();
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + r(); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22 * 0.9); }
    g.fill();
  }
  return c;
}

/** scoreboard face (dot-matrix look) */
export function scoreTex(a: string, b: string, score: string) {
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext("2d")!;
  g.fillStyle = "#121417"; g.fillRect(0, 0, W, H);
  g.font = "800 110px Poppins, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#ffd25a"; g.fillText(a, W * 0.25, H * 0.28); g.fillText(b, W * 0.75, H * 0.28);
  g.fillStyle = "#ffffff"; g.font = "900 230px Poppins, Arial"; g.fillText(score, W / 2, H * 0.68);
  // LED grid
  g.fillStyle = "rgba(0,0,0,0.45)";
  for (let x = 0; x < W; x += 8) g.fillRect(x, 0, 2, H);
  for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 2);
  return c;
}
