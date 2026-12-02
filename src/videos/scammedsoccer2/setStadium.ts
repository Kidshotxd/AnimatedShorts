// The stadium in the lantern look, laid out on story.ts's numbers: pitch at z < 0, tartan track, the dugout at BENCH_Z,
// the fence at FENCE_Z, 20 concrete terraces from ROW0_Z with seats and a lit card crowd (one instanced mesh off an
// atlas), the owner's glass box, the scoreboard on posts, floodlight towers, open sky.
// Light: a low warm sun from behind the camera's right (cameras look +z, so screen-right = world -x), cool sky fill,
// floodlights on. Cards and crowd take the sun colour and cast/receive real shadows.
import * as THREE from "three";
import { adTex, ballTex, canvas, concreteTex, grassTex, paintedMetalTex, rng, skyTex, tex, woodTex } from "../lantern/tex";
import { drawFigure, FEET, Look, Pose } from "../lantern/figure";
import { fanLook } from "../lantern/stadium";
import { std, box, bxx, cyl, floor, rep, plasterTex, bannerTex, scoreboardCanvas, paintScore, glowTex } from "./kit";
import { BENCH_Z, SEAT_Y, FENCE_Z, FENCE_H, ROW0_Z, ROW_D, ROWS, rowZ, rowY, BOX, SCB, SCB_W, SCB_H, BANNER, T_ZERO, T_WALL } from "./story";
import { UNIT, FR, FR_H } from "./actor";

export type Grade = { sat: number; contrast: number; lift: [number, number, number]; gain: [number, number, number]; vig: number };
export interface SetPiece {
  root: THREE.Group;
  key: THREE.Vector3;      // direction toward the key light (cards' lighting normal leans toward it)
  fog: THREE.FogExp2; bg: THREE.Color;
  grade: Grade; bloom: number; exposure: number;
  update(id: number, t: number, cam: THREE.PerspectiveCamera, look: THREE.Vector3): void;
}

const RED = "#c8352e", WHITE = "#efe9df", BLACK = "#1d1b1a";

// ---------------- the crowd: one instanced lit card mesh, cells from an atlas ----------------
// cells use the same margin frame as the actors (FR), so cheering arms and hair never clip at the cell edge
const FAN_N = 40, AC = 10, AR = 8, CW = 180, CH = 260;
function crowdAtlas() {
  const c = canvas(AC * CW, AR * CH), g = c.getContext("2d")!, cell = canvas(CW, CH);
  for (let i = 0; i < FAN_N; i++) for (let v = 0; v < 2; v++) {
    const L = fanLook(i + 3), r = rng(i * 5 + v);
    const p: Pose = v === 0
      ? { seated: true, expr: (["smug", "bored", "grin", "stern", "content"] as const)[i % 5], armL: { a: 14, e: 40 }, armR: { a: 14, e: 40 }, turn: r() - 0.5 }
      : { seated: true, expr: i % 3 ? "cheer" : "shout", armL: { a: 150 + r() * 25, e: 10 }, armR: { a: 150 + r() * 25, e: -10 }, headTilt: (r() - 0.5) * 14 };
    drawFigure(cell, L, p, FR);
    const k = i * 2 + v;
    g.drawImage(cell, (k % AC) * CW, Math.floor(k / AC) * CH);
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
/** Lambert card material for instances: world-space lighting normal (uNw), per-instance atlas cell + tint */
function crowdMat(map: THREE.Texture, uNw: { value: THREE.Vector3 }) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNw = uNw; sh.uniforms.uCell = { value: new THREE.Vector2(1 / AC, 1 / AR) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 iCell; uniform vec3 uNw; uniform vec2 uCell; varying float vTint;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n  vTint = iCell.z;\n#ifdef USE_MAP\n  vMapUv = vec2(uv.x * uCell.x + iCell.x, uv.y * uCell.y + iCell.y);\n#endif")
      .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\n  transformedNormal = normalize((viewMatrix * vec4(uNw, 0.0)).xyz);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTint;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n  diffuseColor.rgb *= vTint;");
  };
  m.customProgramCacheKey = () => "crowdCard";
  return m;
}
function crowdDepth(map: THREE.Texture) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCell = { value: new THREE.Vector2(1 / AC, 1 / AR) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 iCell; uniform vec2 uCell;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = vec2(uv.x * uCell.x + iCell.x, uv.y * uCell.y + iCell.y);\n#endif");
  };
  m.customProgramCacheKey = () => "crowdDepth";
  return m;
}

