// The club president's office (shot 3): late-afternoon sun pours in through a tall side window on the right of frame
// (world -x) and throws the mullions across the desk and the rug; the big window behind the desk shows the city and
// the sky (depth behind the president). Wood panelling, wallpaper, bookshelves, trophies, pennants, a leather chair,
// the desk dressed with lamp, phone, folders and the contract. Key: warm sun; fill: cool sky light; practical: desk lamp.
import * as THREE from "three";
import { canvas, rng, tex } from "../lantern/tex";
import { std, box, bxx, cyl, floor, rep, plasterTex, plankTex, carpetTex, wallpaperTex, skylineTex, booksTex, posterTex, contractTex, glowTex } from "./kit";
import { OF, DESK_Z, DESK_Y, CONTRACT, T_STAMP, T_CONTRACT } from "./story";
import type { SetPiece, Grade } from "./setStadium";

const X = OF[0], Z = OF[2];
const BACK = Z + 3.2, LEFTW = X - 4.2, RIGHTW = X + 4.2, CEIL = 3.3; // LEFTW = world -x = screen right

export class OfficeSet implements SetPiece {
  readonly root = new THREE.Group();
  readonly key = new THREE.Vector3(-0.78, 0.42, -0.46).normalize();
  readonly fog = new THREE.FogExp2("#d8c4a6", 0.018);
  readonly bg = new THREE.Color("#d8c4a6");
  readonly grade: Grade = { sat: 0.95, contrast: 1.1, lift: [0.02, 0.016, 0.04], gain: [1.05, 0.99, 0.92], vig: 0.34 };
  readonly bloom = 0.3; readonly exposure = 1.0;
  readonly contract: THREE.Mesh;
  private ctOn: THREE.Texture; private ctOff: THREE.Texture;
  private sun = new THREE.DirectionalLight("#ffc98a", 6.2);
  private motes: THREE.Points;

