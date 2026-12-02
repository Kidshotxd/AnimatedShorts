// The locker room (shots 5 and 7): cool fluorescent tubes overhead (the key: steep, slightly green-white, hard-ish
// shadows under the bench), a cool fill, tiled walls and floor, a row of steel lockers with shirts on hooks above the
// long bench, boots, towels, ball bag, kit hamper, tactics board, a clock; the door in the left wall swings open on the
// owner (a warm corridor behind it), and an opening to the showers adds depth behind the team.
import * as THREE from "three";
import { canvas, rng, tex } from "../lantern/tex";
import { std, box, bxx, cyl, floor, rep, tileTex, lockerTex, plankTex, boardTex, plasterTex, glowTex } from "./kit";
import { ballTex } from "../lantern/tex";
import { LK, LDOOR, SEAT_Y, T_DOOR, clamp01, smooth } from "./story";
import type { SetPiece, Grade } from "./setStadium";

const X = LK[0], Z = LK[2];
const BACK = Z + 2.62, LW = X - 5.0, RW = X + 5.0, CEIL = 3.1;

function shirtTex(a: string, b: string, num: string) {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H);
  g.beginPath(); g.moveTo(80, 20); g.lineTo(176, 20); g.lineTo(250, 70); g.lineTo(220, 120); g.lineTo(190, 100); g.lineTo(190, 245); g.lineTo(66, 245); g.lineTo(66, 100); g.lineTo(36, 120); g.lineTo(6, 70); g.closePath();
  g.save(); g.clip(); g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let x = 70; x < 200; x += 36) g.fillRect(x, 0, 18, H);
  g.fillStyle = "#fff"; g.font = "900 70px Poppins, Arial"; g.textAlign = "center"; g.strokeStyle = "#141210"; g.lineWidth = 6; g.strokeText(num, 128, 150); g.fillText(num, 128, 150); g.restore();
  g.strokeStyle = "#141210"; g.lineWidth = 6; g.stroke();
  return c;
}
function clockTex() {
  const c = canvas(256, 256), g = c.getContext("2d")!;
  g.fillStyle = "#f4f2ec"; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill(); g.lineWidth = 12; g.strokeStyle = "#222"; g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = "#222"; g.fillRect(128 + Math.cos(a) * 95 - 4, 128 + Math.sin(a) * 95 - 4, 8, 8); }
  g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 30); g.moveTo(128, 128); g.lineTo(128 - 10, 128 - 85); g.stroke();
  return c;
}

export class LockerSet implements SetPiece {
  readonly root = new THREE.Group();
  readonly key = new THREE.Vector3(0.12, 0.92, -0.38).normalize();
  readonly fog = new THREE.FogExp2("#9aa8b4", 0.02);
  readonly bg = new THREE.Color("#9aa8b4");
  readonly grade: Grade = { sat: 0.9, contrast: 1.1, lift: [0.01, 0.022, 0.035], gain: [0.97, 1.02, 1.03], vig: 0.36 };
  readonly bloom = 0.3; readonly exposure = 1.0;
  private door: THREE.Group;