// ---------------- grass blades (as in the look test) ----------------
function grassBlades(x0: number, x1: number, z0: number, z1: number, n: number, seed: number) {
  const r = rng(seed), pos = new Float32Array(n * 9), col = new Float32Array(n * 9), nrm = new Float32Array(n * 9), sway = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), h = 0.035 + r() * 0.06, w = 0.006 + r() * 0.006, a = r() * Math.PI;
    const dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = (r() - 0.5) * 0.03, lz = (r() - 0.5) * 0.03;
    pos.set([x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz], i * 9);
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

/** tartan running track with lane lines along x */
function trackTex() {
  const W = 512, c = canvas(W, W), g = c.getContext("2d")!, r = rng(301);
  g.fillStyle = "#8e3e2e"; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 26000; i++) { g.fillStyle = r() < 0.5 ? "rgba(40,10,5,0.25)" : "rgba(220,150,120,0.18)"; g.fillRect(r() * W, r() * W, 2, 2); }
  return c;
}
/** chain-link fence mesh (alpha) */
function meshTex() {
  const W = 128, c = canvas(W, W), g = c.getContext("2d")!;
  g.clearRect(0, 0, W, W); g.strokeStyle = "rgba(200,204,208,1)"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(W, W); g.moveTo(W, 0); g.lineTo(0, W); g.stroke();
  return c;
}

export class StadiumSet implements SetPiece {
  readonly root = new THREE.Group();
  readonly sun = new THREE.DirectionalLight("#ffc48a", 4.6);
  readonly key = new THREE.Vector3(-0.6, 0.34, -0.72).normalize();
  readonly fog = new THREE.FogExp2("#c8c2b8", 0.0065);
  readonly bg = new THREE.Color("#c3cfd9");
  readonly grade: Grade = { sat: 0.95, contrast: 1.08, lift: [0.012, 0.018, 0.04], gain: [1.04, 1.0, 0.94], vig: 0.3 };
  readonly bloom = 0.25; readonly exposure = 1.0;
  readonly hookBall: THREE.Mesh; readonly runBall: THREE.Mesh;
  private grass: { uT: { value: number } };
  private crowd: THREE.InstancedMesh; private crowdC: THREE.InstancedMesh;
  private fans: { x: number; y: number; z: number; s: number; i: number; ph: number; k: number }[] = [];
  private iCell: THREE.InstancedBufferAttribute;
  private uNw = { value: new THREE.Vector3(0, 0, 1) };
  private flags: THREE.Mesh[] = [];
  private scbC = scoreboardCanvas(); private scbT: THREE.CanvasTexture; private scbKey = "";
  private sky: THREE.Mesh;

