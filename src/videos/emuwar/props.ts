// 3D props and painted surfaces for the Emu War: Lewis gun, 1930s army truck, ammunition crates, camp tents, fences,
// the tally board, the telegram and letters (Canvas2D text, so every word is spelled right), wheat clumps and ground.
import * as THREE from "three";
import { ctex, rng } from "./paint";
import { lam, boxGeo, V } from "./build";
import { twoTone } from "./shade";
import { NOINK } from "./ink";

const TAU = Math.PI * 2;
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const cyl = (r0: number, r1: number, h: number, seg = 14) => new THREE.CylinderGeometry(r0, r1, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

export const M = {
  gunmetal: () => twoTone(new THREE.MeshPhongMaterial({ color: "#41454f", specular: "#7d828c", shininess: 40 }), 0.15),
  wood: () => lam("emuWood", () => ({ map: woodTex() })),
  olive: () => lam("truckOlive", () => ({ color: "#56653f" })),
  oliveD: () => lam("truckOliveD", () => ({ color: "#3f4a30" })),
  tyre: () => lam("tyre", () => ({ color: "#2b2a2e" })),
  canvas: () => lam("tentCanvas", () => ({ color: "#cdb98c", side: THREE.DoubleSide })),
  post: () => lam("fencePost", () => ({ color: "#8a6a4a" })),
  wire: () => lam("fenceWire", () => ({ color: "#6c6a66" })),
};

// ---------------- painted textures ----------------
export const woodTex = () => ctex("emuWoodTex", 512, 512, (g, r) => {
  g.fillStyle = "#b98a57"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) {
    const y = i * 64;
    g.fillStyle = ["#b98a57", "#c4955f", "#ad7f4f", "#bf8f5a"][i % 4]; g.fillRect(0, y, 512, 64);
    g.strokeStyle = "rgba(90,55,30,0.35)"; g.lineWidth = 2;
    for (let k = 0; k < 6; k++) { const yy = y + 8 + r() * 48; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(170, yy + r() * 8 - 4, 340, yy + r() * 8 - 4, 512, yy); g.stroke(); }
    g.fillStyle = "#3a2a20"; g.fillRect(0, y, 512, 3);
  }
});
/** sunburnt red-brown outback dirt with dry grass flecks */
export const dirtTex = () => ctex("outbackDirt", 1024, 1024, (g, r) => {
  g.fillStyle = "#c98f5a"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 40; i++) {
    const x = r() * 1024, y = r() * 1024, rad = 60 + r() * 200;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const c = r() > 0.5 ? "214,160,104" : "176,118,74";
    gr.addColorStop(0, `rgba(${c},0.45)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
  }
  g.lineCap = "round";
  for (let i = 0; i < 900; i++) {
    const x = r() * 1024, y = r() * 1024, h = 5 + r() * 10;
    g.strokeStyle = r() < 0.5 ? "rgba(222,196,120,0.55)" : "rgba(150,120,70,0.45)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 2, y - h); g.lineTo(x, y); g.lineTo(x + 3, y - h * 0.8); g.stroke();
  }
  for (let i = 0; i < 70; i++) { g.fillStyle = "rgba(120,80,50,0.5)"; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 3 + r() * 5, 2 + r() * 3, 0, 0, TAU); g.fill(); }
});
/** golden wheat seen from above: drill rows, stalk strokes, a few darker patches where the emus have been */
export const wheatTex = () => ctex("wheatField", 1024, 1024, (g, r) => {
  g.fillStyle = "#e0b552"; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 32) { g.fillStyle = "rgba(170,120,40,0.28)"; g.fillRect(0, y + 22, 1024, 6); }
  for (let i = 0; i < 26; i++) {
    const x = r() * 1024, y = r() * 1024, rad = 80 + r() * 220;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad), c = r() > 0.5 ? "244,206,110" : "196,140,62";
    gr.addColorStop(0, `rgba(${c},0.5)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
  }
  g.lineCap = "round"; g.lineWidth = 2.5;
  for (let i = 0; i < 2600; i++) {
    const x = r() * 1024, y = r() * 1024, h = 8 + r() * 12, l = r() < 0.5;
    g.strokeStyle = l ? "rgba(250,222,140,0.7)" : "rgba(168,116,44,0.55)";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y - h); g.stroke();
  }
});
/** one wheat clump for the crossed-quad instances: stalks with plump ears, transparent background */
export const wheatClump = () => {
  const t = ctex("wheatClump", 256, 256, (g, r) => {
    g.clearRect(0, 0, 256, 256);
    // slender stalks, each with a narrow ear made of little grains and a few whiskers (awns)
    for (let i = 0; i < 24; i++) {
      const x0 = 40 + r() * 176, lean = (r() - 0.5) * 50, top = 46 + r() * 60, x1 = x0 + lean, ang = Math.atan2(lean, 256 - top) * 0.9;
      g.strokeStyle = r() < 0.5 ? "#c99a3e" : "#b2842f"; g.lineWidth = 2.6; g.lineCap = "round";
      g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0 + lean * 0.3, 150, x1, top); g.stroke();
      g.save(); g.translate(x1, top); g.rotate(ang);
      g.strokeStyle = "rgba(214,170,80,0.85)"; g.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) { const yy = -6 - k * 6; g.beginPath(); g.moveTo(0, yy); g.lineTo((k % 2 ? 1 : -1) * 7, yy - 16); g.stroke(); }
      const c = r() < 0.5 ? "#f0c868" : "#e3b453";
      for (let k = 0; k < 6; k++) {
        const yy = -4 - k * 5.5, sx = (k % 2 ? 1 : -1) * 2.4;
        g.fillStyle = c; g.strokeStyle = "#8a6224"; g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(sx, yy, 3.6, 5.2, sx * 0.12, 0, TAU); g.fill(); g.stroke();
      }
      g.restore();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
};

/** stencilled crate label */
const crateLabel = (text: string, sub: string) => ctex(`crate_${text}_${sub}`, 512, 256, (g) => {
  g.fillStyle = "#c79a64"; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = "#2c2118"; g.lineWidth = 10; g.strokeRect(14, 14, 484, 228);
  g.fillStyle = "#2c2118"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 92px 'Arial Black', Impact, sans-serif"; g.fillText(text, 256, 108);
  g.font = "bold 46px 'Courier New', monospace"; g.fillText(sub, 256, 192);
});

/** chalk tally board: two states (before / after the sum) */
export const boardTex = (sum: boolean) => ctex(`board_${sum}`, 1024, 768, (g, r) => {
  g.fillStyle = "#2f4a3c"; g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`; g.fillRect(r() * 1024, r() * 768, 120 + r() * 300, 30 + r() * 80); }
  g.strokeStyle = "#7a5530"; g.lineWidth = 36; g.strokeRect(0, 0, 1024, 768);
  g.fillStyle = "#f2f0e6"; g.textAlign = "left"; g.textBaseline = "alphabetic";
  const hand = "'Segoe Print', 'Comic Sans MS', cursive";
  g.font = `bold 70px ${hand}`; g.fillText("EMU WAR - WEEK 5", 70, 130);
  g.font = `60px ${hand}`;
  g.fillText("Rounds fired: 9,860", 70, 270);
  g.fillText("Emus: 986", 70, 380);
  // tally marks
  g.strokeStyle = "#f2f0e6"; g.lineWidth = 7; g.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    const x0 = 560 + k * 100;
    for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x0 + j * 16, 330); g.lineTo(x0 + j * 16 + 3, 395); g.stroke(); }
    g.beginPath(); g.moveTo(x0 - 10, 385); g.lineTo(x0 + 66, 338); g.stroke();
  }
  if (sum) {
    g.fillStyle = "#ffe36e"; g.font = `bold 92px ${hand}`; g.fillText("= 10 bullets", 150, 545);
    g.fillText("per emu!", 300, 665);
    g.strokeStyle = "#ffe36e"; g.lineWidth = 8;
    g.beginPath(); g.ellipse(450, 590, 380, 140, -0.03, 0, TAU); g.stroke();
  }
});

/** 1932 telegram */
export const telegramTex = () => ctex("telegram", 1024, 720, (g, r) => {
  g.fillStyle = "#efe3c2"; g.fillRect(0, 0, 1024, 720);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(150,120,60,${0.03 + r() * 0.04})`; g.beginPath(); g.ellipse(r() * 1024, r() * 720, 40 + r() * 120, 20 + r() * 60, 0, 0, TAU); g.fill(); }
  g.fillStyle = "#7a2a24"; g.textAlign = "center";
  g.font = "bold 44px Georgia, serif"; g.fillText("COMMONWEALTH OF AUSTRALIA", 512, 70);
  g.font = "bold 70px Georgia, serif"; g.fillText("TELEGRAM", 512, 150);
  g.fillRect(60, 176, 904, 5);
  g.fillStyle = "#24201c"; g.textAlign = "left"; g.font = "bold 46px 'Courier New', monospace";
  const lines = ["TO: MINISTER OF DEFENCE", "EMUS EATING ALL WHEAT STOP", "20,000 OF THEM STOP", "SEND MACHINE GUNS STOP", "- FARMERS, CAMPION W.A."];
  lines.forEach((l, i) => g.fillText(l, 80, 270 + i * 88));
});