  constructor() {
    const R = this.root;
    const wallT = std({ map: rep(tileTex("#dfe6e8", "#cfd8dc", "#9aa4a8", 8, 401), 5, 2), roughness: 0.35 });
    const floorT = std({ map: rep(tileTex("#7f8992", "#717b84", "#4a5056", 6, 402), 8, 8), roughness: 0.5 });
    R.add(floor(10.4, 12, floorT, X, 0, Z - 3.4));
    R.add(bxx(std({ map: rep(plasterTex("#d8dcde", 403), 3, 3), roughness: 0.95 }), LW, RW, CEIL, CEIL + 0.1, Z - 9.5, BACK + 0.2, false));
    // back wall (lockers in front of it) with an opening to the showers at the screen-left end (world +x)
    const sx0 = RW - 1.5, sx1 = RW - 0.3;
    R.add(bxx(wallT, LW, sx0, 0, CEIL, BACK, BACK + 0.15), bxx(wallT, sx1, RW, 0, CEIL, BACK, BACK + 0.15), bxx(wallT, sx0, sx1, 2.2, CEIL, BACK, BACK + 0.15));
    // showers beyond: tiled stall walls, shower heads, warm light, a bit of steam
    R.add(floor(4, 3, floorT, sx0 + 0.6, 0.001, BACK + 1.6));
    R.add(bxx(wallT, sx0 - 1.5, sx1 + 1.5, 0, CEIL, BACK + 3.0, BACK + 3.15));
    for (const x of [sx0 - 0.6, sx0 + 0.6, sx1 + 0.8]) { R.add(bxx(wallT, x - 0.04, x + 0.04, 0, 2.0, BACK + 1.6, BACK + 3.0)); R.add(cyl(0.05, 0.08, 0.04, std({ color: "#c9ccd0", metalness: 0.9, roughness: 0.2 }), x + 0.3, 2.1, BACK + 2.9, 12)); }
    const showerL = new THREE.PointLight("#ffd7a0", 6, 6, 2); showerL.position.set(sx0 + 0.6, 2.6, BACK + 1.8); R.add(showerL);
    const steam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,255,255,0.25)"), depthWrite: false, transparent: true })); steam.scale.set(2.5, 2.0, 1); steam.position.set(sx0 + 0.6, 1.5, BACK + 1.9); R.add(steam);
    // side walls: right of screen (world -x) holds the door; left of screen (world +x) the tactics board
    const dz0 = LDOOR[2], dz1 = LDOOR[2] + 1.0, dh = 2.1;
    R.add(bxx(wallT, LW - 0.15, LW, 0, CEIL, Z - 9.5, dz0), bxx(wallT, LW - 0.15, LW, 0, CEIL, dz1, BACK + 0.15), bxx(wallT, LW - 0.15, LW, dh, CEIL, dz0, dz1));
    R.add(bxx(wallT, RW, RW + 0.15, 0, CEIL, Z - 9.5, BACK + 0.15));
    const frameM = std({ color: "#3a4a5a", roughness: 0.5, metalness: 0.4 });
    R.add(bxx(frameM, LW - 0.17, LW + 0.03, 0, dh + 0.08, dz0 - 0.08, dz0), bxx(frameM, LW - 0.17, LW + 0.03, 0, dh + 0.08, dz1, dz1 + 0.08), bxx(frameM, LW - 0.17, LW + 0.03, dh, dh + 0.08, dz0, dz1));
    // corridor behind the door: warm light, a poster, a fire extinguisher
    R.add(floor(3, 4, floorT, LW - 1.6, 0.001, (dz0 + dz1) / 2));
    R.add(bxx(std({ map: rep(plasterTex("#c9b08a", 404), 2, 2), roughness: 0.9 }), LW - 3.2, LW - 3.0, 0, CEIL, dz0 - 2, dz1 + 2));
    const corr = new THREE.PointLight("#ffc890", 8, 6, 2); corr.position.set(LW - 1.6, 2.6, (dz0 + dz1) / 2); R.add(corr);
    R.add(cyl(0.08, 0.08, 0.5, std({ color: "#c8202a", roughness: 0.4 }), LW - 2.85, 0.35, dz0 + 0.3, 12));
    // the door: hinge at its -z edge, swings into the room
    this.door = new THREE.Group(); this.door.position.set(LDOOR[0] + 0.1, 0, dz0);
    const leaf = box(0.06, dh - 0.02, 1.0, std({ map: rep(plankTex("#6a7a8a", "#5e6e7e", 405, 3), 1, 1), roughness: 0.5 }), 0, dh / 2, 0.5);
    const plate = box(0.07, 0.3, 0.2, std({ color: "#c9ccd0", metalness: 0.9, roughness: 0.25 }), 0.01, 1.05, 0.85);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), std({ map: tex(signTex()), roughness: 0.6 })); sign.position.set(0.035, 1.6, 0.5); sign.rotation.y = Math.PI / 2;
    this.door.add(leaf, plate, sign); R.add(this.door);

    // ----- lockers + bench + kit -----
    const lockM = std({ map: rep(lockerTex(), 2.5, 1), roughness: 0.45, metalness: 0.35 });
    R.add(bxx(lockM, LW, sx0 - 0.05, 0.15, 2.15, BACK - 0.32, BACK));
    R.add(bxx(std({ color: "#2a3f66", roughness: 0.5 }), LW, sx0 - 0.05, 0, 0.15, BACK - 0.3, BACK), bxx(std({ color: "#2a3f66", roughness: 0.5 }), LW, sx0 - 0.05, 2.15, 2.24, BACK - 0.36, BACK));
    const bench = std({ map: rep(plankTex("#a8784a", "#9a6a44", 406, 4), 2, 1), roughness: 0.6 });
    const bz = Z + 1.3;
    R.add(bxx(bench, X - 3.3, X + 3.9, SEAT_Y - 0.05, SEAT_Y, bz - 0.22, bz + 0.22));
    for (const x of [-3.1, -1, 1.1, 3.7]) R.add(bxx(std({ color: "#3a3e44", metalness: 0.6, roughness: 0.4 }), X + x - 0.03, X + x + 0.03, 0, SEAT_Y - 0.05, bz - 0.18, bz + 0.18));
    // shirts on hooks above the bench (Kaiser's 10 among them), towels, boots, bags
    const r = rng(407);
    const shirts = [["#c8352e", "#efe9df", "7"], ["#c8352e", "#efe9df", "10"], ["#c8352e", "#efe9df", "4"], ["#c8352e", "#efe9df", "9"], ["#c8352e", "#efe9df", "11"], ["#c8352e", "#efe9df", "5"], ["#c8352e", "#efe9df", "3"]];
    shirts.forEach(([a, b, n], i) => {
      const x = X - 4.2 + i * 1.25;
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), std({ map: tex(shirtTex(a, b, n)), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }));
      s.position.set(x, 1.68, BACK - 0.36); s.rotation.set(0, Math.PI, (r() - 0.5) * 0.08); s.castShadow = true; R.add(s);
      R.add(cyl(0.012, 0.012, 0.08, std({ color: "#c9ccd0", metalness: 0.9 }), x, 2.0, BACK - 0.36, 6));
    });
    const towelCols = ["#f2efe6", "#c8352e", "#e8e4da", "#3b5f8f"];
    for (let i = 0; i < 4; i++) { const t2 = box(0.45, 0.04, 0.4, std({ color: towelCols[i], roughness: 1 }), X - 2.6 + i * 1.9, SEAT_Y + 0.02, bz + (i % 2 ? 0.05 : -0.05)); t2.rotation.y = r() - 0.5; R.add(t2); }
    const bootM = std({ color: "#1b1b1f", roughness: 0.4 }), studM = std({ color: "#e8e4da" });
    for (let i = 0; i < 6; i++) { const b = box(0.11, 0.1, 0.28, bootM, X - 3.4 + i * 1.35 + (r() - 0.5) * 0.2, 0.05, bz - 0.5 + (r() - 0.5) * 0.2); b.rotation.y = r() - 0.5; R.add(b); R.add(box(0.1, 0.02, 0.24, studM, b.position.x, 0.01, b.position.z)); }
    const bagM = std({ color: "#1f2a4a", roughness: 0.8 });
    const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 6, 12), bagM); bag.rotation.z = Math.PI / 2; bag.position.set(X - 4.1, 0.22, bz - 0.2); bag.castShadow = true; R.add(bag);
    // ball net + balls, kit hamper, water bottles, cones, first-aid kit
    const ballM = std({ map: tex(ballTex()), roughness: 0.45 });
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 12), ballM); b.position.set(X + 2.6 + (i % 3) * 0.22, 0.11 + Math.floor(i / 3) * 0.18, Z + 0.4 + (i % 2) * 0.12); b.rotation.set(i, 2 * i, 0); b.castShadow = true; R.add(b); }
    R.add(bxx(std({ color: "#7a5a3a", roughness: 0.9 }), X + 4.0, X + 4.7, 0, 0.6, Z - 0.4, Z + 0.2));
    R.add(bxx(std({ color: "#c8352e", roughness: 0.9 }), X + 4.05, X + 4.65, 0.6, 0.66, Z - 0.35, Z + 0.15));
    for (let i = 0; i < 5; i++) R.add(cyl(0.035, 0.035, 0.24, std({ color: "#e8eef2", roughness: 0.25 }), X + 0.4 + i * 0.12, SEAT_Y + 0.12, bz + 0.05, 10));
    R.add(box(0.36, 0.24, 0.12, std({ color: "#f4f1ea", roughness: 0.6 }), X + 3.2, SEAT_Y + 0.12, bz));
    // tactics board on the screen-left wall, a clock above the lockers, a bin, a massage table
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), std({ map: tex(boardTex()), roughness: 0.3 })); board.position.set(RW - 0.02, 1.7, Z - 0.5); board.rotation.y = -Math.PI / 2; R.add(board);
    R.add(bxx(std({ color: "#c9ccd0", metalness: 0.7, roughness: 0.3 }), RW - 0.06, RW, 1.05, 2.35, Z - 1.45, Z + 0.45));
    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), std({ map: tex(clockTex()), roughness: 0.4 })); clock.position.set(X - 0.3, 2.65, BACK - 0.02); clock.rotation.y = Math.PI; R.add(clock);
    R.add(cyl(0.18, 0.15, 0.5, std({ color: "#4a5a6a", metalness: 0.5, roughness: 0.5 }), X - 4.5, 0.25, Z - 1.4, 16));
    R.add(bxx(std({ color: "#2a3a5a", roughness: 0.6 }), X + 2.4, X + 4.3, 0.7, 0.8, Z - 3.0, Z - 2.3), ...[-1, 1].flatMap((s) => [0, 1].map((k) => box(0.05, 0.7, 0.05, std({ color: "#c9ccd0", metalness: 0.8 }), X + 3.35 + s * 0.85, 0.35, Z - 2.95 + k * 0.6))));

    // ----- fluorescent fixtures + the light -----
    const tube = std({ color: "#f4fbff", emissive: "#e8f6ff", emissiveIntensity: 3.0, roughness: 0.2 });
    const housing = std({ color: "#d8dcde", roughness: 0.5, metalness: 0.3 });
    for (const [x, z] of [[X - 2.5, Z + 0.6], [X + 1.5, Z + 0.6], [X - 2.5, Z - 2.2], [X + 1.5, Z - 2.2]]) {
      R.add(box(1.4, 0.06, 0.3, housing, x, CEIL - 0.05, z, false));
      for (const dz of [-0.07, 0.07]) { const t2 = cyl(0.025, 0.025, 1.3, tube, x, CEIL - 0.1, z + dz, 8); t2.rotation.z = Math.PI / 2; t2.castShadow = false; R.add(t2); }
    }
    const mk = (x: number, z: number, tx: number, tz: number, i: number, shadow: boolean) => {
      const s = new THREE.SpotLight("#e4f4ee", i, 12, 1.05, 0.9, 1.4); s.position.set(x, CEIL - 0.15, z); s.target.position.set(tx, 0, tz);
      if (shadow) { s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.radius = 4; s.shadow.camera.near = 0.3; }
      R.add(s, s.target); return s;
    };
    mk(X - 0.5, Z - 0.6, X - 0.4, Z + 1.6, 36, true); // key: in front of the bench, steep
    mk(X - 3.6, Z - 1.0, X - 3.6, Z + 0.2, 22, false); // over the door side
    mk(X + 2.6, Z - 1.4, X + 2.6, Z + 0.6, 16, false);
    R.add(new THREE.HemisphereLight("#a8c0d8", "#4a525a", 0.9));
    R.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
  }

  update(id: number, t: number) {
    const open = id === 7 ? (t < T_DOOR - 0.1 ? 0 : 1.6 * smooth((t - T_DOOR + 0.1) / 0.14) - 0.14 * Math.sin(clamp01((t - T_DOOR) / 0.6) * Math.PI * 2) * (1 - clamp01((t - T_DOOR) / 0.6))) : 0;
    this.door.rotation.y = open; // +y turns the leaf (local +z) toward +x: into the room
  }
}

function signTex() {
  const c = canvas(256, 128), g = c.getContext("2d")!;
  g.fillStyle = "#1e3f7a"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#fff"; g.font = "800 40px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("HOME", 128, 50); g.font = "600 24px Arial"; g.fillText("DRESSING ROOM", 128, 92);
  return c;
}