  constructor() {
    const R = this.root;
    // ----- shell -----
    R.add(floor(9, 10, std({ map: rep(plankTex("#8a5a36", "#7a4e2e", 301, 10), 4, 4), roughness: 0.55 }), X, 0, Z));
    R.add(floor(4.6, 3.6, std({ map: tex(carpetTex("#7a2a26", "#d8b46a", 302)), roughness: 1 }), X + 0.2, 0.006, Z + 0.9));
    const paper = std({ map: rep(wallpaperTex("#d9c9a4", "#b89a6a", 303), 3, 1.2), roughness: 0.9 });
    const panel = std({ map: rep(plankTex("#5a361e", "#4e2e1a", 304, 4), 2, 0.5), roughness: 0.6 });
    const trim = std({ color: "#3e2412", roughness: 0.5 });
    R.add(bxx(std({ map: rep(plasterTex("#efe6d4", 305), 2, 2), roughness: 0.95 }), LEFTW, RIGHTW, CEIL, CEIL + 0.1, Z - 5, BACK + 0.2, false));
    // back wall with the big city window (x X-1.7..X+1.7, y 1.0..2.8)
    const wx0 = X - 1.7, wx1 = X + 1.7, wy0 = 1.0, wy1 = 2.8;
    R.add(bxx(paper, LEFTW, wx0, 0, CEIL, BACK, BACK + 0.15), bxx(paper, wx1, RIGHTW, 0, CEIL, BACK, BACK + 0.15));
    R.add(bxx(paper, wx0, wx1, 0, wy0, BACK, BACK + 0.15), bxx(paper, wx0, wx1, wy1, CEIL, BACK, BACK + 0.15));
    R.add(bxx(panel, LEFTW, RIGHTW, 0, 0.95, BACK - 0.03, BACK), bxx(trim, LEFTW, RIGHTW, 0.95, 1.0, BACK - 0.06, BACK));
    for (const x of [wx0, X, wx1]) R.add(bxx(trim, x - 0.05, x + 0.05, wy0, wy1, BACK - 0.02, BACK + 0.1));
    for (const y of [wy0, (wy0 + wy1) / 2, wy1]) R.add(bxx(trim, wx0, wx1, y - 0.04, y + 0.04, BACK - 0.02, BACK + 0.1));
    // curtains
    const curt = std({ color: "#7a1e22", roughness: 0.95, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 3.0, 8, 1), curt); const p = c.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, 0.06 * Math.sin(p.getX(i) * 22)); c.geometry.computeVertexNormals(); c.position.set(X + s * 2.1, 1.65, BACK - 0.12); c.castShadow = true; R.add(c); }
    // the city beyond (far plane, unfogged, bright)
    const city = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ map: tex(skylineTex()), fog: false, color: new THREE.Color(2.3, 2.15, 2.0) }));
    city.position.set(X, 2.6, BACK + 14); city.rotation.y = Math.PI; R.add(city);
    // side walls: screen-left (world +x) solid with shelves; screen-right (world -x) with the tall sun window
    R.add(bxx(paper, RIGHTW, RIGHTW + 0.15, 0, CEIL, Z - 5, BACK));
    R.add(bxx(panel, RIGHTW - 0.03, RIGHTW, 0, 0.95, Z - 5, BACK));
    const sz0 = Z - 1.6, sz1 = Z + 0.6, sy0 = 0.7, sy1 = 3.0;
    R.add(bxx(paper, LEFTW - 0.15, LEFTW, 0, CEIL, Z - 5, sz0), bxx(paper, LEFTW - 0.15, LEFTW, 0, CEIL, sz1, BACK));
    R.add(bxx(paper, LEFTW - 0.15, LEFTW, 0, sy0, sz0, sz1), bxx(paper, LEFTW - 0.15, LEFTW, sy1, CEIL, sz0, sz1));
    for (const z of [sz0, (sz0 + sz1) / 2, sz1]) R.add(bxx(trim, LEFTW - 0.12, LEFTW + 0.02, sy0, sy1, z - 0.05, z + 0.05));
    for (const y of [sy0, 1.45, 2.2, sy1]) R.add(bxx(trim, LEFTW - 0.12, LEFTW + 0.02, y - 0.035, y + 0.035, sz0, sz1));
    const skyOut = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe4b8").multiplyScalar(1.6), fog: false }));
    skyOut.position.set(LEFTW - 6, 2, Z - 0.5); skyOut.rotation.y = Math.PI / 2; R.add(skyOut);

    // ----- the desk -----
    const wood = std({ map: rep(plankTex("#6a3a1e", "#5e3218", 306, 6), 1, 1), roughness: 0.45 });
    const dx0 = X + 0.3 - 1.1, dx1 = X + 0.3 + 1.1, dz0 = DESK_Z - 0.5, dz1 = DESK_Z + 0.35;
    R.add(bxx(wood, dx0, dx1, DESK_Y - 0.05, DESK_Y, dz0, dz1));
    R.add(bxx(std({ color: "#2e4a32", roughness: 0.7 }), dx0 + 0.15, dx1 - 0.15, DESK_Y, DESK_Y + 0.004, dz0 + 0.1, dz1 - 0.1, false)); // leather inlay
    for (const s of [-1, 1]) R.add(bxx(wood, s < 0 ? dx0 : dx1 - 0.55, s < 0 ? dx0 + 0.55 : dx1, 0, DESK_Y - 0.05, dz0 + 0.03, dz1 - 0.03));
    R.add(bxx(wood, dx0 + 0.55, dx1 - 0.55, 0.1, DESK_Y - 0.05, dz0 + 0.08, dz0 + 0.12)); // modesty panel
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) R.add(box(0.06, 0.02, 0.02, std({ color: "#c9a24a", metalness: 0.8, roughness: 0.3 }), (s < 0 ? dx0 + 0.27 : dx1 - 0.27), 0.18 + j * 0.22, dz0 - 0.005));
    // desk dressing
    const brass = std({ color: "#c9a24a", metalness: 0.85, roughness: 0.3 });
    R.add(cyl(0.1, 0.12, 0.04, brass, dx0 + 0.3, DESK_Y + 0.02, DESK_Z + 0.15, 16), cyl(0.012, 0.012, 0.38, brass, dx0 + 0.3, DESK_Y + 0.2, DESK_Z + 0.15, 8));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.12, 20, 1, true, 0, Math.PI), std({ color: "#1e5a32", roughness: 0.3, side: THREE.DoubleSide, emissive: "#203a10", emissiveIntensity: 0.3 }));
    shade.rotation.set(Math.PI / 2, 0, Math.PI / 2); shade.position.set(dx0 + 0.3, DESK_Y + 0.4, DESK_Z + 0.08); R.add(shade);
    R.add(cyl(0.035, 0.035, 0.1, std({ color: "#fff4d8", emissive: "#ffd9a0", emissiveIntensity: 3 }), dx0 + 0.3, DESK_Y + 0.37, DESK_Z + 0.08, 10));
    const lamp = new THREE.PointLight("#ffc880", 1.2, 3, 2); lamp.position.set(dx0 + 0.3, DESK_Y + 0.3, DESK_Z + 0.05); R.add(lamp);
    // rotary phone, folders, pen stand, name plate, cigar box, a mini ball on a stand
    R.add(box(0.22, 0.08, 0.18, std({ color: "#1b1b1f", roughness: 0.3 }), dx1 - 0.35, DESK_Y + 0.04, DESK_Z + 0.12));
    const hs = cyl(0.025, 0.025, 0.22, std({ color: "#1b1b1f", roughness: 0.3 }), dx1 - 0.35, DESK_Y + 0.11, DESK_Z + 0.12, 10); hs.rotation.z = Math.PI / 2; R.add(hs);
    const fcol = ["#c9b27a", "#8a3a2a", "#2a4a7a", "#c9b27a"];
    for (let i = 0; i < 4; i++) { const f = box(0.32, 0.025, 0.24, std({ color: fcol[i], roughness: 0.8 }), dx1 - 0.6, DESK_Y + 0.013 + i * 0.026, DESK_Z - 0.2); f.rotation.y = 0.08 * (i - 1.5); R.add(f); }
    const np = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.05), [brass, brass, brass, brass, brass, std({ map: tex(namePlate()), roughness: 0.4, metalness: 0.4 })]);
    np.position.set(X + 0.3, DESK_Y + 0.05, dz0 + 0.1); np.rotation.y = Math.PI; np.rotation.x = 0.25; np.castShadow = true; R.add(np);
    R.add(cyl(0.03, 0.035, 0.1, brass, dx0 + 0.65, DESK_Y + 0.05, DESK_Z - 0.15, 12));
    for (let i = 0; i < 3; i++) { const pen = cyl(0.005, 0.005, 0.14, std({ color: ["#1b1b1f", "#8a1a1a", "#c9a24a"][i] }), dx0 + 0.65 + (i - 1) * 0.012, DESK_Y + 0.12, DESK_Z - 0.15, 6); pen.rotation.z = (i - 1) * 0.15; R.add(pen); }
    R.add(box(0.26, 0.07, 0.16, std({ color: "#5a2a14", roughness: 0.4 }), dx0 + 0.95, DESK_Y + 0.035, DESK_Z + 0.2));
    // the contract on the desk (stamped at T_STAMP; Kaiser picks it up at T_CONTRACT)
    this.ctOff = tex(contractTex(false)); this.ctOn = tex(contractTex(true));
    this.contract = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.45), std({ map: this.ctOff, roughness: 0.9 }));
    this.contract.rotation.set(-Math.PI / 2, 0, Math.PI + 0.12); this.contract.position.set(CONTRACT[0], CONTRACT[1] + 0.006, CONTRACT[2]); this.contract.receiveShadow = true; R.add(this.contract);
    // leather chair behind the desk
    const leather = std({ color: "#3a2016", roughness: 0.45 });
    R.add(bxx(leather, X - 0.15, X + 0.75, 0.45, 0.6, DESK_Z + 0.75, DESK_Z + 1.35), bxx(leather, X - 0.2, X + 0.8, 0.55, 1.75, DESK_Z + 1.35, DESK_Z + 1.55));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) R.add(cyl(0.012, 0.012, 0.02, brass, X - 0.05 + i * 0.27, 0.8 + j * 0.3, DESK_Z + 1.34, 6));
    R.add(cyl(0.04, 0.04, 0.45, std({ color: "#222", metalness: 0.7 }), X + 0.3, 0.22, DESK_Z + 1.05, 8));

    // ----- screen-left wall: bookshelves with trophies -----
    const shelfM = std({ color: "#4a2a16", roughness: 0.55 });
    const books = std({ map: tex(booksTex(307)), roughness: 0.8 }), books2 = std({ map: tex(booksTex(308)), roughness: 0.8 });
    for (const zc of [Z - 2.6, Z - 0.9]) {
      R.add(bxx(shelfM, RIGHTW - 0.45, RIGHTW, 0, 2.6, zc - 0.8, zc - 0.75), bxx(shelfM, RIGHTW - 0.45, RIGHTW, 0, 2.6, zc + 0.75, zc + 0.8));
      for (let k = 0; k < 5; k++) {
        const y = 0.1 + k * 0.52; R.add(bxx(shelfM, RIGHTW - 0.45, RIGHTW, y, y + 0.04, zc - 0.75, zc + 0.75));
        if (k < 4) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.45), k % 2 ? books : books2); b.position.set(RIGHTW - 0.3, y + 0.26, zc); b.rotation.y = -Math.PI / 2; R.add(b); }
      }
    }
    // trophies
    const gold = std({ color: "#d8a93a", metalness: 0.9, roughness: 0.25 }), silver = std({ color: "#d0d4da", metalness: 0.9, roughness: 0.2 });
    const trophy = (x: number, y: number, z: number, s: number, m: THREE.Material) => {
      R.add(box(0.14 * s, 0.08 * s, 0.14 * s, std({ color: "#2a1a10" }), x, y + 0.04 * s, z));
      R.add(cyl(0.02 * s, 0.03 * s, 0.14 * s, m, x, y + 0.15 * s, z, 10));
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m); cup.rotation.x = Math.PI; cup.position.set(x, y + 0.32 * s, z); cup.castShadow = true; R.add(cup);
      for (const sd of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.05 * s, 0.01 * s, 6, 12, Math.PI), m); h.position.set(x + sd * 0.1 * s, y + 0.3 * s, z); h.rotation.z = sd * Math.PI / 2; R.add(h); }
    };
    trophy(RIGHTW - 0.25, 2.18, Z - 3.0, 1.4, gold); trophy(RIGHTW - 0.25, 2.18, Z - 2.2, 1.1, silver); trophy(RIGHTW - 0.25, 2.18, Z - 1.3, 1.3, gold); trophy(RIGHTW - 0.25, 2.18, Z - 0.5, 1.0, silver);
    trophy(dx1 - 0.15, DESK_Y, DESK_Z + 0.22, 0.9, gold);
    // a glass cabinet of trophies behind the desk, screen-left of the window
    R.add(bxx(shelfM, X + 2.3, X + 3.7, 0, 1.0, BACK - 0.5, BACK - 0.05));
    for (let i = 0; i < 4; i++) trophy(X + 2.45 + i * 0.37, 1.0, BACK - 0.27, 0.8 + (i % 2) * 0.3, i % 2 ? silver : gold);
    // pennants and framed photos
    const pen = (x: number, y: number, z: number, ry: number, col: string, s: number) => {
      const c = canvas(256, 128), g = c.getContext("2d")!; g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 64); g.lineTo(0, 128); g.fill(); g.fillStyle = "#f4efe2"; g.font = "900 40px Arial"; g.fillText(s ? "FC" : "RIO", 20, 78);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), std({ map: tex(c), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(0, ry, -0.35); R.add(m);
    };
    pen(X - 2.6, 2.5, BACK - 0.02, Math.PI, "#c8352e", 1); pen(X - 3.3, 2.1, BACK - 0.02, Math.PI, "#1e3f7a", 0); pen(X + 2.9, 2.6, BACK - 0.02, Math.PI, "#c8352e", 0);
    const frame = (x: number, y: number, z: number, ry: number, k: "team" | "trophy" | "club", w = 0.5, h = 0.62) => {
      const fr = box(w + 0.08, h + 0.08, 0.04, std({ color: "#2a1a0e", roughness: 0.4 }), x, y, z); fr.rotation.y = ry; R.add(fr);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: tex(posterTex(k)), roughness: 0.6 })); p.position.set(x - Math.sin(ry) * 0.025, y, z - Math.cos(ry) * 0.025); p.rotation.y = ry; R.add(p);
    };
    frame(X - 2.6, 1.7, BACK - 0.03, Math.PI, "team", 0.7, 0.55); frame(X - 3.5, 1.55, BACK - 0.03, Math.PI, "trophy"); frame(X + 2.5, 1.85, BACK - 0.03, Math.PI, "club", 0.6, 0.72);
    // coat stand, globe, potted palm, filing cabinet, a ball on a plinth, a water cooler
    const dark = std({ color: "#2a1a10", roughness: 0.5 });
    R.add(cyl(0.025, 0.025, 1.8, dark, X - 3.6, 0.9, Z - 2.6, 8), cyl(0.2, 0.25, 0.04, dark, X - 3.6, 0.02, Z - 2.6, 12));
    R.add(box(0.35, 0.7, 0.12, std({ color: "#5a5f6a", roughness: 0.8 }), X - 3.6, 1.35, Z - 2.55));
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), std({ map: tex(globeTex()), roughness: 0.5 })); globe.position.set(X + 3.4, 1.15, Z + 1.6); globe.rotation.z = 0.4; globe.castShadow = true; R.add(globe, cyl(0.02, 0.02, 0.9, brass, X + 3.4, 0.5, Z + 1.6, 8), cyl(0.18, 0.22, 0.05, dark, X + 3.4, 0.03, Z + 1.6, 16));
    R.add(cyl(0.22, 0.17, 0.4, std({ color: "#8a4a2a", roughness: 0.8 }), X - 3.5, 0.2, BACK - 0.5, 16));
    const leafM = std({ color: "#3e6a2e", roughness: 0.7, side: THREE.DoubleSide }), rr = rng(311);
    for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.9), leafM); l.geometry.translate(0, 0.45, 0); l.position.set(X - 3.5, 0.38, BACK - 0.5); l.rotation.set(0.5 + rr() * 0.6, rr() * Math.PI * 2, 0, "YXZ"); l.castShadow = true; R.add(l); }
    R.add(bxx(std({ color: "#7a7e86", metalness: 0.5, roughness: 0.5 }), X + 3.6, X + 4.15, 0, 1.3, Z + 2.2, Z + 2.8));
    for (let j = 0; j < 4; j++) R.add(box(0.03, 0.04, 0.2, std({ color: "#c9ccd0", metalness: 0.8 }), X + 3.58, 0.2 + j * 0.32, Z + 2.5));

    // ----- light -----
    this.sun.position.set(X, 0, Z).addScaledVector(this.key, 30); this.sun.target.position.set(X + 0.5, 0.6, Z + 0.5);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 3;
    const sc = this.sun.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 5; sc.far = 60;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#9ab4e0", "#7a5a3a", 1.5));
    // soft sky bounce from the back window (cool rim on the president)
    const rim = new THREE.SpotLight("#cfdcff", 14, 8, 0.9, 1, 1.5); rim.position.set(X, 2.4, BACK - 0.3); rim.target.position.set(X, 1.2, Z); R.add(rim, rim.target);
    // light shafts through the side window + dust motes
    const shaftM = new THREE.MeshBasicMaterial({ map: glowTex("rgba(255,214,150,0.22)", "rgba(255,214,150,0)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 6), shaftM);
      const along = this.key.clone().negate();
      s.position.set(LEFTW, 1.9, sz0 + 0.35 + i * 0.75).addScaledVector(along, 2.2);
      s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
      R.add(s);
    }
    const N = 220, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) pos.set([LEFTW + rr() * 4, 0.4 + rr() * 2.6, sz0 - 0.5 + rr() * 3], i * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex(), size: 0.018, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffe2b0" }));
    this.motes.userData.base = pos.slice(); R.add(this.motes);
    R.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent && !(m.material instanceof THREE.MeshBasicMaterial)) m.receiveShadow = true; });
  }

  update(id: number, t: number) {
    const stamped = id === 3 && t >= T_STAMP;
    (this.contract.material as THREE.MeshStandardMaterial).map = stamped ? this.ctOn : this.ctOff;
    this.contract.visible = !(id === 3 && t >= T_CONTRACT - 0.2);
    const p = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute, b = this.motes.userData.base as Float32Array;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, b[i * 3] + 0.05 * Math.sin(t * 0.4 + i), b[i * 3 + 1] + 0.08 * Math.sin(t * 0.3 + i * 1.7), b[i * 3 + 2] + 0.05 * Math.cos(t * 0.35 + i));
    p.needsUpdate = true;
  }
}

function namePlate() {
  const c = canvas(512, 96), g = c.getContext("2d")!;
  g.fillStyle = "#c9a24a"; g.fillRect(0, 0, 512, 96); g.fillStyle = "#2a1a0e"; g.font = "700 52px Georgia"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("PRESIDENTE", 256, 50);
  return c;
}
function globeTex() {
  const c = canvas(512, 256), g = c.getContext("2d")!, r = rng(331);
  g.fillStyle = "#5a8ab0"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#d8c08a";
  for (let i = 0; i < 9; i++) { g.beginPath(); const x = r() * 512, y = 40 + r() * 170; for (let k = 0; k < 10; k++) g.lineTo(x + Math.cos(k / 10 * 6.28) * (30 + r() * 40), y + Math.sin(k / 10 * 6.28) * (20 + r() * 30)); g.fill(); }
  return c;
}