/** the farmers' later requests: one letter per year */
export const letterTex = (year: number) => ctex(`letter_${year}`, 720, 960, (g, r) => {
  g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, 720, 960);
  for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(150,130,90,${0.03 + r() * 0.03})`; g.beginPath(); g.ellipse(r() * 720, r() * 960, 30 + r() * 90, 20 + r() * 50, 0, 0, TAU); g.fill(); }
  g.fillStyle = "#1f2a44"; g.textAlign = "left";
  g.font = "bold 92px Georgia, serif"; g.fillText(String(year), 60, 140);
  g.font = "italic 44px Georgia, serif";
  ["Dear Minister,", "", "The emus are", "back. Please send", "the army again.", "", "- The Farmers"].forEach((l, i) => g.fillText(l, 60, 250 + i * 70));
});
export const stampTex = () => ctex("stampDenied", 640, 240, (g) => {
  g.clearRect(0, 0, 640, 240);
  g.strokeStyle = "#c4262e"; g.lineWidth = 18; g.strokeRect(20, 20, 600, 200);
  g.fillStyle = "#c4262e"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 150px 'Arial Black', Impact, sans-serif"; g.fillText("DENIED", 320, 128);
});

// ---------------- models ----------------
/** Lewis gun, barrel along local +z, bipod under the front; origin at the receiver's underside */
export const lewisGun = () => {
  const g = new THREE.Group(), gm = M.gunmetal(), wd = M.wood();
  g.add(at(mesh(cyl(0.062, 0.062, 0.78), gm), 0, 0.1, 0.32, Math.PI / 2)); // cooling shroud
  for (let k = 0; k < 6; k++) g.add(at(mesh(cyl(0.068, 0.068, 0.02), gm), 0, 0.1, 0.05 + k * 0.1, Math.PI / 2)); // fins hint
  g.add(at(mesh(cyl(0.022, 0.022, 0.16), gm), 0, 0.1, 0.78, Math.PI / 2)); // muzzle
  g.add(at(mesh(box(0.1, 0.14, 0.4), gm), 0, 0.08, -0.22)); // receiver
  g.add(at(mesh(cyl(0.17, 0.17, 0.05, 20), gm), 0, 0.2, -0.16)); // pan magazine
  g.add(at(mesh(cyl(0.04, 0.04, 0.06, 10), gm), 0, 0.24, -0.16));
  g.add(at(mesh(box(0.06, 0.13, 0.38), wd), 0, 0.03, -0.6, 0.12)); // stock
  g.add(at(mesh(box(0.04, 0.12, 0.04), wd), 0, -0.04, -0.3, 0.3)); // grip
  for (const s of [-1, 1]) g.add(at(mesh(cyl(0.014, 0.014, 0.55, 6), gm), s * 0.12, -0.18, 0.5, 0.25, 0, s * 0.35)); // bipod
  return g;
};

export const crate = (label = "1,000 RDS", sub = ".303 BALL") => {
  const g = new THREE.Group();
  g.add(at(mesh(box(0.72, 0.42, 0.46), M.wood()), 0, 0.21, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: crateLabel(label, sub), color: 0xdedede }));
  face.position.set(0, 0.21, 0.232); face.layers.set(NOINK); g.add(face);
  const back = face.clone(); back.position.z = -0.232; back.rotation.y = Math.PI; g.add(back); // readable from either side
  return g;
};

/** 1930s army truck, nose along local +x; bed from x -2.3 to 0.2 at y 0.75; returns the group and the gun mount */
export const truck = () => {
  const g = new THREE.Group(), body = new THREE.Group(), ol = M.olive(), od = M.oliveD(), ty = M.tyre(), wd = M.wood();
  g.add(body);
  body.add(at(mesh(box(4.7, 0.2, 1.4), od), 0, 0.55, 0)); // chassis
  body.add(at(mesh(box(1.15, 1.25, 1.7), ol), 0.8, 1.27, 0)); // cab
  body.add(at(mesh(box(1.25, 0.08, 1.8), od), 0.8, 1.93, 0)); // roof
  const win = new THREE.MeshBasicMaterial({ color: "#2f3a4a" });
  for (const s of [-1, 1]) body.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), win), 0.88, 1.52, s * 0.853, 0, s < 0 ? Math.PI : 0));
  body.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.42), win), 1.38, 1.52, 0, 0, Math.PI / 2));
  body.add(at(mesh(box(1.05, 0.62, 1.1), ol), 1.9, 0.96, 0)); // bonnet
  body.add(at(mesh(box(0.08, 0.66, 1.0), od), 2.44, 0.96, 0)); // grille
  for (const s of [-1, 1]) body.add(at(mesh(cyl(0.1, 0.1, 0.06, 12), M.gunmetal()), 2.5, 1.1, s * 0.38, 0, 0, Math.PI / 2)); // lamps
  for (const s of [-1, 1]) for (const x of [1.75, -1.55]) body.add(at(mesh(box(0.95, 0.06, 0.34), od), x, 0.92, s * 0.88)); // mudguards
  body.add(at(mesh(box(2.55, 0.12, 1.75), wd), -1.05, 0.71, 0)); // bed floor
  for (const s of [-1, 1]) body.add(at(mesh(box(2.55, 0.34, 0.06), wd), -1.05, 0.94, s * 0.85)); // bed sides
  body.add(at(mesh(box(0.06, 0.34, 1.75), wd), -2.3, 0.94, 0));
  for (const s of [-1, 1]) for (const x of [1.75, -1.55]) g.add(at(mesh(cyl(0.42, 0.42, 0.26, 18), ty), x, 0.42, s * 0.86, Math.PI / 2));
  // gun pedestal on the bed, gun aimed forward over the cab
  body.add(at(mesh(cyl(0.05, 0.07, 0.95, 10), M.gunmetal()), -0.75, 1.25, 0));
  const gun = lewisGun(); gun.rotation.y = Math.PI / 2; gun.position.set(-0.75, 1.72, 0); body.add(gun);
  return { g, body };
};

export const tent = () => {
  const g = new THREE.Group(), c = M.canvas();
  const sh = new THREE.Shape(); sh.moveTo(-1.4, 0); sh.lineTo(0, 1.7); sh.lineTo(1.4, 0); sh.lineTo(-1.4, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false }); geo.translate(0, 0, -1.5);
  g.add(mesh(geo, c));
  g.add(at(mesh(box(0.05, 1.9, 0.05), M.post()), 0, 0.95, 1.55));
  return g;
};

/** wire fence: posts every 3 m from x0 to x1 at z, two wires */
export const fence = (x0: number, x1: number, z: number) => {
  const g = new THREE.Group(), pm = M.post(), wm = M.wire();
  for (let x = x0; x <= x1; x += 3) g.add(at(mesh(box(0.1, 1.15, 0.1), pm), x, 0.57, z, 0, 0, (Math.sin(x) * 0.04)));
  for (const y of [0.55, 0.95]) g.add(at(mesh(box(x1 - x0, 0.018, 0.018), wm, false), (x0 + x1) / 2, y, z));
  return g;
};

/** table with a painted-plank top at TABLE_Y */
export const table = (y: number) => {
  const g = new THREE.Group(), wd = M.wood();
  g.add(at(mesh(box(1.7, 0.06, 1.8), wd), 0, y - 0.03, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(mesh(box(0.07, y - 0.06, 0.07), wd), sx * 0.75, (y - 0.06) / 2, sz * 0.8));
  return g;
};
export const paper = (tex: THREE.Texture, w: number, h: number) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: 0xe8e8e8, transparent: true, alphaTest: 0.05 }));
  m.rotation.x = -Math.PI / 2; m.layers.set(NOINK);
  return m;
};
export const easelBoard = (texA: THREE.Texture) => {
  const g = new THREE.Group(), wd = M.wood();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: texA, color: 0xd8d8d8 }));
  face.position.set(0, 1.45, 0.04); face.rotation.x = -0.12; face.layers.set(NOINK); g.add(face);
  g.add(at(mesh(box(1.7, 1.3, 0.05), wd), 0, 1.45, 0, -0.12));
  for (const s of [-1, 1]) g.add(at(mesh(box(0.07, 2.2, 0.07), wd), s * 0.86, 1.05, 0.12, -0.12)); // outside the face: inside it they hid the text
  g.add(at(mesh(box(0.07, 2.1, 0.07), wd), 0, 1.0, -0.5, 0.35));
  return { g, face };
};

/** instanced crossed-quad wheat clumps over a rectangle, skipping `holes` (x, z, r) */
export const wheatField = (x0: number, x1: number, z0: number, z1: number, n: number, holes: [number, number, number][], seed = 7) => {
  const r = rng(seed), tex = wheatClump();
  // flat painted (unlit): lit crossed quads went grey-lavender on their shade side
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xf2e6c8 });
  const a = new THREE.PlaneGeometry(0.9, 0.9), b = a.clone();
  a.translate(0, 0.45, 0); b.rotateY(Math.PI / 2); b.translate(0, 0.45, 0);
  const geo = new THREE.BufferGeometry();
  const pa = a.attributes.position.array as Float32Array, pb = b.attributes.position.array as Float32Array;
  geo.setAttribute("position", new THREE.Float32BufferAttribute([...pa, ...pb], 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([...(a.attributes.uv.array as Float32Array), ...(b.attributes.uv.array as Float32Array)], 2));
  // normals point up so the clumps light like the field under them
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pa.length + pb.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const ia = a.index!.array as ArrayLike<number>, n0 = pa.length / 3;
  geo.setIndex([...Array.from(ia), ...Array.from(ia).map((v) => v + n0)]);
  const im = new THREE.InstancedMesh(geo, mat, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1);
  let k = 0;
  for (let tries = 0; k < n && tries < n * 4; tries++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
    if (holes.some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr)) continue;
    q.setFromAxisAngle(V(0, 1, 0), r() * TAU); const sc = 0.75 + r() * 0.5; s.set(sc, sc * (0.85 + r() * 0.3), sc);
    im.setMatrixAt(k++, m4.compose(V(x, 0, z), q, s));
  }
  im.count = k; im.castShadow = false; im.receiveShadow = false; im.layers.set(NOINK);
  return im;
};

export { boxGeo };
