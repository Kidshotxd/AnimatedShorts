// A lantern-look person: a camera-facing lit card (litCard: Lambert with a fixed normal between the key light and
// the lens, so it takes the scene's light colour and receives shadows), an invisible key-facing card standing a little
// behind it that casts the shadow, and a soft contact blob. The canvas is only redrawn when look/pose change.
// Hands are tracked so real 3D props (phone, contract, cash, card, stamp) can be put in them.
import * as THREE from "three";
import { canvas, tex } from "../lantern/tex";
import { drawFigure, FEET, Hands, Look, Pose } from "../lantern/figure";
import { cardNormal, litCard } from "../lantern/stadium";
import { contractTex, noteTex, std } from "./kit";

export const UNIT = 1.75 / 980;
/** figures are drawn 15 % bigger than the look test so heads land where story.ts frames them (~1.95 m) */
export const SCALE = 1.15;
/** the card shows design x -150..750, y -300..1000: margin round the 600 x 1000 figure box so a leaning body, a tilted
 *  head, raised arms or an afro never get clipped at the card edge */
export const FR = { x: -150, y: -300, w: 900 }, FR_H = 1300;
const q = (v: number) => Math.round(v * 40) / 40;
const keyOf = (o: unknown) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

let BLOB: THREE.Material | null = null;
const blobMat = () => {
  if (BLOB) return BLOB;
  const c = canvas(128, 128), g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,0.6)"); gr.addColorStop(0.55, "rgba(0,0,0,0.25)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  BLOB = new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false });
  return BLOB;
};

export class Actor {
  readonly group = new THREE.Group();
  private readonly yawN = new THREE.Group();
  private readonly rollN = new THREE.Group();
  private readonly cYaw = new THREE.Group();
  private readonly cRoll = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly caster: THREE.Mesh;
  readonly blob: THREE.Mesh;
  private readonly cv: HTMLCanvasElement;
  private readonly tx: THREE.CanvasTexture;
  private readonly uN = { value: new THREE.Vector3(0, 0, 1) };
  private key = "";
  hands: Hands = { L: [180, 600], R: [420, 600] };
  used = false;
  scale = SCALE;
  constructor(res = 1.2, scale = SCALE) {
    this.scale = scale;
    this.cv = canvas(Math.round(FR.w * res), Math.round(FR_H * res));
    this.tx = new THREE.CanvasTexture(this.cv); this.tx.colorSpace = THREE.SRGBColorSpace; this.tx.anisotropy = 8;
    const W = FR.w * UNIT * scale, H = FR_H * UNIT * scale;
    const geo = new THREE.PlaneGeometry(W, H);
    geo.translate((FR.x + FR.w / 2 - 300) * UNIT * scale, (FEET - (FR.y + FR_H / 2)) * UNIT * scale, 0); // design (300, FEET) = card origin
    this.mesh = new THREE.Mesh(geo, litCard(this.tx, this.uN));
    this.mesh.receiveShadow = true;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tx, alphaTest: 0.45, side: THREE.DoubleSide });
    this.caster = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.caster.castShadow = true; this.caster.customDepthMaterial = depth;
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.3 * scale, 32), blobMat());
    this.blob.rotation.x = -Math.PI / 2; this.blob.scale.set(1.25, 0.6, 1); this.blob.renderOrder = 1;
    this.rollN.add(this.mesh); this.yawN.add(this.rollN);
    this.cRoll.add(this.caster); this.cYaw.add(this.cRoll);
    this.group.add(this.yawN, this.cYaw);
    this.group.visible = false;
  }
  /** place and pose; `ground` = floor height under the figure for the contact blob (null = no blob, e.g. mid-air) */
  set(look: Look, pose: Pose, x: number, y: number, z: number, o: { roll?: number; ground?: number | null; lookId?: string } = {}) {
    const k = (o.lookId ?? String(look.seed)) + keyOf(pose);
    if (k !== this.key) { this.hands = drawFigure(this.cv, look, pose, FR); this.tx.needsUpdate = true; this.key = k; }
    this.group.position.set(x, y, z);
    this.rollN.rotation.z = o.roll ?? 0; this.cRoll.rotation.z = o.roll ?? 0;
    const g = o.ground === undefined ? y : o.ground;
    this.blob.visible = g !== null;
    if (g !== null) { this.blob.position.set(0, g - y + 0.008, 0); const lift = Math.max(0, y - g); this.blob.scale.set(1.25 / (1 + lift), 0.6 / (1 + lift), 1); }
    this.group.visible = true; this.used = true;
  }
  /** turn to the lens and set the card's lighting normal for this scene's key light */
  face(cam: THREE.Camera, key: THREE.Vector3) {
    const p = this.group.position, yaw = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
    this.yawN.rotation.y = yaw;
    cardNormal(this.uN.value, key, new THREE.Vector3(cam.position.x - p.x, 0, cam.position.z - p.z), yaw);
    // the shadow caster stands a little behind the card (away from the key) so it never shades its own card
    this.cYaw.rotation.y = Math.atan2(key.x, key.z);
    this.cYaw.position.set(-key.x, 0, -key.z).normalize().multiplyScalar(0.3 * this.scale);
    this.blob.position.x = this.cYaw.position.x * 0.4; this.blob.position.z = this.cYaw.position.z * 0.4;
  }
  /** world position of a hand (design units -> card plane), nudged toward the lens */
  hand(side: "L" | "R", out: THREE.Vector3, toward = 0.05) {
    const h = this.hands[side];
    out.set((h[0] - 300) * UNIT * this.scale, (FEET - h[1]) * UNIT * this.scale, toward);
    this.group.updateMatrixWorld(true);
    return this.mesh.localToWorld(out);
  }
  get yaw() { return this.yawN.rotation.y; }
  hide() { this.group.visible = false; this.used = false; }
}

