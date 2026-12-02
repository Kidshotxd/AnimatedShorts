// Stadium test set for the "lantern" look: real-lit textured world (pitch with grass blades, concrete terraces,
// roof, seats, ad boards, dugout dressing) and flat 2D cards for every person (shared atlas for the crowd).
// Axes: the camera looks roughly +z at the bench and the stands. A camera looking +z has screen-right = world -x.
import * as THREE from "three";
import { adTex, ballTex, canvas, concreteTex, grassTex, paintedMetalTex, rng, scoreTex, skyTex, tex, woodTex } from "./tex";
import { drawFigure, FEET, Look, Pose } from "./figure";

export const UNIT = 1.75 / 980;               // metres per design unit (standing figure = 1.75 m)
export const CARD_W = 600 * UNIT, CARD_H = 1000 * UNIT;
export const rowZ = (r: number) => 3.6 + 0.8 * r, rowY = (r: number) => 1.25 + 0.42 * r;
export const ROWS = 12;
export const KAISER: [number, number] = [0, 0.05];
export const BENCH_Z = 0.32;

const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, shadow = true) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = shadow; b.receiveShadow = true; return b;
};
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; return c;
};


/** cards are lit like the world: Lambert with a fixed normal half-way between the sun and the lens, so they take
 *  the sun's colour, the sky fill and real cast shadows (roof, neighbours), plus a soft top-to-bottom form shade */
export function litCard(map: THREE.Texture, uN: { value: THREE.Vector3 }, form = true, vcol = false) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: vcol });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uN = uN;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform vec3 uN;")
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = uN;");
    if (form) sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>",
      "#include <map_fragment>\n  diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.08, 0.7, vMapUv.y));");
  };
  m.customProgramCacheKey = () => "litCard" + (form ? 1 : 0) + (vcol ? 1 : 0);
  return m;
}
const Y = new THREE.Vector3(0, 1, 0), tmpN = new THREE.Vector3();
/** object-space normal for a card turned by yaw: between the sun and the camera, so N.L ~ 0.8 in full sun */
export const cardNormal = (out: THREE.Vector3, sun: THREE.Vector3, toCam: THREE.Vector3, yaw: number) =>
  out.copy(tmpN.copy(toCam).setY(0).normalize().multiplyScalar(0.8).add(sun).add(Y.clone().multiplyScalar(0.15)).normalize()).applyAxisAngle(Y, -yaw);

