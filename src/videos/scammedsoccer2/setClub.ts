// The nightclub (shot 2): dark room, hazy air, coloured moving beams from a truss, a lit glass disco floor, a mirror
// ball throwing specks on the walls, an LED wall and DJ booth behind the dancers, a backlit bar and a neon sign.
// Key: a warm amber spot from the front-left truss onto the dance floor (casts shadows); fill: deep blue sky light;
// plus the beam colours spilling over everyone.
import * as THREE from "three";
import { canvas, concreteTex, paintedMetalTex, rng, tex } from "../lantern/tex";
import { std, box, bxx, cyl, floor, rep, plasterTex, discoFloorCanvas, paintDisco, glowTex } from "./kit";
import { CL, DISCO } from "./story";
import type { SetPiece, Grade } from "./setStadium";

const X = CL[0], Z = CL[2];

/** volumetric-looking beam: open cone, additive, fades along its length and toward its silhouette */
function beamMat(col: string) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(col) }, k: { value: 0.5 } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 c; uniform float k; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float a = k * edge * pow(clamp(vY, 0.0, 1.0), 1.4); gl_FragColor = vec4(max(c * a, vec3(0.0)), 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
function ledTex() {
  const W = 1024, H = 256, c = canvas(W, H);
  return c;
}
function paintLed(c: HTMLCanvasElement, t: number) {
  const g = c.getContext("2d")!, W = c.width, H = c.height;
  g.fillStyle = "#050308"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 48; i++) {
    const h = (0.35 + 0.65 * Math.abs(Math.sin(t * 3.1 + i * 0.7) * Math.cos(t * 1.7 + i * 0.31))) * H;
    const hue = (i * 7 + t * 40) % 360;
    g.fillStyle = `hsl(${hue}, 90%, 55%)`; g.fillRect(i * (W / 48) + 3, H - h, W / 48 - 6, h);
  }
  g.fillStyle = "rgba(0,0,0,0.5)"; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2);
}
function neonTex(text: string, col: string) {
  const W = 1024, H = 256, c = canvas(W, H), g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H); g.font = "italic 900 150px Poppins, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
  g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = col; g.fillText(text, W / 2, H / 2); g.shadowBlur = 0; g.fillStyle = "#ffffff"; g.globalAlpha = 0.7; g.fillText(text, W / 2, H / 2);
  return tex(c);
}
function bottlesTex() {
  const W = 512, H = 256, c = canvas(W, H), g = c.getContext("2d")!, r = rng(211);
  g.fillStyle = "#1a1208"; g.fillRect(0, 0, W, H);
  for (const y0 of [110, 240]) for (let x = 6; x < W - 20;) {
    const w = 16 + r() * 10, h = 60 + r() * 40, cols = ["#3a7a3a", "#8a4a1a", "#c9a24a", "#2a4a8a", "#d8d0c0", "#7a1a2a"];
    g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.9;
    g.fillRect(x, y0 - h, w, h); g.fillRect(x + w * 0.3, y0 - h - 22, w * 0.4, 22); g.globalAlpha = 0.5; g.fillStyle = "#fff"; g.fillRect(x + 3, y0 - h + 6, 3, h - 12); g.globalAlpha = 1;
    g.fillStyle = "#e8d8b0"; g.fillRect(x + 2, y0 - h * 0.6, w - 4, h * 0.25);
    x += w + 5;
  }
  return c;
}

export class ClubSet implements SetPiece {
  readonly root = new THREE.Group();
  readonly key = new THREE.Vector3(0.45, 0.62, -0.64).normalize();
  readonly fog = new THREE.FogExp2("#140c1e", 0.045);
  readonly bg = new THREE.Color("#07050b");
  readonly grade: Grade = { sat: 1.02, contrast: 1.12, lift: [0.02, 0.012, 0.045], gain: [1.03, 0.97, 1.02], vig: 0.42 };
  readonly bloom = 0.55; readonly exposure = 1.0;
  private floorC = discoFloorCanvas(); private floorT: THREE.CanvasTexture; private beat = -1;
  private led = ledTex(); private ledT: THREE.CanvasTexture;
  private beams: { g: THREE.Group; light: THREE.SpotLight; ph: number }[] = [];
  private ball: THREE.Mesh; private specks: THREE.Points;
  private keyL: THREE.SpotLight;