// ---------------- hand props (real 3D, lit by the scene) ----------------
export type PropKind = "phone" | "contract" | "cash" | "card" | "stamp" | "scroll";
const paperMat = (c: HTMLCanvasElement) => std({ map: tex(c), roughness: 0.9, side: THREE.DoubleSide });

export function makeProp(kind: PropKind): THREE.Group {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh) => { m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  if (kind === "phone") {
    // a chunky toy phone: red body, yellow keypad, stubby antenna with a ball tip, a speaker grille
    const red = std({ color: "#d8352a", roughness: 0.35 }), yel = std({ color: "#f2c53a", roughness: 0.4 }), blk = std({ color: "#1b1b1f", roughness: 0.5 });
    add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.05), red));
    const scr = add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.01), std({ color: "#9ad0a8", emissive: "#6abf8a", emissiveIntensity: 0.35, roughness: 0.2 }))); scr.position.set(0, 0.055, 0.027);
    for (let i = 0; i < 9; i++) { const b = add(new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), yel)); b.rotation.x = Math.PI / 2; b.position.set(-0.025 + (i % 3) * 0.025, -0.01 - Math.floor(i / 3) * 0.028, 0.027); }
    const ant = add(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), blk)); ant.position.set(0.035, 0.18, 0);
    const tip = add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), yel)); tip.position.set(0.035, 0.245, 0);
  } else if (kind === "contract" || kind === "scroll") {
    const m = paperMat(contractTex(true));
    const geo = new THREE.PlaneGeometry(0.3, 0.4, 6, 8);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.02 * Math.sin((p.getY(i) / 0.4 + 0.5) * Math.PI)); // slight curl
    geo.computeVertexNormals();
    const sheet = add(new THREE.Mesh(geo, m)); sheet.position.y = -0.17; sheet.name = "sheet";
    if (kind === "scroll") {
      const roll = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 16), std({ color: "#efe7d4", roughness: 0.9 })));
      roll.rotation.z = Math.PI / 2; roll.name = "roll";
    }
  } else if (kind === "cash") {
    const m = paperMat(noteTex());
    for (let i = 0; i < 5; i++) { const n = add(new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.088), m)); n.rotation.z = 0.9 - i * 0.22; n.position.set(0, 0.05, 0.004 * i); n.geometry.translate(0.09, 0, 0); }
    const band = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.04), std({ color: "#c9a24a", roughness: 0.6 }))); band.position.set(0.01, 0.02, 0.01);
  } else if (kind === "card") {
    const c = add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.004), std({ color: "#e0201e", emissive: "#5a0808", roughness: 0.35 }))); c.position.y = 0.07;
  } else if (kind === "stamp") {
    const wood = std({ color: "#7a4a2a", roughness: 0.6 });
    const h = add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), wood)); h.position.y = 0.0;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 10), wood)).position.y = -0.06;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.06), std({ color: "#2a2a2e", roughness: 0.5 }))).position.y = -0.12;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.008, 0.055), std({ color: "#c81e28", roughness: 0.4 }))).position.y = -0.139;
  }
  g.visible = false;
  return g;
}