/** a 2D person: a camera-facing colour card, an invisible sun-facing card that casts the shadow, a contact blob */
export class Card {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly caster: THREE.Mesh;
  readonly tex: THREE.CanvasTexture;
  readonly cv: HTMLCanvasElement;
  readonly uN = { value: new THREE.Vector3(0, 0, 1) };
  constructor(readonly look: Look, res = 1, public x = 0, public z = 0, public scale = 1) {
    this.cv = canvas(Math.round(600 * res), Math.round(1000 * res));
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(CARD_W * scale, CARD_H * scale);
    geo.translate(0, CARD_H * scale * (FEET / 1000 - 0.5), 0); // soles at the group origin
    this.mesh = new THREE.Mesh(geo, litCard(this.tex, this.uN));
    this.mesh.receiveShadow = true;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.45, side: THREE.DoubleSide });
    this.caster = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.caster.castShadow = true; this.caster.customDepthMaterial = depth;
    const blob = new THREE.Mesh(new THREE.CircleGeometry(0.28 * scale, 32), blobMat());
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.006; blob.scale.set(1.25, 0.6, 1);
    this.group.add(this.mesh, this.caster, blob);
    this.group.position.set(x, 0, z);
  }
  draw(p: Pose) { drawFigure(this.cv, this.look, p); this.tex.needsUpdate = true; }
  face(cam: THREE.Camera, sun: THREE.Vector3) {
    const p = this.group.position, yaw = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
    this.mesh.rotation.y = yaw;
    cardNormal(this.uN.value, sun, new THREE.Vector3(cam.position.x - p.x, 0, cam.position.z - p.z), yaw);
    // the shadow caster stands a little behind the card (away from the sun) so it never shades its own card
    this.caster.rotation.y = Math.atan2(sun.x, sun.z);
    this.caster.position.set(-sun.x, 0, -sun.z).normalize().multiplyScalar(0.3 * this.scale);
  }
}
let BLOB: THREE.Material | null = null;
const blobMat = () => {
  if (BLOB) return BLOB;
  const c = canvas(128, 128), g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(0.6, "rgba(0,0,0,0.22)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  BLOB = new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false });
  return BLOB;
};

// ---------------- crowd palette ----------------
const RED = "#c8352e", WHITE = "#efe9df", BLACK = "#1d1b1a";
const HAIRS = ["#1c1612", "#3a2618", "#6b4a2a", "#1c1612", "#8a8580", "#2a201a"];
export const fanLook = (i: number): Look => {
  const r = rng(i * 13 + 7), k = r();
  const shirt: Look["shirt"] = k < 0.35 ? { kind: "stripesV", a: RED, b: WHITE, w: 30 } : k < 0.6 ? { kind: "solid", a: RED }
    : k < 0.72 ? { kind: "solid", a: WHITE } : k < 0.8 ? { kind: "check", a: "#3d5f8f", b: "#d8d2c2", w: 22 }
    : k < 0.9 ? { kind: "solid", a: ["#2f6f5a", "#d9a441", "#6a4a8a", "#3b5b9a"][Math.floor(r() * 4)] } : { kind: "stripesH", a: RED, b: BLACK, w: 26 };
  const hs = r();
  return {
    seed: i * 31 + 3, shirt, blush: r() < 0.3, moustache: r() < 0.2 ? "#2a1e16" : undefined,
    hair: hs < 0.15 ? { col: "#000", style: "bald" } : hs < 0.35 ? { col: "#222", style: "cap", cap: [RED, "#2b4a8a", WHITE, "#2f6f5a"][Math.floor(r() * 4)] }
      : { col: HAIRS[Math.floor(r() * HAIRS.length)], style: r() < 0.4 ? "curly" : "short" },
    headW: 0.92 + r() * 0.16, bodyW: 0.9 + r() * 0.25,
  };
};
const FAN_N = 36, ATL_C = 12, ATL_R = 6, CELL_W = 200, CELL_H = 333;
/** atlas: each fan drawn twice (sitting calm / cheering, arms up) */
function crowdAtlas() {
  const c = canvas(ATL_C * CELL_W, ATL_R * CELL_H), g = c.getContext("2d")!, cell = canvas(CELL_W, CELL_H + 1);
  for (let i = 0; i < FAN_N; i++) {
    for (let v = 0; v < 2; v++) {
      const L = fanLook(i), r = rng(i * 5 + v);
      const p: Pose = v === 0
        ? { seated: true, expr: (["smug", "bored", "grin", "angry"] as const)[i % 4], armL: { a: 14, e: 40 }, armR: { a: 14, e: 40 }, turn: r() - 0.5 }
        : { seated: true, expr: i % 3 ? "cheer" : "shock", armL: { a: 150 + r() * 25, e: 10 }, armR: { a: 150 + r() * 25, e: -10 }, headTilt: (r() - 0.5) * 14 };
      drawFigure(cell, L, p);
      const k = i * 2 + v;
      g.drawImage(cell, (k % ATL_C) * CELL_W, Math.floor(k / ATL_C) * CELL_H);
    }
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true;
  return t;
}

// ---------------- grass blades ----------------
function grassBlades(x0: number, x1: number, z0: number, z1: number, n: number, seed: number) {
  const r = rng(seed), pos = new Float32Array(n * 9), col = new Float32Array(n * 9), nrm = new Float32Array(n * 9), sway = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), h = 0.035 + r() * 0.06, w = 0.006 + r() * 0.006, a = r() * Math.PI;
    const dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = (r() - 0.5) * 0.03, lz = (r() - 0.5) * 0.03;
    pos.set([x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz], i * 9);
    // mowing stripes: 5 m bands along z
    const band = Math.floor((z + 100) / 5) % 2 ? 1.0 : 0.86;
    c.setHSL(0.24 + r() * 0.04, 0.38 + r() * 0.12, (0.2 + r() * 0.1) * band); const base = c.clone().multiplyScalar(0.55);
    col.set([base.r, base.g, base.b, base.r, base.g, base.b, c.r * 1.25, c.g * 1.25, c.b * 1.1], i * 9);
    for (let k = 0; k < 3; k++) { nrm.set([(r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3], i * 9 + k * 3); sway[i * 3 + k] = k === 2 ? 1 : 0; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3)); geo.setAttribute("sway", new THREE.BufferAttribute(sway, 1));
  const m = std({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
  const uT = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float sway; uniform float uT;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.x += sway * 0.012 * sin(uT * 2.1 + position.x * 1.7 + position.z * 0.9);");
  };
  const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true;
  return { mesh, uT };
}

export class Stadium {
  readonly root = new THREE.Group();
  readonly sun = new THREE.DirectionalLight("#ffc68e", 4.4);
  readonly sunDir = new THREE.Vector3(-0.68, 0.36, -0.64).normalize();
  readonly kaiser: Card;
  readonly mates: Card[] = [];
  readonly fans: { m: THREE.Mesh; caster: THREE.Mesh; x: number; z: number; ph: number; cheer: number; i: number }[] = [];
  readonly ball: THREE.Mesh;
  private grass: { uT: { value: number } };
  private atlasGeo: THREE.PlaneGeometry[] = [];
  private fanMat: THREE.MeshLambertMaterial;
  private fanN = { value: new THREE.Vector3(0, 0, 1) };

  constructor() {
    const R = this.root;
    // ----- light & air -----
    this.sun.position.copy(this.sunDir).multiplyScalar(60);
    this.sun.target.position.set(0, 0, 6);
    this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 160;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 3;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#86a6da", "#6a5a48", 1.15));

    // sky dome
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex(skyTex()), side: THREE.BackSide, fog: false, toneMapped: true }));
    (sky.material as THREE.MeshBasicMaterial).color.setScalar(1.15);
    sky.position.y = -20; R.add(sky);

    // ----- pitch -----
    const gt = tex(grassTex(), [6, 6]);
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), std({ map: gt, roughness: 1 }));
    pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0, -38.8); pitch.receiveShadow = true; R.add(pitch);
    gt.repeat.set(140 / 6, 80 / 6);
    // mowing stripes: big multiplicative bands
    const stripeC = canvas(4, 64), sg = stripeC.getContext("2d")!;
    for (let i = 0; i < 16; i++) { sg.fillStyle = i % 2 ? "#ffffff" : "#c4ceb0"; sg.fillRect(0, i * 4, 4, 4); }
    const st = tex(stripeC); st.magFilter = THREE.LinearFilter;
    const stripes = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), new THREE.MeshBasicMaterial({ map: st, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true }));
    stripes.rotation.x = -Math.PI / 2; stripes.position.set(0, 0.002, -38.8); R.add(stripes);
    const lineM = std({ color: "#e9e6dc", roughness: 0.9 });
    const touch = new THREE.Mesh(new THREE.PlaneGeometry(140, 0.12), lineM); touch.rotation.x = -Math.PI / 2; touch.position.set(0, 0.004, -1.1); touch.receiveShadow = true; R.add(touch);
    const half = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 80), lineM); half.rotation.x = -Math.PI / 2; half.position.set(-6, 0.004, -40); half.receiveShadow = true; R.add(half);
    const blades = grassBlades(-6, 6, -9, 1.3, 260000, 5); R.add(blades.mesh); this.grass = blades;

    // apron + track between pitch and stands
    const conc = tex(concreteTex(), [1, 1]);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(140, 2.2), std({ map: conc, roughness: 0.95 }));
    (apron.material as THREE.MeshStandardMaterial).map!.repeat.set(40, 1);
    apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.01, 2.5); apron.receiveShadow = true; R.add(apron);

    // ----- ad boards -----
    const ads: [string, string, string][] = [["GOL COLA", "#c8352e", "#ffffff"], ["RIO BANK", "#1e3f7a", "#ffd25a"], ["SAMBA OIL", "#f2b632", "#1d1b1a"],
      ["COPA TV", "#ffffff", "#1e3f7a"], ["PNEUS FORTE", "#1d1b1a", "#f2b632"], ["CAFE AURORA", "#5b3a22", "#f3e5c8"]];
    for (let i = 0; i < 14; i++) {
      const [t, bg, fg] = ads[i % ads.length];
      const m = std({ map: tex(adTex(t, bg, fg)), roughness: 0.55 });
      const back = std({ color: "#2a2b2e", roughness: 0.6 });
      // box material 5 is the -z face, the one that looks at the pitch
      const b = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.9, 0.08), [back, back, back, back, back, m]);
      b.position.set(-38 + i * 6, 0.45, 1.6); b.castShadow = b.receiveShadow = true;
      R.add(b);
    }

    // ----- stands -----
    const concM = std({ map: tex(concreteTex(22), [8, 0.4]), roughness: 0.92 });
    const concDark = std({ map: tex(concreteTex(23, ["#4f4c47", "#66625b", "#7a766e", "#8d897f"]), [4, 4]), roughness: 0.95 });
    R.add(box(80, 1.25, 0.35, concM, 0, 0.62, rowZ(0) - 0.55)); // front wall
    const yellow = std({ color: "#d8b43a", roughness: 0.7 });
    for (let r = 0; r < ROWS; r++) {
      const y = rowY(r), z = rowZ(r);
      R.add(box(80, y, 0.8, concM, 0, y / 2, z));
      const nose = box(80, 0.03, 0.06, yellow, 0, y + 0.015, z - 0.38, false); R.add(nose);
    }
    // back wall + roof
    const top = rowY(ROWS - 1), back = rowZ(ROWS - 1) + 0.6;
    R.add(box(80, 2.2, 0.4, concDark, 0, top + 1.1, back));
    const roofY = top + 2.2;
    const steel = std({ map: tex(paintedMetalTex("#8e9399")), roughness: 0.5, metalness: 0.5 });
    // floodlight towers behind the stand: lattice mast + lamp bank
    const lampM = std({ color: "#f4f1e6", emissive: "#fff6dd", emissiveIntensity: 0.2, roughness: 0.3 });
    for (const x of [-17, 15]) {
      const tw = new THREE.Group(), H = 24;
      for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) tw.add(box(0.16, H, 0.16, steel, dx * (1 - 0.5), H / 2, dz * 0.5));
      for (let y = 1.5; y < H; y += 2.2) { tw.add(box(0.7, 0.06, 0.06, steel, 0, y, -0.3)); tw.add(box(0.06, 0.06, 0.7, steel, -0.3, y + 1.1, 0)); }
      const bank = new THREE.Group();
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) bank.add(box(0.62, 0.5, 0.2, lampM, (i - 2) * 0.7, j * 0.58, 0, false));
      bank.add(box(3.7, 1.9, 0.1, steel, 0, 0.58, 0.16));
      bank.position.set(0, H + 0.6, -0.2); bank.rotation.x = 0.3; tw.add(bank);
      tw.position.set(x, 0, back + 2.5); R.add(tw);
    }
    // railings and aisles
    const rail = std({ color: "#c9ccd0", roughness: 0.35, metalness: 0.7 });
    for (const ax of [-15, -3, 9, 21]) {
      for (let r = 0; r < ROWS; r += 1) R.add(box(1.1, 0.05, 0.8, yellow, ax, rowY(r) + 0.01, rowZ(r), false));
      const len = Math.hypot(rowZ(ROWS - 1) - rowZ(0), top - rowY(0)), ang = Math.atan2(top - rowY(0), rowZ(ROWS - 1) - rowZ(0));
      for (const s of [-0.6, 0.6]) {
        const t = cyl(0.025, 0.025, len, rail, ax + s, (rowY(0) + top) / 2 + 1.0, (rowZ(0) + rowZ(ROWS - 1)) / 2, 8);
        t.rotation.x = Math.PI / 2 - ang; R.add(t);
      }
    }
    const frontRail = cyl(0.03, 0.03, 80, rail, 0, 1.25 + 0.95, rowZ(0) - 0.55, 8); frontRail.rotation.z = Math.PI / 2; R.add(frontRail);
    for (let x = -38; x <= 38; x += 2) R.add(cyl(0.02, 0.02, 0.95, rail, x, 1.25 + 0.47, rowZ(0) - 0.55, 6));

    // seats (instanced) + crowd cards
    const seatGeo = new THREE.BoxGeometry(0.44, 0.34, 0.36); seatGeo.translate(0, 0.17, 0);
    const backGeo = new THREE.BoxGeometry(0.44, 0.38, 0.05); backGeo.translate(0, 0.36, 0.16);
    const seatMat = std({ roughness: 0.45 });
    const SX = 0.56, NX = Math.floor(30 / SX);
    const seats = new THREE.InstancedMesh(seatGeo, seatMat, NX * ROWS), backs = new THREE.InstancedMesh(backGeo, seatMat, NX * ROWS);
    seats.castShadow = backs.castShadow = seats.receiveShadow = backs.receiveShadow = true;
    const atlas = crowdAtlas();
    this.fanMat = litCard(atlas, this.fanN, false, true);
    const fanDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.45, side: THREE.DoubleSide });
    const casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), r = rng(99);
    let k = 0;
    for (let row = 0; row < ROWS; row++) for (let i = 0; i < NX; i++) {
      const x = -15 + i * SX + (row % 2) * 0.12, y = rowY(row), z = rowZ(row) + 0.12;
      if ([-15, -3, 9, 21].some((a) => Math.abs(x - a) < 0.75)) continue;
      m4.makeTranslation(x, y, z);
      seats.setMatrixAt(k, m4); backs.setMatrixAt(k, m4);
      // seat colours spell red/white blocks
      col.set(((Math.floor((x + 40) / 4) + row) % 3 === 0) ? "#e9e4da" : "#b3302b"); seats.setColorAt(k, col); backs.setColorAt(k, col);
      k++;
      if (r() < 0.72) {
        const fi = Math.floor(r() * FAN_N), s = 0.78 + r() * 0.1;
        const geo = new THREE.PlaneGeometry(CARD_W * s, CARD_H * s);
        geo.translate(0, CARD_H * s * (FEET / 1000 - 0.5), 0);
        const tint = 0.9 + r() * 0.14;
        const c3 = new Float32Array(12).fill(tint); geo.setAttribute("color", new THREE.BufferAttribute(c3, 3));
        const fan = new THREE.Mesh(geo, this.fanMat);
        const caster = new THREE.Mesh(geo, casterMat); caster.castShadow = true; caster.customDepthMaterial = fanDepth;
        // seated: hips on the seat, feet on the step below
        const yy = y + 0.02;
        fan.position.set(x, yy, z - 0.05); fan.receiveShadow = true;
        const away = new THREE.Vector3(-this.sunDir.x, 0, -this.sunDir.z).normalize().multiplyScalar(0.25);
        caster.position.copy(fan.position).add(away);
        R.add(fan, caster);
        this.fans.push({ m: fan, caster, x, z, ph: r() * 6.28, cheer: r(), i: fi });
        this.setFanCell(fan, fi * 2);
      }
    }
    seats.count = backs.count = k; R.add(seats, backs);

    // flags waving in the crowd
    const flagCols = [[RED, WHITE], [WHITE, RED], [RED, BLACK]];
    for (let i = 0; i < 6; i++) {
      const fc = canvas(256, 160), fg = fc.getContext("2d")!, [a, b] = flagCols[i % 3];
      fg.fillStyle = a; fg.fillRect(0, 0, 256, 160); fg.fillStyle = b; fg.fillRect(0, 55, 256, 50);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0, 12, 4), std({ map: tex(fc), side: THREE.DoubleSide, roughness: 0.9 }));
      const row = 3 + ((i * 5) % 13), x = -12 + i * 4.6;
      flag.position.set(x + 0.8, rowY(row) + 2.3, rowZ(row)); flag.castShadow = true; flag.userData.wave = i;
      R.add(flag, cyl(0.02, 0.02, 2.6, rail, x, rowY(row) + 1.4, rowZ(row), 6));
      this.flags.push(flag);
    }
    // banner on the front wall
    const bc = canvas(1024, 160), bg = bc.getContext("2d")!;
    bg.fillStyle = WHITE; bg.fillRect(0, 0, 1024, 160); bg.fillStyle = RED; bg.font = "900 110px Poppins, Arial"; bg.textAlign = "center"; bg.textBaseline = "middle"; bg.fillText("VAMOS RIO!", 512, 86);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.95, 16, 2), std({ map: tex(bc), roughness: 0.95 }));
    banner.position.set(-4.5, 0.75, rowZ(0) - 0.75); banner.rotation.y = Math.PI; banner.receiveShadow = true; R.add(banner);

    // scoreboard on the roof
    const scb = new THREE.Mesh(new THREE.BoxGeometry(7, 3.2, 0.4), [steel, steel, steel, steel, steel, std({ color: "#111", emissive: "#ffffff", emissiveMap: tex(scoreTex("HOME", "AWAY", "0 - 0")), emissiveIntensity: 1.1 })]);
    scb.position.set(-2.2, roofY + 2.0, back + 0.4); scb.castShadow = true; R.add(scb);
    R.add(box(0.3, 2.0, 0.3, steel, -4.2, roofY + 0.4, back + 0.4), box(0.3, 2.0, 0.3, steel, -0.2, roofY + 0.4, back + 0.4));

    // ----- dugout: bench, back wall, kit dressing -----
    const wood = std({ map: tex(woodTex(), [3, 1]), roughness: 0.7 });
    const benchY = 0.46;
    R.add(box(3.6, 0.06, 0.42, wood, 0, benchY, BENCH_Z));
    R.add(box(3.6, 0.42, 0.05, wood, 0, benchY + 0.3, BENCH_Z + 0.22));
    const metal = std({ color: "#3b3e42", roughness: 0.45, metalness: 0.6 });
    for (const x of [-1.6, -0.5, 0.5, 1.6]) R.add(box(0.05, benchY, 0.05, metal, x, benchY / 2, BENCH_Z - 0.15), box(0.05, benchY + 0.5, 0.05, metal, x, (benchY + 0.5) / 2, BENCH_Z + 0.2));
    // perspex dugout shell: frame + translucent panels
    const glass = new THREE.MeshStandardMaterial({ color: "#cfe0ea", transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.1, depthWrite: false });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 4.2, 24, 1, true, -Math.PI / 2, Math.PI), glass);
    shell.rotation.z = Math.PI / 2; shell.position.set(0, 0.25, BENCH_Z + 0.35); shell.scale.set(1, 1, 0.55);
    R.add(shell);
    for (const x of [-2.1, 2.1]) { const arc = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.035, 8, 24, Math.PI), metal); arc.rotation.y = Math.PI / 2; arc.position.set(x, 0.25, BENCH_Z + 0.35); arc.scale.set(0.55, 1, 1); arc.castShadow = true; R.add(arc); }
    // kit bag, bottles, cones, ball net
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 12), std({ color: "#1f3e7a", roughness: 0.8 }));
    bag.rotation.z = Math.PI / 2; bag.position.set(-1.25, 0.2, BENCH_Z - 0.55); bag.castShadow = true; R.add(bag);
    const bottleM = std({ color: "#e8eef2", roughness: 0.25 }), capM = std({ color: RED, roughness: 0.4 });
    const crate = box(0.46, 0.26, 0.34, std({ color: "#c43a2c", roughness: 0.6 }), 1.25, 0.13, BENCH_Z - 0.6); R.add(crate);
    for (let i = 0; i < 6; i++) { const bx = 1.08 + (i % 3) * 0.16, bz = BENCH_Z - 0.68 + Math.floor(i / 3) * 0.16; R.add(cyl(0.035, 0.035, 0.24, bottleM, bx, 0.38, bz, 10), cyl(0.02, 0.02, 0.04, capM, bx, 0.52, bz, 8)); }
    const coneM = std({ color: "#f07a1e", roughness: 0.55 });
    for (let i = 0; i < 5; i++) R.add(cyl(0.012, 0.09, 0.19, coneM, -2.6 + i * 0.12, 0.095 + i * 0.03, -0.6, 14));
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.36), std({ color: "#f2efe6", roughness: 1 })); towel.position.set(1.15, benchY + 0.04, BENCH_Z); towel.rotation.y = 0.2; towel.castShadow = true; R.add(towel);

    // ----- people -----
    const kaiserLook: Look = { seed: 7, shirt: { kind: "stripesV", a: RED, b: WHITE, w: 36 }, shorts: "#ffffff", socks: RED, boots: BLACK, collar: WHITE, number: "10",
      hair: { col: "#1f1510", style: "curly" }, moustache: "#1f1510", blush: true };
    this.kaiser = new Card(kaiserLook, 2, KAISER[0], KAISER[1]);
    R.add(this.kaiser.group);
    const m1: Look = { seed: 21, shirt: { kind: "stripesV", a: RED, b: WHITE, w: 36 }, shorts: "#ffffff", socks: RED, collar: WHITE, number: "7", hair: { col: "#3a2618", style: "short" } };
    const m2: Look = { seed: 33, shirt: { kind: "stripesV", a: RED, b: WHITE, w: 36 }, shorts: "#ffffff", socks: RED, collar: WHITE, number: "4", hair: { col: "#111", style: "bald" }, headW: 1.06 };
    this.mates.push(new Card(m1, 1.2, -1.05, 0.06), new Card(m2, 1.2, 1.1, 0.06));
    for (const m of this.mates) R.add(m.group);

    // ----- the ball -----
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 16), std({ map: tex(ballTex()), roughness: 0.45 }));
    this.ball.castShadow = true; R.add(this.ball);

    R.traverse((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).receiveShadow && o !== sky && !o.userData.noRecv) (o as THREE.Mesh).receiveShadow = true; });
  }
  readonly flags: THREE.Mesh[] = [];

  private setFanCell(m: THREE.Mesh, k: number) {
    const uv = (m.geometry as THREE.BufferGeometry).getAttribute("uv") as THREE.BufferAttribute;
    const u0 = (k % ATL_C) / ATL_C, u1 = u0 + 1 / ATL_C, v1 = 1 - Math.floor(k / ATL_C) / ATL_R, v0 = v1 - (CELL_H / (CELL_H)) / ATL_R;
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
    m.userData.cell = k;
  }

  /** per frame: billboards face the lens, crowd bobs and cheers, flags wave */
  update(t: number, cam: THREE.Camera, cheer: number) {
    this.grass.uT.value = t;
    const sun = this.sunDir;
    for (const c of [this.kaiser, ...this.mates]) c.face(cam, sun);
    const casterYaw = Math.atan2(sun.x, sun.z), fy = Math.atan2(cam.position.x, cam.position.z - 8);
    cardNormal(this.fanN.value, sun, new THREE.Vector3(cam.position.x, 0, cam.position.z - 8), fy);
    for (const f of this.fans) {
      f.m.rotation.y = Math.atan2(cam.position.x - f.x, cam.position.z - f.z);
      f.caster.rotation.y = casterYaw;
      const up = f.cheer < cheer && Math.sin(t * 5 + f.ph) > -0.6 ? 1 : 0;
      const k = f.i * 2 + up;
      if (f.m.userData.cell !== k) this.setFanCell(f.m, k);
      const bob = up ? Math.abs(Math.sin(t * 6 + f.ph)) * 0.06 : Math.sin(t * 1.3 + f.ph) * 0.008;
      f.m.position.y = f.caster.position.y = rowY(Math.round((f.z - 0.12 - 3.6) / 0.8)) + 0.02 + bob;
    }
    for (const fl of this.flags) {
      const p = fl.geometry.getAttribute("position") as THREE.BufferAttribute, base = fl.userData.base ?? (fl.userData.base = (p.array as Float32Array).slice());
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3] + 0.8;
        p.setZ(i, Math.sin(t * 5 + x * 3 + fl.userData.wave) * 0.12 * x);
      }
      p.needsUpdate = true; fl.geometry.computeVertexNormals();
    }
  }
}