  constructor() {
    const R = this.root;
    // ----- room -----
    const wallM = std({ map: rep(plasterTex("#2a2234", 31, 0.25), 3, 1), roughness: 0.9 });
    const concM = std({ map: rep(concreteTex(31, ["#18141c", "#221c28", "#2c2532", "#383040"]), 6, 6), roughness: 0.35, metalness: 0.1 });
    R.add(floor(14, 14, concM, X, 0, Z));
    R.add(bxx(wallM, X - 7, X + 7, 0, 4.2, Z + 5.0, Z + 5.3)); // back wall
    for (const s of [-1, 1]) R.add(bxx(wallM, X + s * 7 - 0.15, X + s * 7 + 0.15, 0, 4.2, Z - 7, Z + 5.3));
    R.add(bxx(std({ color: "#0b0910", roughness: 0.9 }), X - 7, X + 7, 4.2, 4.35, Z - 7, Z + 5.3, false)); // ceiling
    // truss over the floor
    const truss = std({ map: tex(paintedMetalTex("#3a3d42")), roughness: 0.4, metalness: 0.7 });
    for (const z of [Z - 1.2, Z + 2.4]) { const b = cyl(0.05, 0.05, 10, truss, X, 3.7, z, 8); b.rotation.z = Math.PI / 2; R.add(b); const b2 = cyl(0.05, 0.05, 10, truss, X, 3.95, z, 8); b2.rotation.z = Math.PI / 2; R.add(b2); for (let x = -5; x <= 5; x += 0.5) R.add(box(0.03, 0.25, 0.03, truss, X + x, 3.82, z)); }

    // ----- disco floor (emissive glass tiles) -----
    this.floorT = new THREE.CanvasTexture(this.floorC); this.floorT.colorSpace = THREE.SRGBColorSpace; this.floorT.repeat.set(1, 1);
    const df = floor(6.4, 5.6, new THREE.MeshStandardMaterial({ color: "#0a0810", emissive: "#ffffff", emissiveMap: this.floorT, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.1 }), X, 0.012, Z + 1.0);
    R.add(df);
    R.add(bxx(std({ color: "#c9ccd0", metalness: 0.8, roughness: 0.3 }), X - 3.25, X + 3.25, 0, 0.03, Z - 1.85, Z - 1.75));

    // ----- LED wall + DJ booth behind the dancers -----
    this.ledT = new THREE.CanvasTexture(this.led); this.ledT.colorSpace = THREE.SRGBColorSpace;
    const ledW = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), new THREE.MeshBasicMaterial({ map: this.ledT, color: new THREE.Color(1.6, 1.6, 1.6), fog: false }));
    ledW.position.set(X, 2.6, Z + 4.98); ledW.rotation.y = Math.PI; R.add(ledW);
    const booth = std({ color: "#1c1822", roughness: 0.5, metalness: 0.3 });
    R.add(bxx(booth, X - 1.4, X + 1.4, 0, 1.05, Z + 3.0, Z + 3.7));
    R.add(bxx(std({ color: "#111", emissive: "#5a2aff", emissiveIntensity: 1.4 }), X - 1.4, X + 1.4, 0.15, 0.22, Z + 2.98, Z + 3.0, false));
    for (const x of [-0.7, 0.7]) { const deck = cyl(0.17, 0.17, 0.03, std({ color: "#222", roughness: 0.3 }), X + x, 1.07, Z + 3.35, 24); R.add(deck); }
    R.add(box(0.4, 0.05, 0.25, std({ color: "#333", emissive: "#3dc8ff", emissiveIntensity: 0.6 }), X, 1.08, Z + 3.35));
    // speaker stacks
    const spk = std({ color: "#141217", roughness: 0.7 }), cone = std({ color: "#2a2830", roughness: 0.4 });
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      R.add(box(0.8, 0.75, 0.6, spk, X + s * 3.9, 0.38 + j * 0.76, Z + 3.9));
      const c2 = cyl(0.25, 0.25, 0.04, cone, X + s * 3.9, 0.38 + j * 0.76, Z + 3.58, 20); c2.rotation.x = Math.PI / 2; R.add(c2);
    }

    // ----- bar on the left of frame (world +x) with backlit bottles, stools -----
    const barM = std({ map: rep(plasterTex("#3a2a4a", 37, 0.3), 2, 1), roughness: 0.6 });
    R.add(bxx(barM, X + 4.4, X + 5.6, 0, 1.08, Z - 3.5, Z + 2.2));
    R.add(bxx(std({ color: "#d8b45a", metalness: 0.8, roughness: 0.25 }), X + 4.3, X + 5.7, 1.08, 1.13, Z - 3.6, Z + 2.3));
    R.add(bxx(std({ color: "#111", emissive: "#ff3d8b", emissiveIntensity: 2.0 }), X + 4.38, X + 4.4, 0.08, 0.12, Z - 3.5, Z + 2.2, false));
    const shelf = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.0), std({ map: tex(bottlesTex()), emissive: "#ffd9a0", emissiveMap: tex(bottlesTex()), emissiveIntensity: 0.7 }));
    shelf.position.set(X + 6.83, 1.9, Z - 0.6); shelf.rotation.y = -Math.PI / 2; R.add(shelf);
    for (let i = 0; i < 5; i++) { const z = Z - 3 + i * 1.2; R.add(cyl(0.2, 0.2, 0.06, std({ color: "#c83a5a", roughness: 0.5 }), X + 3.95, 0.78, z, 16), cyl(0.03, 0.03, 0.75, std({ color: "#c9ccd0", metalness: 0.8, roughness: 0.3 }), X + 3.95, 0.38, z, 8)); }
    // glasses on the bar
    const glassM = new THREE.MeshStandardMaterial({ color: "#e8f4ff", transparent: true, opacity: 0.45, roughness: 0.3 });
    for (let i = 0; i < 6; i++) R.add(cyl(0.035, 0.03, 0.12, glassM, X + 4.6 + (i % 2) * 0.3, 1.19, Z - 2.5 + i * 0.7, 12));

    // ----- lounge on the right of frame (world -x): sofa, low tables, neon sign -----
    const velvet = std({ color: "#4a1a3a", roughness: 0.7 });
    R.add(bxx(velvet, X - 6.8, X - 5.9, 0, 0.45, Z - 3.5, Z + 2.5), bxx(velvet, X - 6.9, X - 6.6, 0.45, 1.1, Z - 3.5, Z + 2.5));
    for (const z of [Z - 2, Z + 0.8]) R.add(cyl(0.35, 0.35, 0.04, std({ color: "#d8b45a", metalness: 0.8, roughness: 0.3 }), X - 5.3, 0.5, z, 20), cyl(0.04, 0.04, 0.5, std({ color: "#c9ccd0", metalness: 0.8 }), X - 5.3, 0.25, z, 8));
    const neon = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: neonTex("SAMBA", "#ff3d8b"), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(2.2, 2.2, 2.2), fog: false }));
    neon.position.set(X - 6.83, 2.3, Z - 0.5); neon.rotation.y = Math.PI / 2; R.add(neon);
    const neon2 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: neonTex("RIO 1985", "#3dc8ff"), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(2.0, 2.0, 2.0), fog: false }));
    neon2.position.set(X + 4.6, 3.4, Z + 5.0 - 0.03); neon2.rotation.y = Math.PI; R.add(neon2);
    // balloons and streamers in the corners
    const r = rng(221);
    for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), std({ color: ["#ff3d8b", "#ffd23c", "#3dc8ff", "#8a5aff"][i % 4], roughness: 0.25 })); b.scale.y = 1.15; b.position.set(X + (i < 7 ? -6.3 : 6.2) + (r() - 0.5) * 0.4, 3.6 + r() * 0.5, Z - 3 + (i % 7) * 1.1); b.castShadow = true; R.add(b); }

    // ----- mirror ball + specks -----
    const fc = canvas(256, 128), fg = fc.getContext("2d")!;
    for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const v = 90 + r() * 165; fg.fillStyle = `rgb(${v},${v},${v + 10})`; fg.fillRect(i * 8, j * 8, 7, 7); }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 16), new THREE.MeshStandardMaterial({ map: tex(fc), emissive: "#ffffff", emissiveMap: tex(fc), emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.2 }));
    this.ball.position.set(DISCO[0], DISCO[1] + 0.6, DISCO[2]); R.add(this.ball, cyl(0.01, 0.01, 0.6, truss, DISCO[0], DISCO[1] + 1.2, DISCO[2], 6));
    const N = 260, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([r(), r(), r()], i * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.specks = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex("rgba(255,255,255,1)"), size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.4, 1.4, 1.6) }));
    this.specks.userData.seed = pos.slice(); this.specks.frustumCulled = false; R.add(this.specks);

    // ----- light -----
    R.add(new THREE.HemisphereLight("#3a4aa8", "#1a0f24", 0.75));
    this.keyL = new THREE.SpotLight("#ffbe86", 70, 16, 0.62, 0.65, 1.6);
    this.keyL.position.set(X + 2.6, 3.9, Z - 2.6); this.keyL.target.position.set(X, 1.0, Z + 1.2);
    this.keyL.castShadow = true; this.keyL.shadow.mapSize.set(2048, 2048); this.keyL.shadow.bias = -0.0006; this.keyL.shadow.radius = 4;
    R.add(this.keyL, this.keyL.target);
    // a cool backlight from the DJ booth (rims the dancers against the LED wall)
    const back = new THREE.SpotLight("#7a9aff", 45, 14, 0.8, 0.8, 1.6); back.position.set(X, 3.6, Z + 4.4); back.target.position.set(X, 0.8, Z); R.add(back, back.target);
    ["#ff3d8b", "#3dc8ff", "#ffd23c", "#8a5aff"].forEach((c, i) => {
      const g = new THREE.Group(); g.position.set(X - 3.6 + i * 2.4, 3.65, Z + 2.4 - (i % 2) * 3.6);
      const geo = new THREE.CylinderGeometry(0.03, 0.75, 4.6, 24, 1, true); geo.translate(0, -2.3, 0);
      const cone = new THREE.Mesh(geo, beamMat(c)); g.add(cone);
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 12), new THREE.MeshBasicMaterial({ color: "#0c0c0e" })); housing.position.y = 0.05; g.add(housing); // unlit: a lit surface 6 cm from the lamp overflows the half-float buffer (Inf -> black bloom blocks)
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3), fog: false })); lens.rotation.x = Math.PI / 2; lens.position.y = -0.065; g.add(lens);
      const light = new THREE.SpotLight(c, 38, 9, 0.17, 0.5, 1.4);
      light.position.set(0, -0.12, 0); g.add(light); g.add(light.target); light.target.position.set(0, -4, 0);
      R.add(g); this.beams.push({ g, light, ph: i * 1.7 });
    });
    R.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
    void plasterTex; void box;
  }

  update(_id: number, t: number) {
    const beat = Math.floor(t * 2.2);
    if (beat !== this.beat) { paintDisco(this.floorC, t); this.floorT.needsUpdate = true; this.beat = beat; }
    paintLed(this.led, t); this.ledT.needsUpdate = true;
    for (const b of this.beams) b.g.rotation.set(0.55 * Math.sin(t * 1.3 + b.ph), 0, 0.6 * Math.sin(t * 1.05 + b.ph * 1.3));
    this.ball.rotation.y = t * 1.2;
    // specks: mirror-ball dots drifting round the walls
    const p = this.specks.geometry.getAttribute("position") as THREE.BufferAttribute, s = this.specks.userData.seed as Float32Array;
    for (let i = 0; i < p.count; i++) {
      const a = s[i * 3] * Math.PI * 2 + t * 0.6, el = 0.4 + s[i * 3 + 1] * 3.6;
      const dx = Math.cos(a), dz = Math.abs(Math.sin(a)) + 0.05, k = Math.min(6.8 / Math.max(1e-3, Math.abs(dx)), 4.95 / Math.max(1e-3, Math.abs(dz)));
      p.setXYZ(i, X + dx * Math.min(k, 9) * 0.99, el, Z + dz * Math.min(k, 9) * 0.99);
    }
    p.needsUpdate = true;
  }
}
