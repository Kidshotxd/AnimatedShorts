// The Emu War world as one three.js scene: outback sky, red dirt, a fenced wheat field with a farm track, the army
// camp (tents, crates, line-up, tally board), a farmhouse with the table, gum trees, the road home. update(id, f, cam)
// poses everything for shot `id` at frame f (pure function of id + f).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, V, lam, Kit, house, prop } from "./build";
import { ctex, cloudHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, truckPose } from "./cast";
import {
  FPS, SHOTS, camAt, ShotDef, V3, LINE_Z, GUN, TRUCK0, BOARD, ROAD_X, TABLE, TABLE_Y, STAMP_T, LETTER_T, LINE_GUNS, AMMO_X, travelAt, WIPES, shotAt, smooth, clamp01,
} from "./story";
import {
  lewisGun, crate, truck, tent, fence, table, paper, easelBoard, wheatField, dirtTex, wheatTex, telegramTex, letterTex, stampTex, boardTex,
} from "./props";

// ---------------- assets ----------------
const KENNEY = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree-high-round", "tree", "plant_bushLarge", "plant_bush"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** per-shot sun override (degrees: az from the view axis toward screen right, el) */
const SUN_SHOT: Record<number, { az?: number; el?: number }> = { 4: { az: 120, el: 55 }, 13: { az: 150, el: 60 }, 14: { az: 150, el: 60 }, 12: { az: -10, el: 8 } };

