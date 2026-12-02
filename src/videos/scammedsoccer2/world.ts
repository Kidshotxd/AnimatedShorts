// Scammed Soccer, lantern look: the four sets, the cast (lit cards), their 3D hand props and the small effects.
// Per frame: camera from story.camAt, only the current shot's set is visible (its lights with it), the cast is staged
// by cast.ts and each arm that reaches for a world point is solved through the card plane.
import * as THREE from "three";
import { getInputProps } from "remotion";
import { canvas, tex } from "../lantern/tex";
import { INK, type Arm, type Pose, type P2 } from "../lantern/figure";
import { FEET } from "../lantern/figure";
import { Actor, makeProp, PropKind, UNIT } from "./actor";
import { stage, type ArmW, type Bubble, type PoseW } from "./cast";
import { camAt, shotAt, FPS, K_LS, V3 } from "./story";
import { glowTex, noteTex, std } from "./kit";
import { StadiumSet, type SetPiece } from "./setStadium";
import { ClubSet } from "./setClub";
import { OfficeSet } from "./setOffice";
import { LockerSet } from "./setLocker";

const SET_OF: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 0, 5: 3, 6: 0, 7: 3 };

// ---------------- speech bubbles (ink-drawn cards, unlit so they read clean) ----------------
const shirt = (g: CanvasRenderingContext2D, cx: number, cy: number, s: number, a: string, b?: string) => {
  g.save(); g.translate(cx, cy); g.scale(s, s);
  g.beginPath(); g.moveTo(-30, -40); g.lineTo(30, -40); g.lineTo(58, -14); g.lineTo(40, 4); g.lineTo(30, -6); g.lineTo(30, 44); g.lineTo(-30, 44); g.lineTo(-30, -6); g.lineTo(-40, 4); g.lineTo(-58, -14); g.closePath();
  g.save(); g.clip(); g.fillStyle = a; g.fillRect(-60, -45, 120, 95); if (b) { g.fillStyle = b; for (let x = -24; x < 40; x += 20) g.fillRect(x, -45, 10, 95); } g.restore();
  g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.restore();
};
const bubbleShape = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, tx: number, ty: number) => {
  const r = 46, cx = (x0 + x1) / 2;
  g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x1, y0, x1, y1, r); g.arcTo(x1, y1, x0, y1, r);
  g.lineTo(cx + 26, y1); g.lineTo(tx, ty); g.lineTo(cx - 26, y1); g.arcTo(x0, y1, x0, y0, r); g.arcTo(x0, y0, x1, y0, r); g.closePath();
  g.fillStyle = "#fbf8f0"; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
};
const OFFER = [["#2a5aa8", "#1d1f24"], ["#2f8a4a", undefined], ["#1d1f24", "#f2f2ee"]] as const;
function drawBubble(c: HTMLCanvasElement, b: Bubble) {
  const g = c.getContext("2d")!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  const W = c.width, H = c.height;
  g.translate(W / 2, H * 0.95); g.scale(b.k, b.k); g.translate(-W / 2, -H * 0.95);
  if (b.kind === "offer") {
    bubbleShape(g, 20, 20, W - 20, H - 70, W * 0.3, H - 8);
    const [a, s] = OFFER[b.i]; shirt(g, W * 0.3, (H - 50) / 2, 1.3, a, s);
    g.fillStyle = "#2e8a3a"; g.strokeStyle = INK; g.lineWidth = 6; g.font = "900 92px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    g.strokeText("$$$", W * 0.68, (H - 50) / 2); g.fillText("$$$", W * 0.68, (H - 50) / 2);
  } else {
    bubbleShape(g, 20, 20, W - 20, H - 80, W * 0.78, H - 8);
    // the "fan": white round head, red cap, angry brows, shouting
    const hx = W * 0.27, hy = (H - 60) / 2 + 10, hr = 70;
    g.fillStyle = "#f6f3ec"; g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.fill(); g.lineWidth = 8; g.stroke();
    g.fillStyle = "#c8352e"; g.beginPath(); g.ellipse(hx, hy - hr * 0.55, hr * 1.02, hr * 0.62, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 10; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(hx + s * 40, hy - 18); g.lineTo(hx + s * 12, hy - 4); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(hx + s * 24, hy + 6, 7, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#3a1414"; g.beginPath(); g.ellipse(hx, hy + 38, 22, 18, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 6; g.stroke();
    g.fillStyle = "#e2232a"; g.font = "900 84px Arial Black, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 7; g.strokeText("THIEF!", W * 0.67, hy); g.fillText("THIEF!", W * 0.67, hy);
  }
}

export class World {
  readonly root = new THREE.Group();
  readonly sets: SetPiece[];
  private stadium: StadiumSet; private office: OfficeSet;
  private actors = new Map<string, Actor>();
  private props = new Map<string, THREE.Group>();
  private bubbles: { m: THREE.Mesh; c: HTMLCanvasElement; t: THREE.CanvasTexture; key: string }[] = [];
  private puffs: THREE.Sprite[] = []; private flashes: THREE.Sprite[] = [];
  private notes: THREE.InstancedMesh;
  private stampProp: THREE.Group;
  private v = new THREE.Vector3(); private w = new THREE.Vector3();

  constructor() {
    this.stadium = new StadiumSet(); this.office = new OfficeSet();
    this.sets = [this.stadium, new ClubSet(), this.office, new LockerSet()];
    for (const s of this.sets) { s.root.visible = false; this.root.add(s.root); }
    this.stampProp = makeProp("stamp"); this.root.add(this.stampProp);
    const dust = glowTex("rgba(214,196,170,0.85)", "rgba(214,196,170,0)"), fl = glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0)");
    for (let i = 0; i < 8; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: dust, transparent: true, depthWrite: false })); p.visible = false; this.puffs.push(p); this.root.add(p); }
    for (let i = 0; i < 20; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: fl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(4, 4, 4) })); p.visible = false; this.flashes.push(p); this.root.add(p); }
    const ng = new THREE.PlaneGeometry(0.2, 0.088);
    this.notes = new THREE.InstancedMesh(ng, std({ map: tex(noteTex()), side: THREE.DoubleSide, roughness: 0.9 }), 60);
    this.notes.castShadow = true; this.notes.receiveShadow = true; this.notes.visible = false; this.notes.frustumCulled = false; this.root.add(this.notes);
  }

  private actor(id: string, res: number) {
    let a = this.actors.get(id);
    if (!a) { a = new Actor(res); this.actors.set(id, a); this.root.add(a.group); }
    return a;
  }
  private prop(key: string, kind: PropKind) {
    let p = this.props.get(key);
    if (!p) { p = makeProp(kind); this.props.set(key, p); this.root.add(p); }
    return p;
  }
  /** a world point -> design units in the actor's card plane, along the camera ray */
  private toDesign(a: Actor, P: V3, cam: THREE.Camera): P2 {
    const pos = a.group.position, yaw = a.yaw, n = this.v.set(Math.sin(yaw), 0, Math.cos(yaw));
    const d = this.w.set(P[0], P[1], P[2]).sub(cam.position), den = d.dot(n);
    if (Math.abs(den) < 1e-6) return [300, 500];
    const s = pos.clone().sub(cam.position).dot(n) / den, hit = cam.position.clone().addScaledVector(d, s).sub(pos);
    const lx = hit.x * Math.cos(yaw) - hit.z * Math.sin(yaw), ly = hit.y;
    return [300 + lx / (UNIT * a.scale), FEET - ly / (UNIT * a.scale)];
  }
  private arm(a: Actor, A: ArmW | undefined, cam: THREE.Camera): Arm | undefined {
    if (!A || !("world" in A)) return A;
    return { hand: this.toDesign(a, A.world, cam), bend: A.bend, front: A.front };
  }

  /** set up everything for frame f; returns the camera's look point (the default focus) */
  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, id = shotAt(f).id, c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.05; cam.far = 900; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const look = new THREE.Vector3(...c.look);
    const si = SET_OF[id], set = this.sets[si];
    this.sets.forEach((s, i) => { s.root.visible = i === si; });
    scene.fog = set.fog; scene.background = set.bg;
    set.update(id, t, cam, look);

    const st = stage(id, t);
    for (const a of this.actors.values()) a.used = false;
    for (const p of this.props.values()) p.visible = false;
    for (const d of st.people) {
      const a = this.actor(d.id, d.res ?? 1);
      a.group.position.set(d.x, d.y, d.z);
      a.face(cam, set.key);
      const pose: Pose = { ...(d.pose as PoseW), armL: this.arm(a, d.pose.armL, cam), armR: this.arm(a, d.pose.armR, cam) } as Pose;
      a.set(d.look, pose, d.x, d.y, d.z, { roll: d.roll, ground: d.ground, lookId: d.lookId });
      for (const side of ["L", "R"] as const) {
        const h = d.hold?.[side];
        if (!h) continue;
        const p = this.prop(`${d.id}|${side}|${h.kind}`, h.kind);
        p.visible = true;
        if (h.at) p.position.set(...h.at); else a.hand(side, p.position, h.toward ?? 0.05);
        p.rotation.set(0, a.yaw, (h.rot ?? 0) + (side === "L" ? 0.15 : -0.15));
        if (h.kind === "scroll") {
          const sheet = p.getObjectByName("sheet")!, amt = h.amount ?? 0, len = 0.4 + amt * Math.max(0.1, p.position.y - 0.4);
          sheet.scale.y = len / 0.4; sheet.position.y = -len / 2;
          p.getObjectByName("roll")!.position.y = -len;
          p.rotation.z = 0;
        }
        if (h.kind === "contract") p.rotation.z = (side === "L" ? -0.2 : 0.2);
      }
    }
    for (const a of this.actors.values()) { if (!a.used) a.hide(); else a.group.visible = true; }

    // the stamp in the president's hand (shot 3)
    this.stampProp.visible = !!st.stamp;
    if (st.stamp) { this.stampProp.position.set(...st.stamp); this.stampProp.rotation.set(0, 0.3, 0); }
    // balls
    this.stadium.hookBall.visible = !!st.hookBall; if (st.hookBall) { this.stadium.hookBall.position.set(...st.hookBall); this.stadium.hookBall.rotation.set(t * 14, t * 9, 0); }
    this.stadium.runBall.visible = !!st.runBall; if (st.runBall) { this.stadium.runBall.position.set(...st.runBall); this.stadium.runBall.rotation.z = -st.runBall[0] / 0.11; }
    // bubbles
    st.bubbles.forEach((b, i) => {
      let e = this.bubbles[i];
      if (!e) {
        const cv = canvas(720, 640), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, color: new THREE.Color(0.92, 0.92, 0.92), fog: false }));
        m.renderOrder = 5; this.root.add(m); e = this.bubbles[i] = { m, c: cv, t: tx, key: "" };
      }
      const key = `${b.kind}${b.i}|${Math.round(b.k * 40)}`;
      if (key !== e.key) { drawBubble(e.c, b); e.t.needsUpdate = true; e.key = key; }
      e.m.visible = true; e.m.position.set(b.x, b.y, b.z); e.m.quaternion.copy(cam.quaternion); e.m.scale.set(b.w, b.h * (640 / 720) * (720 / 640), 1);
    });
    for (let i = st.bubbles.length; i < this.bubbles.length; i++) this.bubbles[i].m.visible = false;
    // dust puffs (the brawl) and camera flashes (the hook)
    this.puffs.forEach((p, i) => {
      const q = st.puffs[i]; p.visible = !!q; if (!q) return;
      p.position.set(q.x, q.y, q.z); const s = q.s * (0.6 + q.u); p.scale.set(s, s * 0.85, 1); (p.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * q.u) * 0.9;
    });
    this.flashes.forEach((p, i) => {
      const q = st.flashes[i]; p.visible = !!q; if (!q) return;
      p.position.set(q.x, q.y, q.z); const s = 0.5 + 0.9 * (1 - q.u); p.scale.set(s, s, 1); (p.material as THREE.SpriteMaterial).opacity = 1 - q.u;
    });
    // the doubled salary: banknotes flutter down round Kaiser
    this.notes.visible = st.rain >= 0;
    if (st.rain >= 0) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
      for (let i = 0; i < this.notes.count; i++) {
        const d = ((i * 0.618) % 1) * 1.2, tau = st.rain - d, h1 = Math.sin(i * 12.9898) * 43758.5453 % 1, h2 = Math.sin(i * 78.233) * 12345.678 % 1;
        let y = 3.0 - 0.9 * tau; if (tau < 0) y = 9;
        if (y < 0.02) y = 0.02 + Math.abs(h1) * 0.01;
        p.set(K_LS[0] + (Math.abs(h1) - 0.5) * 3.0 + 0.2 * Math.sin(tau * 3 + i), y, K_LS[1] - 0.2 - Math.abs(h2) * 1.4 + 0.15 * Math.cos(tau * 2.4 + i));
        const ground = y <= 0.03;
        e.set(ground ? -Math.PI / 2 : Math.sin(tau * 4 + i) * 1.2, i, ground ? 0 : Math.cos(tau * 3 + i) * 1.4); q.setFromEuler(e);
        m4.compose(p, q, s); this.notes.setMatrixAt(i, m4);
      }
      this.notes.instanceMatrix.needsUpdate = true;
    }
    // debug (test stills only): inputProps { post: { dbg: "noactors" | "nofx" } }
    const dbg = (getInputProps() as { post?: { dbg?: string } }).post?.dbg;
    if (dbg === "noactors") for (const a of this.actors.values()) a.group.visible = false;
    if (dbg === "nofx") set.root.traverse((o) => { if ((o as THREE.Mesh).material && ((o as THREE.Mesh).material as THREE.Material).blending === THREE.AdditiveBlending) o.visible = false; });
    return look;
  }
}