  constructor() {
    const R = this.root;
    // ----- light & air -----
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 3;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#86a6da", "#6a5a48", 1.1));
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex(skyTex()), side: THREE.BackSide, fog: false }));
    (this.sky.material as THREE.MeshBasicMaterial).color.setScalar(1.12);
    this.sky.position.y = -20; R.add(this.sky);

    // ----- pitch -----
    const gt = tex(grassTex(), [140 / 6, 80 / 6]);
    R.add(floor(140, 80, std({ map: gt, roughness: 1 }), 0, 0, -39.4));
    const sc = canvas(4, 64), sg = sc.getContext("2d")!;
    for (let i = 0; i < 16; i++) { sg.fillStyle = i % 2 ? "#ffffff" : "#c4ceb0"; sg.fillRect(0, i * 4, 4, 4); }
    const stripes = floor(140, 80, new THREE.MeshBasicMaterial({ map: tex(sc), blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true }), 0, 0.002, -39.4);
    R.add(stripes);
    const lineM = std({ color: "#e9e6dc", roughness: 0.9 });
    R.add(floor(105, 0.12, lineM, 0, 0.005, -0.08), floor(0.12, 68, lineM, 0, 0.005, -34));
    const circle = new THREE.Mesh(new THREE.RingGeometry(9.05, 9.17, 64), lineM); circle.rotation.x = -Math.PI / 2; circle.position.set(0, 0.005, -34); R.add(circle);
    const blades = grassBlades(-12, 12, -7, 0.55, 300000, 5); R.add(blades.mesh); this.grass = blades;
    // goal at the far end + a couple of balls and cones on the pitch
    const post = std({ color: "#f2f2ee", roughness: 0.4 });
    for (const s of [-1, 1]) R.add(cyl(0.06, 0.06, 2.44, post, s * 3.66, 1.22, -68));
    const bar = cyl(0.06, 0.06, 7.44, post, 0, 2.44, -68); bar.rotation.z = Math.PI / 2; R.add(bar);

    // ----- track, apron, dugout pad -----
    R.add(floor(140, 6.6, std({ map: rep(trackTex(), 30, 2), roughness: 0.9 }), 0, 0.003, 0.55 + 3.3));
    for (const z of [1.7, 2.9, 4.1, 5.3]) R.add(floor(140, 0.05, std({ color: "#ece6dc", roughness: 0.8 }), 0, 0.006, z));
    R.add(floor(9, 2.0, std({ map: rep(concreteTex(), 3, 1), roughness: 0.95 }), 0.1, 0.008, BENCH_Z + 0.1));
    R.add(floor(140, 1.0, std({ map: rep(concreteTex(24), 40, 1), roughness: 0.95 }), 0, 0.004, FENCE_Z + 0.3));

    // ----- dugout: two rows of bucket seats under a perspex shell -----
    const metal = std({ color: "#3b3e42", roughness: 0.45, metalness: 0.6 });
    const seatM = std({ color: "#b8262e", roughness: 0.45 });
    R.add(bxx(std({ map: rep(concreteTex(25), 4, 1), roughness: 0.9 }), -3.9, 4.1, 0, 0.25, BENCH_Z + 0.2, BENCH_Z + 0.9));
    for (let x = -3.5; x <= 3.7; x += 0.6) {
      R.add(box(0.48, 0.06, 0.42, seatM, x, SEAT_Y, BENCH_Z), box(0.48, 0.45, 0.05, seatM, x, SEAT_Y + 0.25, BENCH_Z + 0.2));
      R.add(box(0.48, 0.06, 0.42, seatM, x, SEAT_Y + 0.25, BENCH_Z + 0.62), box(0.48, 0.45, 0.05, seatM, x, SEAT_Y + 0.5, BENCH_Z + 0.82));
    }
    R.add(bxx(metal, -3.8, 4.0, SEAT_Y - 0.05, SEAT_Y - 0.02, BENCH_Z - 0.2, BENCH_Z + 0.2));
    for (const x of [-3.7, 0.1, 3.9]) R.add(box(0.05, SEAT_Y, 0.05, metal, x, SEAT_Y / 2, BENCH_Z));
    const glass = new THREE.MeshStandardMaterial({ color: "#cfe0ea", transparent: true, opacity: 0.2, roughness: 0.3, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 8.2, 28, 1, true, -Math.PI / 2, Math.PI), glass);
    shell.rotation.z = Math.PI / 2; shell.position.set(0.1, 0.35, BENCH_Z + 0.55); shell.scale.set(1, 1, 0.62); R.add(shell);
    for (const x of [-4.0, 4.2]) { const arc = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.035, 8, 28, Math.PI), metal); arc.rotation.y = Math.PI / 2; arc.position.set(x, 0.35, BENCH_Z + 0.55); arc.scale.set(0.62, 1, 1); arc.castShadow = true; R.add(arc); }
    // dressing: kit bags, bottle crates, cones, towels, cooler, medical bag, a ball net
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 12), std({ color: "#1f3e7a", roughness: 0.8 }));
    bag.rotation.z = Math.PI / 2; bag.position.set(-3.1, 0.2, BENCH_Z - 0.6); bag.castShadow = true; R.add(bag);
    const bottleM = std({ color: "#e8eef2", roughness: 0.25 }), capM = std({ color: RED, roughness: 0.4 });
    R.add(box(0.46, 0.26, 0.34, std({ color: "#c43a2c", roughness: 0.6 }), 2.6, 0.13, BENCH_Z - 0.65));
    for (let i = 0; i < 6; i++) { const x = 2.43 + (i % 3) * 0.16, z = BENCH_Z - 0.73 + Math.floor(i / 3) * 0.16; R.add(cyl(0.035, 0.035, 0.24, bottleM, x, 0.38, z, 10), cyl(0.02, 0.02, 0.04, capM, x, 0.52, z, 8)); }
    const coneM = std({ color: "#f07a1e", roughness: 0.55 });
    for (let i = 0; i < 5; i++) R.add(cyl(0.012, 0.09, 0.19, coneM, -4.6 + i * 0.12, 0.095 + i * 0.03, 1.2, 14));
    for (let i = 0; i < 6; i++) R.add(cyl(0.02, 0.1, 0.2, coneM, -8 + i * 3.1, 0.1, -3.5 - (i % 2) * 2.5, 12));
    const towelM = std({ color: "#f2efe6", roughness: 1 });
    for (const x of [-1.9, 1.3]) { const tw = box(0.5, 0.02, 0.36, towelM, x, SEAT_Y + 0.04, BENCH_Z); tw.rotation.y = 0.2; R.add(tw); }
    R.add(box(0.6, 0.4, 0.4, std({ color: "#e8e4da", roughness: 0.5 }), 4.6, 0.2, BENCH_Z - 0.4), box(0.62, 0.06, 0.42, std({ color: "#2a6aa8", roughness: 0.5 }), 4.6, 0.43, BENCH_Z - 0.4));
    R.add(box(0.4, 0.28, 0.24, std({ color: "#f4f1ea", roughness: 0.6 }), -4.4, 0.14, BENCH_Z - 0.3), box(0.08, 0.2, 0.01, std({ color: "#d42a2a" }), -4.4, 0.16, BENCH_Z - 0.43, false));
    const ballM = std({ map: tex(ballTex()), roughness: 0.45 });
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12), ballM); b.position.set(-5.5 + (i % 3) * 0.2, 0.11 + Math.floor(i / 3) * 0.17, BENCH_Z - 0.4 + (i % 2) * 0.15); b.rotation.set(i, i * 2, 0); b.castShadow = true; R.add(b); }
    // the coach's technical area box
    for (const [x0, x1, z0, z1] of [[-6, 2, 0.6, 0.66], [-6, -5.94, 0.6, 2.4], [1.94, 2, 0.6, 2.4]]) R.add(floor(x1 - x0, z1 - z0, std({ color: "#ece6dc" }), (x0 + x1) / 2, 0.007, (z0 + z1) / 2));

    // ----- ad boards along the fence and along the touchline -----
    const ads: [string, string, string][] = [["GOL COLA", "#c8352e", "#ffffff"], ["RIO BANK", "#1e3f7a", "#ffd25a"], ["SAMBA OIL", "#f2b632", "#1d1b1a"],
      ["COPA TV", "#ffffff", "#1e3f7a"], ["PNEUS FORTE", "#1d1b1a", "#f2b632"], ["CAFE AURORA", "#5b3a22", "#f3e5c8"]];
    const adMats = ads.map(([t, bg, fg]) => std({ map: tex(adTex(t, bg, fg)), roughness: 0.55, emissive: "#ffffff", emissiveIntensity: 0.06, emissiveMap: tex(adTex(t, bg, fg)) }));
    const back = std({ color: "#2a2b2e", roughness: 0.6 });
    for (let i = 0; i < 16; i++) {
      const x = -45 + i * 6;
      const b = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.9, 0.1), [back, back, back, back, back, adMats[i % 6]]);
      b.position.set(x, 0.45, FENCE_Z - 0.6); b.castShadow = b.receiveShadow = true;
      if (!(x > -11.5 && x < -4.5)) R.add(b); // the gap where Kaiser pays the fans
    }

    // ----- fence: posts, top rail, chain-link -----
    const rail = std({ color: "#c9ccd0", roughness: 0.35, metalness: 0.7 });
    const top = cyl(0.035, 0.035, 90, rail, 0, FENCE_H, FENCE_Z); top.rotation.z = Math.PI / 2; R.add(top);
    const mid = cyl(0.02, 0.02, 90, rail, 0, 0.1, FENCE_Z); mid.rotation.z = Math.PI / 2; R.add(mid);
    for (let x = -45; x <= 45; x += 2.5) R.add(cyl(0.035, 0.035, FENCE_H, rail, x, FENCE_H / 2, FENCE_Z, 8));
    const mt = tex(meshTex(), [90 / 0.12, FENCE_H / 0.12]);
    const link = new THREE.Mesh(new THREE.PlaneGeometry(90, FENCE_H), new THREE.MeshStandardMaterial({ map: mt, alphaTest: 0.4, transparent: false, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
    link.position.set(0, FENCE_H / 2, FENCE_Z); link.castShadow = true; link.receiveShadow = true;
    link.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mt, alphaTest: 0.4 }); R.add(link);
    // the KAISER banner the paid fans hang on the fence
    const bn = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.78, 16, 2), std({ map: tex(bannerTex("KAISER 10", RED, WHITE)), roughness: 0.95, side: THREE.DoubleSide }));
    bn.position.set(BANNER[0], BANNER[1], BANNER[2] - 0.08); bn.rotation.y = Math.PI; bn.castShadow = true; R.add(bn); this.flags.push(bn); bn.userData.base = null; bn.userData.wave = 9; bn.userData.amp = 0.03;

    // ----- terraces -----
    const concM = std({ map: rep(concreteTex(22), 20, 0.3), roughness: 0.92 });
    const yellow = std({ color: "#d8b43a", roughness: 0.7 });
    R.add(bxx(concM, -46, 46, 0, rowY(0) + 0.05, FENCE_Z + 0.65, ROW0_Z)); // front wall
    const isBox = (x: number, r: number) => r >= 10 && Math.abs(x) < 3.05;
    for (let r = 0; r < ROWS; r++) {
      const y = rowY(r), z = rowZ(r);
      for (const [a, b] of [[-46, -3.05], [3.05, 46]]) R.add(bxx(concM, a, b, 0, y, z, z + ROW_D, false));
      R.add(bxx(concM, -3.05, 3.05, 0, r >= 10 ? Math.min(y, BOX[1]) : y, z, z + ROW_D, false));
      R.add(bxx(yellow, -46, 46, y, y + 0.025, z, z + 0.05, false));
    }
    const topY = rowY(ROWS - 1), backZ = rowZ(ROWS) + 0.1;
    R.add(bxx(std({ map: rep(concreteTex(23, ["#4f4c47", "#66625b", "#7a766e", "#8d897f"]), 10, 1), roughness: 0.95 }), -46, 46, 0, topY + 1.6, backZ, backZ + 0.4));
    // side walls of the stand
    for (const s of [-1, 1]) R.add(bxx(concM, s * 46 - 0.3, s * 46 + 0.3, 0, topY + 1.6, FENCE_Z + 0.6, backZ + 0.4));
    // aisles with handrails
    const steel = std({ map: tex(paintedMetalTex("#8e9399")), roughness: 0.5, metalness: 0.5 });
    const AISLES = [-21, -13, 13, 21, 30, -30];
    for (const ax of AISLES) {
      for (let r = 0; r < ROWS; r++) R.add(bxx(yellow, ax - 0.5, ax + 0.5, rowY(r), rowY(r) + 0.012, rowZ(r), rowZ(r) + ROW_D, false));
      const len = Math.hypot(rowZ(ROWS - 1) - rowZ(0), topY - rowY(0)), ang = Math.atan2(topY - rowY(0), rowZ(ROWS - 1) - rowZ(0));
      const t = cyl(0.025, 0.025, len, rail, ax, (rowY(0) + topY) / 2 + 0.95, (rowZ(0) + rowZ(ROWS - 1)) / 2 + 0.4, 8); t.rotation.x = Math.PI / 2 - ang; R.add(t);
    }
    // seats (instanced): red with white blocks spelling stripes
    const seatGeo = new THREE.BoxGeometry(0.44, 0.3, 0.36); seatGeo.translate(0, 0.15, 0);
    const backGeo = new THREE.BoxGeometry(0.44, 0.36, 0.05); backGeo.translate(0, 0.34, 0.16);
    const sMat = std({ roughness: 0.45 });
    const SX = 0.56, NX = Math.floor(90 / SX);
    const seats = new THREE.InstancedMesh(seatGeo, sMat, NX * ROWS), backs = new THREE.InstancedMesh(backGeo, sMat, NX * ROWS);
    seats.castShadow = backs.castShadow = seats.receiveShadow = backs.receiveShadow = true;
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), r = rng(99);
    // holes in the crowd for the people who act there: the paid fans (rows 0-2) and the fight (rows 0-2), row 0 empty by the fence
    const hole = (x: number, row: number) => row === 0 || (row <= 2 && ((x > -11.2 && x < -4.8) || (x > 4.4 && x < 10.8)));
    const fanSpots: { x: number; y: number; z: number }[] = [];
    let k = 0;
    for (let row = 0; row < ROWS; row++) for (let i = 0; i < NX; i++) {
      const x = -45 + i * SX + (row % 2) * 0.12, y = rowY(row), z = rowZ(row) + 0.45;
      if (AISLES.some((a) => Math.abs(x - a) < 0.6) || isBox(x, row)) continue;
      m4.makeTranslation(x, y, z); seats.setMatrixAt(k, m4); backs.setMatrixAt(k, m4);
      col.set(((Math.floor((x + 46) / 3) + row) % 4 === 0) ? "#e9e4da" : "#b3302b"); seats.setColorAt(k, col); backs.setColorAt(k, col);
      k++;
      if (!hole(x, row) && r() < 0.8) fanSpots.push({ x, y, z });
    }
    seats.count = backs.count = k; R.add(seats, backs);
    // crowd instances
    const atlas = crowdAtlas(), n = fanSpots.length;
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate((FR.x + FR.w / 2 - 300) / FR.w, (FEET - (FR.y + FR_H / 2)) / FR_H, 0);
    this.iCell = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); geo.setAttribute("iCell", this.iCell);
    this.crowd = new THREE.InstancedMesh(geo, crowdMat(atlas, this.uNw), n); this.crowd.receiveShadow = true; this.crowd.frustumCulled = false;
    this.crowdC = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), n);
    this.crowdC.castShadow = true; this.crowdC.customDepthMaterial = crowdDepth(atlas); this.crowdC.frustumCulled = false;
    fanSpots.forEach((p, j) => {
      const s = (0.92 + r() * 0.12) * 1.0;
      this.fans.push({ x: p.x, y: p.y + 0.02, z: p.z - 0.05, s, i: Math.floor(r() * FAN_N), ph: r() * 6.28, k: r() });
      this.iCell.setZ(j, 0.86 + r() * 0.18);
    });
    R.add(this.crowd, this.crowdC);
    // flags and a drum banner in the crowd
    const flagCols = [[RED, WHITE], [WHITE, RED], [RED, BLACK]];
    for (let i = 0; i < 9; i++) {
      const fc = canvas(256, 160), fg = fc.getContext("2d")!, [a, b] = flagCols[i % 3];
      fg.fillStyle = a; fg.fillRect(0, 0, 256, 160); fg.fillStyle = b; fg.fillRect(0, 55, 256, 50);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0, 12, 4), std({ map: tex(fc), side: THREE.DoubleSide, roughness: 0.9 }));
      const row = 4 + ((i * 5) % 14), x = -26 + i * 6.3;
      flag.position.set(x + 0.8, rowY(row) + 2.3, rowZ(row) + 0.4); flag.castShadow = true; flag.userData.wave = i; flag.userData.amp = 0.12;
      R.add(flag, cyl(0.02, 0.02, 2.6, rail, x, rowY(row) + 1.4, rowZ(row) + 0.4, 6));
      this.flags.push(flag);
    }
    const big = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.1), std({ map: tex(bannerTex("VAMOS RIO!", WHITE, RED)), roughness: 0.95 }));
    big.position.set(-18, rowY(0) - 0.15, ROW0_Z - 0.01); big.rotation.y = Math.PI; R.add(big);
    const big2 = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.1), std({ map: tex(bannerTex("FORZA ROSSO", RED, WHITE)), roughness: 0.95 }));
    big2.position.set(20, rowY(0) - 0.15, ROW0_Z - 0.01); big2.rotation.y = Math.PI; R.add(big2);

    // ----- the owner's glass box -----
    const boxW = std({ map: rep(plasterTex("#e8e2d4", 5), 2, 1), roughness: 0.8 }), boxR = std({ color: "#b8262e", roughness: 0.5 });
    const bz0 = 16.6, bz1 = 19.9, by = BOX[1];
    R.add(bxx(boxW, -3.0, 3.0, by - 0.05, by, bz0, bz1));
    R.add(bxx(std({ color: "#7a1e22", roughness: 0.9 }), -2.9, 2.9, by, by + 0.01, bz0 + 0.1, bz1 - 0.1)); // carpet
    R.add(bxx(boxW, -3.0, 3.0, by, 8.3, bz1 - 0.1, bz1));
    for (const s of [-1, 1]) R.add(bxx(boxW, s * 3.0 - 0.1, s * 3.0 + 0.1, by, 8.3, bz0, bz1));
    R.add(bxx(boxW, -3.2, 3.2, 8.3, 8.5, bz0 - 0.3, bz1));
    R.add(bxx(boxW, -3.0, 3.0, by, by + 0.85, bz0, bz0 + 0.1));
    R.add(bxx(boxR, -3.0, 3.0, by + 0.6, by + 0.75, bz0 - 0.01, bz0 + 0.11, false));
    R.add(bxx(boxR, -3.0, 3.0, 8.0, 8.3, bz0, bz0 + 0.1));
    const gl2 = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 2.3), new THREE.MeshStandardMaterial({ color: "#bfe4ff", transparent: true, opacity: 0.14, roughness: 0.3, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }));
    gl2.position.set(0, by + 2.0, bz0 + 0.05); R.add(gl2);
    for (const x of [-2.0, 2.0]) R.add(box(0.04, 2.3, 0.04, metal, x, by + 2.0, bz0 + 0.05));
    // warm practical light inside the box (lamp panels on the back wall + leather chairs + a drinks table)
    const lampM = std({ color: "#fff2d8", emissive: "#ffd9a0", emissiveIntensity: 1.6 });
    for (const x of [-2, 2]) R.add(box(0.5, 0.3, 0.05, lampM, x, by + 2.2, bz1 - 0.14, false));
    const leather = std({ color: "#3a2418", roughness: 0.55 });
    for (const x of [-1.6, 1.8]) { R.add(box(0.7, 0.45, 0.6, leather, x, by + 0.22, 18.6), box(0.7, 0.6, 0.15, leather, x, by + 0.7, 18.95)); }
    R.add(cyl(0.3, 0.3, 0.05, std({ color: "#c9a24a", metalness: 0.7, roughness: 0.3 }), -0.8, by + 0.55, 18.2), cyl(0.03, 0.03, 0.5, metal, -0.8, by + 0.28, 18.2));

    // ----- scoreboard on posts -----
    for (const s of [-1, 1]) R.add(bxx(steel, SCB[0] + s * 3.5 - 0.2, SCB[0] + s * 3.5 + 0.2, rowY(ROWS - 1), SCB[1], SCB[2] + 0.05, SCB[2] + 0.45));
    R.add(bxx(std({ color: "#2a2d36", roughness: 0.6 }), SCB[0] - SCB_W / 2 - 0.25, SCB[0] + SCB_W / 2 + 0.25, SCB[1] - SCB_H / 2 - 0.25, SCB[1] + SCB_H / 2 + 0.25, SCB[2] - 0.05, SCB[2] + 0.35));
    this.scbT = new THREE.CanvasTexture(this.scbC); this.scbT.colorSpace = THREE.SRGBColorSpace; this.scbT.anisotropy = 8;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(SCB_W, SCB_H), new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffffff", emissiveMap: this.scbT, emissiveIntensity: 1.25, roughness: 0.4 }));
    face.position.set(SCB[0], SCB[1], SCB[2] - 0.07); face.rotation.y = Math.PI; R.add(face);

    // ----- floodlight towers behind the stand (lamps on: they bloom against the evening sky) -----
    const lamp = std({ color: "#fffaf0", emissive: "#fff3d8", emissiveIntensity: 2.2, roughness: 0.3 });
    for (const x of [-30, 34]) {
      const tw = new THREE.Group(), H = 30;
      for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) tw.add(box(0.18, H, 0.18, steel, dx, H / 2, dz));
      for (let y = 1.5; y < H; y += 2.2) { tw.add(box(1.1, 0.06, 0.06, steel, 0, y, -0.5)); tw.add(box(0.06, 0.06, 1.1, steel, -0.5, y + 1.1, 0)); }
      const bank = new THREE.Group();
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) bank.add(box(0.62, 0.5, 0.2, lamp, (i - 2.5) * 0.7, j * 0.58, 0, false));
      bank.add(box(4.4, 2.5, 0.1, steel, 0, 0.88, 0.16));
      bank.position.set(0, H + 0.6, -0.2); bank.rotation.x = 0.35; tw.add(bank);
      // glow halo
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,240,210,0.55)"), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.set(9, 7, 1); halo.position.set(0, H + 1.4, -0.6); tw.add(halo);
      tw.position.set(x, 0, backZ + 3); R.add(tw);
    }
    // distant hills and town beyond the stand ends (depth when the lens looks along the stands)
    const hillM = new THREE.MeshBasicMaterial({ color: "#9aa4ad", fog: true });
    for (const [x, z, s] of [[-120, 60, 40], [-60, 140, 55], [80, 150, 60], [140, 70, 45]] as const) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(s, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hillM); h.position.set(x, -s * 0.55, z); h.scale.y = 0.7; R.add(h);
    }

    // ----- balls -----
    this.hookBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 16), ballM); this.hookBall.castShadow = true; R.add(this.hookBall);
    this.runBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 16), ballM); this.runBall.castShadow = true; R.add(this.runBall);

    R.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && o !== this.sky && !m.receiveShadow) m.receiveShadow = true; });
    void woodTex; void UNIT;
  }

  /** cheering level by moment: the hook, the paid chant, the gloom after 0-3, the fight */
  private cheer(id: number, t: number) {
    if (id === 1) return t < 2.2 ? 0.55 : 0.25;
    if (id === 6) return t < 30.7 ? 0.85 : t < T_WALL ? 0.3 : t < 37.9 ? 0.06 : t < 41.6 ? 0.7 : 0.4;
    return 0.1;
  }

  update(id: number, t: number, cam: THREE.PerspectiveCamera, look: THREE.Vector3) {
    this.grass.uT.value = t;
    // the sun's shadow box follows what the lens looks at
    const d = cam.position.distanceTo(look), Rr = THREE.MathUtils.clamp(d * 1.3 + 6, 8, 45);
    this.sun.target.position.copy(look); this.sun.position.copy(look).addScaledVector(this.key, 90);
    const sc = this.sun.shadow.camera; sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 10; sc.far = 220; sc.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.02 * (Rr / 12);
    // crowd billboards, cheering, bobbing
    const cheer = this.cheer(id, t), casterYaw = Math.atan2(this.key.x, this.key.z), off = new THREE.Vector3(-this.key.x, 0, -this.key.z).normalize().multiplyScalar(0.22);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const toCam = new THREE.Vector3(cam.position.x, 0, cam.position.z - 14).normalize();
    this.uNw.value.copy(toCam).multiplyScalar(0.8).add(this.key).add(new THREE.Vector3(0, 0.15, 0)).normalize();
    const H = 1000 * (1.75 / 980);
    // fans nearer the lens than ~75 % of the subject distance would block it (the lens sometimes rises into the stand)
    const near = 0.75 * cam.position.distanceTo(look), Z0 = new THREE.Vector3(0, 0, 0);
    this.fans.forEach((f, j) => {
      if (Math.hypot(f.x - cam.position.x, f.y + 0.8 - cam.position.y, f.z - cam.position.z) < near) {
        m4.compose(p.set(f.x, -50, f.z), q.identity(), Z0); this.crowd.setMatrixAt(j, m4); this.crowdC.setMatrixAt(j, m4); return;
      }
      const up = f.k < cheer && Math.sin(t * 5 + f.ph) > -0.6 ? 1 : 0, cell = f.i * 2 + up;
      this.iCell.setX(j, (cell % AC) / AC); this.iCell.setY(j, 1 - (Math.floor(cell / AC) + 1) / AR);
      const bob = up ? Math.abs(Math.sin(t * 6 + f.ph)) * 0.06 : Math.sin(t * 1.3 + f.ph) * 0.008;
      s.set((FR.w / 1000) * H * f.s, (FR_H / 1000) * H * f.s, 1);
      q.setFromAxisAngle(Y, Math.atan2(cam.position.x - f.x, cam.position.z - f.z));
      m4.compose(p.set(f.x, f.y + bob, f.z), q, s); this.crowd.setMatrixAt(j, m4);
      q.setFromAxisAngle(Y, casterYaw);
      m4.compose(p.set(f.x + off.x, f.y + bob, f.z + off.z), q, s); this.crowdC.setMatrixAt(j, m4);
    });
    this.crowd.instanceMatrix.needsUpdate = true; this.crowdC.instanceMatrix.needsUpdate = true; this.iCell.needsUpdate = true;
    for (const fl of this.flags) {
      const pa = fl.geometry.getAttribute("position") as THREE.BufferAttribute, base = fl.userData.base ?? (fl.userData.base = (pa.array as Float32Array).slice());
      const w = (fl.geometry as THREE.PlaneGeometry).parameters.width;
      for (let i = 0; i < pa.count; i++) { const x = base[i * 3] + w / 2; pa.setZ(i, Math.sin(t * 5 + x * 3 + fl.userData.wave) * fl.userData.amp * x); }
      pa.needsUpdate = true; fl.geometry.computeVertexNormals();
    }
    // scoreboard: Kaiser's career goals in the hook (the 0 flashes red), the match score later (0-3 slams in on "wall")
    const flash = id === 1 && t > T_ZERO - 0.05 && t < T_ZERO + 1.0 && Math.floor((t - T_ZERO) * 6) % 2 === 0;
    const k = id === 1 ? `g${flash}` : `s${t >= T_WALL - 0.05 ? 3 : 2}`;
    if (k !== this.scbKey) { if (id === 1) paintScore(this.scbC, "goals", 0, 0, flash); else paintScore(this.scbC, "score", 0, t >= T_WALL - 0.05 ? 3 : 2); this.scbT.needsUpdate = true; this.scbKey = k; }
    this.sky.position.x = cam.position.x; this.sky.position.z = cam.position.z;
  }
}