/** horizontal quad at height y covering x0..x1, z0..z1 with uv repeats u, v */
const quadUp = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
};
const rep = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.needsUpdate = true; return t; };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial; private sky: THREE.Mesh;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private truck: { g: THREE.Group; body: THREE.Group };
  private boardFace: THREE.Mesh; private boardA: THREE.Texture; private boardB: THREE.Texture;
  private telegram: THREE.Mesh; private letters: THREE.Mesh[] = []; private stamps: THREE.Mesh[] = [];
  private gun6: THREE.Group;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    // ---- sky + light (template rig) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    R.add(this.hemi, this.sun, this.sun.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 120 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 90 + (i % 4) * 30, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }

    // ---- ground: red dirt, the wheat field, the farm track, the road home ----
    const b = new Batch();
    const dirt = lam("emuDirt", () => ({ map: rep(dirtTex()) })), wheat = lam("emuWheat", () => ({ map: rep(wheatTex()) }));
    const track = lam("emuTrack", () => ({ map: rep(dirtTex()), color: "#f1d9b8" }));
    b.add(quadUp(-900, 900, -900, 900, 220, 220), dirt);
    b.add(quadUp(-85, 85, 13, 150, 20, 16, 0.01), wheat);
    b.add(quadUp(-85, 85, 7.2, 12.8, 20, 0.7, 0.012), track);
    b.add(quadUp(ROAD_X - 2.6, ROAD_X + 2.6, -420, -4, 0.7, 50, 0.012), track);
    b.build(R);
    R.add(wheatField(-85, 85, 13.5, 150, 9000, [], 7));
    R.add(wheatField(-42, 42, 13.5, 95, 16000, [], 9));
    R.add(fence(-84, 84, 5.4));
    // ---- set dressing: farmhouse, gum trees, scrub ----
    const sb = new Batch();
    house(sb, TABLE[0], TABLE[2] - 9, 0, 10, 7, 3.4, 2);
    const gums: [number, number, number][] = [
      [-60, -60, 11], [-28, -70, 9], [12, -64, 12], [48, -58, 10], [70, -30, 9], [-75, -22, 10], [-52, -38, 8],
      [-95, 60, 12], [100, 40, 11], [-60, 175, 13], [-20, 190, 11], [25, 180, 12], [70, 170, 10], [110, 120, 12], [-120, 120, 11],
      [44, -24, 7], [-31, -44, 9], [60, -110, 12], [-10, -120, 11],
    ];
    gums.forEach(([x, z, h], i) => prop(sb, kit, i % 3 === 0 ? "tree-high-round" : i % 3 === 1 ? "tree_default" : "tree_fat", x, 0, z, h, i));
    // foreground wipes: placed from the camera path itself, so they always land right in front of the moving lens;
    // each is its own group (no shadow) that only exists during its frames
    for (const w of WIPES) {
      const wb = new Batch(), grp = new THREE.Group();
      const c = camAt(shotAt(w.f).id, w.f), dx = c.look[0] - c.pos[0], dz = c.look[2] - c.pos[2], l = Math.hypot(dx, dz) || 1;
      const fx = dx / l, fz = dz / l, rx = -fz, rz = fx; // forward and screen-right on the ground
      const bx = c.pos[0] + fx * w.dist - rx * (w.side ?? 0), bz = c.pos[2] + fz * w.dist - rz * (w.side ?? 0);
      w.props.forEach((p, i) => prop(wb, kit, p.kind, bx + rx * (p.dx ?? 0) + fx * (p.dz ?? 0), 0, bz + rz * (p.dx ?? 0) + fz * (p.dz ?? 0), p.h, i * 1.7));
      wb.build(grp, false); grp.visible = false; R.add(grp); this.wipeGroups.push({ g: grp, from: w.from, until: w.until });
    }
    for (let i = 0; i < 30; i++) { const a = i * 2.4, d = 30 + (i * 37) % 70; prop(sb, kit, "plant_bush", Math.cos(a) * d - 10, 0, -Math.abs(Math.sin(a) * d) - 30, 0.8 + (i % 3) * 0.3, i); }
    sb.build(R);
    // ---- camp ----
    for (const [x, z, yaw] of [[-22, -36, 0.2], [-15, -37, -0.1], [-8, -36.5, 0.1], [4, -38, -0.25]] as const) { const t = tent(); t.position.set(x, 0, z); t.rotation.y = yaw; R.add(t); }
    // line-up guns on crates + the ammunition (ten crates of 1,000)
    for (const x of LINE_GUNS) {
      const c = crate("LEWIS", "GUN"); c.position.set(x, 0, LINE_Z); R.add(c);
      const g = lewisGun(); g.position.set(x, 0.55, LINE_Z); g.rotation.y = -0.35 + x * 0.3; R.add(g);
    }
    for (let i = 0; i < 10; i++) {
      const c = crate(); const col = i % 4, row = Math.floor(i / 4);
      c.position.set(AMMO_X[0] + col * 0.76 + (row % 2) * 0.38, row * 0.42, LINE_Z + 0.05); R.add(c);
    }
    // day one firing position
    const c6 = crate("1,000 RDS", ".303 BALL"); c6.position.set(GUN[0], 0, GUN[2]); R.add(c6);
    this.gun6 = lewisGun(); this.gun6.position.set(GUN[0], 0.55, GUN[2]); R.add(this.gun6);
    for (let i = 0; i < 3; i++) { const c = crate(); c.position.set(GUN[0] - 1.6 - i * 0.2, 0, GUN[2] - 0.2 + i * 0.5); c.rotation.y = 0.3 * i; R.add(c); }
    // empty crates by the tally board
    for (let i = 0; i < 11; i++) {
      const c = crate("EMPTY", "9,860 RDS"); const col = i % 4, row = Math.floor(i / 4);
      c.position.set(BOARD[0] + 2.0 + col * 0.8 + (row % 2) * 0.3, row * 0.42, BOARD[2] - 0.4 + (i % 3) * 0.1); c.rotation.y = (i % 5 - 2) * 0.12; R.add(c);
    }
    this.boardA = boardTex(false); this.boardB = boardTex(true);
    const eb = easelBoard(this.boardA); eb.g.position.set(BOARD[0], 0, BOARD[2]); R.add(eb.g); this.boardFace = eb.face;
    // the truck
    this.truck = truck(); R.add(this.truck.g);
    // farmhouse table: telegram, letters, stamps
    const tb = table(TABLE_Y); tb.position.set(TABLE[0], 0, TABLE[2]); R.add(tb);
    this.telegram = paper(telegramTex(), 0.58, 0.41); this.telegram.position.set(TABLE[0], TABLE_Y + 0.002, TABLE[2] + 0.05); this.telegram.rotation.z = Math.PI + 0.04; R.add(this.telegram); // rotated: the camera looks +z
    [1934, 1943, 1948].forEach((y, i) => {
      const l = paper(letterTex(y), 0.36, 0.48); l.position.set(TABLE[0] - 0.14 + i * 0.14, TABLE_Y + 0.005 + i * 0.001, TABLE[2] + 0.5 - i * 0.5); l.rotation.z = Math.PI + (i - 1) * 0.08; R.add(l); this.letters.push(l);
      const s = paper(stampTex(), 0.34, 0.13); s.position.set(TABLE[0] - 0.14 + i * 0.14, TABLE_Y + 0.009 + i * 0.001, TABLE[2] + 0.48 - i * 0.5); s.rotation.z = Math.PI + 0.3 - i * 0.25; R.add(s); this.stamps.push(s);
    });
  }

  private tmpSun = new THREE.Vector3();
  private wipeGroups: { g: THREE.Group; from: number; until: number }[] = [];
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light], K = LOOK[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const tr = travelAt(f); // flying between two scenes: both casts on stage, the sun turns from one to the other
    const sunDir = tr ? this.tmpSun.copy(this.shotSun(tr.a, SHOTS[tr.a - 1], L)).lerp(this.shotSun(tr.b, SHOTS[tr.b - 1], L), tr.e).normalize() : this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 10, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i];
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      (m.material as THREE.MeshBasicMaterial).map = this.cloudMaps[s.light][i % 4];
    }
    for (const w of this.wipeGroups) w.g.visible = f >= w.from && f < w.until;
    // ---- props per shot ----
    const tp = truckPose(t, id);
    this.truck.g.position.set(tp.x, 0, tp.z); this.truck.g.rotation.set(0, tp.yaw, 0);
    this.truck.body.position.y = tp.y; this.truck.body.rotation.set(tp.roll, 0, tp.pitch);
    // gun recoil on day one
    const fire = id === 6 && t > 22.0 && t < 23.2;
    this.gun6.position.z = GUN[2] - (fire ? 0.03 * (Math.round(t * FPS) % 2) : 0);
    this.boardFace.material = this.boardFace.material as THREE.MeshBasicMaterial;
    (this.boardFace.material as THREE.MeshBasicMaterial).map = f >= 1141 ? this.boardB : this.boardA;
    this.telegram.visible = id === 4 || id === 13 || id === 14 || tr?.a === 4; // callback: the 1932 telegram still on the table
    this.letters.forEach((l, i) => {
      const u = id === 14 ? 1 : id === 13 ? smooth((t - (LETTER_T[i] - 0.25)) / 0.3) : 0;
      l.visible = (id === 13 || id === 14) && u > 0;
      l.position.x = TABLE[0] - 0.14 + i * 0.14 - 1.1 * (1 - u); // slides in from screen-right
    });
    this.stamps.forEach((st, i) => {
      const k = id === 14 ? clamp01((t - STAMP_T[i] + 1 / FPS) * FPS / 2) : 0;
      st.visible = k > 0; const sc2 = 1 + 0.6 * (1 - k); st.scale.set(sc2, sc2, 1);
    });
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const ci = { pos: cam.position, right, sun: sunDir };
    let st = stage(tr ? tr.a : id, t, ci, s.light);
    if (tr) { const s2 = stage(tr.b, t, ci, s.light); st = { places: [...st.places, ...s2.places], fx: [...st.fx, ...s2.fx] }; }
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 2.5 * sc2))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
export type { V3 };
export { TRUCK0 };
