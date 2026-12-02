// Proof v2 of the "painted" style (9:16), an original 16 s mini-scene in a dusk market street:
//  S1 over-the-shoulder wide: the hero (back view, foreground) faces a burly man; a varied crowd watches
//  S2 the burly man unfolds his arms, points and laughs
//  S3 insert: the hero's hand settles on his sword hilt and squeezes
//  S4 the hero's close-up: a blink, the eyes lower, the frown lets go
//  S5 he walks on towards the camera, the crowd on both sides
// Painted depth layers with parallax push, per-shot depth of field, focus dissolves, serif captions with a gold key word.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, Audio, staticFile } from "remotion";
import { loadFont } from "@remotion/google-fonts/NotoSerif";
import { paintFigure, PALETTES, Palette, FigOpts, POSES, mixPose, walkPose, recolor } from "../../lib/painted/figure";
import { paintSky, paintFarWall, paintGround, paintHouse, paintTree, paintDust } from "../../lib/painted/scenery";
import { paintGripInsert, paintBanner, paintJars } from "../../lib/painted/insert";
import { paintFigureSide, sideWalk, strideLength } from "../../lib/painted/figureSide";

const { fontFamily } = loadFont("normal", { weights: ["600", "700"] });
export const PAINTED_FRAMES = 480;
const W = 1080, H = 1920, HORIZON = 1010, SUNX = 230;
const ease = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const SHOTS = [0, 135, 240, 315, 400, PAINTED_FRAMES]; // S1..S5 starts

// ---------------------------------------------------------------- cast
const HERO: FigOpts = { locks: true, sword: true, light: -1 };
const BULLY: FigOpts = { outfit: "tunic", build: "burly", jaw: 1, full: 0.5, beard: "stubble", browW: 1, hair: "topknot", stance: 1, age: 0.3, light: -1 };
const pointL: Partial<FigOpts> = { armL: [1.38, 0.1], handL: "point", armR: [0.95, -2.2], handR: "fist" };
const greyLady = { ...recolor(PALETTES.woman, "#5f8a86"), hair: "#8f8a86", hairHi: "#d8d2cc" };
const LOOKS: { pal: Palette; o: FigOpts; kid?: boolean }[] = [
  { pal: PALETTES.elder, o: { age: 1, beard: "full", hat: "straw", ...POSES.clasp } },
  { pal: PALETTES.woman, o: { fem: true, hair: "lady", jaw: 0, eye: 0.8, ...POSES.clasp } },
  { pal: PALETTES.child, o: { hair: "kid", headScale: 1.35, eye: 1, full: 0.8 }, kid: true },
  { pal: PALETTES.laborer, o: { outfit: "tunic", build: "broad", beard: "moustache", hat: "wrap", jaw: 0.6, ...POSES.crossed } },
  { pal: recolor(PALETTES.scholar, "#7d7f6a"), o: { hat: "cap", beard: "goatee", age: 0.5, jaw: 0.4, ...POSES.clasp } },
  { pal: recolor(PALETTES.laborer, "#b98a4a", { pants: "#6a5a44" }), o: { outfit: "tunic", hat: "band", hatCol: "#7a2f22", beard: "stubble", jaw: 0.7 } },
  { pal: greyLady, o: { fem: true, hair: "lady", age: 0.7, ...POSES.clasp } },
  { pal: recolor(PALETTES.child, "#c9a050"), o: { hair: "kid", headScale: 1.35, eye: 1, full: 0.6 }, kid: true },
  { pal: recolor(PALETTES.scholar, "#a85a46"), o: { beard: "moustache", jaw: 0.5, hair: "topknot", ...POSES.hipsBoth } },
  { pal: recolor(PALETTES.laborer, "#8a6a4a"), o: { outfit: "tunic", build: "broad", hat: "straw", hatCol: "#b89858", jaw: 0.8, beard: "full" } },
];
type Placed = { k: number; x: number; y: number; s: number; turn?: number };
const CROWD: Record<string, Placed[]> = {
  s1: [
    { k: 0, x: 130, y: 1285, s: 0.38, turn: 0.3 }, { k: 4, x: 300, y: 1280, s: 0.37, turn: 0.3 }, { k: 1, x: 470, y: 1290, s: 0.37, turn: 0.2 },
    { k: 6, x: 870, y: 1285, s: 0.37, turn: -0.3 }, { k: 8, x: 1010, y: 1290, s: 0.38, turn: -0.4 },
    { k: 3, x: 400, y: 1355, s: 0.46, turn: 0.3 }, { k: 2, x: 525, y: 1365, s: 0.29, turn: 0.2 }, { k: 7, x: 790, y: 1360, s: 0.29, turn: -0.2 },
    { k: 5, x: 880, y: 1360, s: 0.46, turn: -0.3 }, { k: 9, x: 1030, y: 1375, s: 0.48, turn: -0.4 },
  ],
  s2: [
    { k: 3, x: 80, y: 1560, s: 0.72, turn: 0.4 }, { k: 0, x: 250, y: 1520, s: 0.64, turn: 0.3 }, { k: 2, x: 820, y: 1575, s: 0.44, turn: -0.2 },
    { k: 5, x: 920, y: 1545, s: 0.7, turn: -0.3 }, { k: 1, x: 1060, y: 1530, s: 0.66, turn: -0.4 },
  ],
  s4: [{ k: 9, x: 90, y: 1900, s: 1.0, turn: 0.3 }, { k: 6, x: 1000, y: 1880, s: 0.95, turn: -0.3 }, { k: 8, x: 820, y: 1800, s: 0.8, turn: -0.3 }],
  s5: [ // the street side, watching him cross (heads follow him)
    { k: 0, x: 40, y: 1360, s: 0.46 }, { k: 6, x: 170, y: 1350, s: 0.45 }, { k: 2, x: 270, y: 1370, s: 0.29 }, { k: 4, x: 380, y: 1345, s: 0.45 },
    { k: 1, x: 520, y: 1350, s: 0.45 }, { k: 3, x: 650, y: 1365, s: 0.48 }, { k: 7, x: 750, y: 1375, s: 0.29 }, { k: 9, x: 1060, y: 1370, s: 0.48 },
  ],
};

// ---------------------------------------------------------------- layers
const M = 160;
const cnv = () => { const cv = document.createElement("canvas"); cv.width = W + 2 * M; cv.height = H + 2 * M; return cv; };
let LAYERS: { sky: HTMLCanvasElement; far: HTMLCanvasElement; mid: HTMLCanvasElement; ground: HTMLCanvasElement } | null = null;
const layer = (draw: (c: CanvasRenderingContext2D) => void) => { const cv = cnv(); const c = cv.getContext("2d")!; c.translate(M, M); draw(c); return cv; };
const getLayers = () => LAYERS ??= {
  // painted over the full margin on every side so the camera can pan/push without exposing an edge
  sky: layer((c) => { c.translate(-M, -M); paintSky(c, W + 2 * M, H + 2 * M, HORIZON + M, SUNX + M); }),
  far: layer((c) => { c.translate(-M, 0); paintFarWall(c, W + 2 * M, HORIZON); }),
  ground: layer((c) => { c.translate(-M, 0); paintGround(c, W + 2 * M, H + M, HORIZON); }),
  mid: layer((c) => {
    paintHouse(c, 470, 1290, 640, 300); paintTree(c, 40, 1300, 520); paintTree(c, 1180, 1290, 380);
    paintBanner(c, 170, 1000, 230, "#a8392a", 0); paintBanner(c, 1060, 980, 250, "#8a3a5a", 1);
    paintJars(c, 790, 1296, 0.8); paintJars(c, 230, 1300, 0.7);
  }),
};
type Cam = { push: number; panX: number; fx: number; fy: number };
/** draw a layer at depth z (1 = the hero's plane): parallax pan + push scale about the focus point */
const put = (c: CanvasRenderingContext2D, img: CanvasImageSource, z: number, cam: Cam, blurPx = 0) => {
  const s = 1 + (cam.push - 1) / z;
  c.save();
  c.translate(cam.fx + cam.panX / z, cam.fy); c.scale(s, s); c.translate(-cam.fx, -cam.fy);
  if (blurPx > 0.3) c.filter = `blur(${blurPx.toFixed(1)}px)`;
  c.drawImage(img, -M, -M);
  c.restore();
};
const shadowsAt = (c: CanvasRenderingContext2D, list: { x: number; y: number; s: number }[], z: number, cam: Cam, blurPx: number) => {
  c.save();
  const s0 = 1 + (cam.push - 1) / z; c.translate(cam.fx + cam.panX / z, cam.fy); c.scale(s0, s0); c.translate(-cam.fx, -cam.fy);
  c.filter = `blur(${blurPx}px)`; c.fillStyle = "rgba(70,40,60,0.34)";
  for (const p of list) { c.beginPath(); c.ellipse(p.x + 230 * p.s, p.y + 4, 330 * p.s, 26 * p.s, 0.02, 0, Math.PI * 2); c.fill(); }
  c.restore();
};

const CV: Record<string, HTMLCanvasElement> = {};
const canvasFor = (name: string) => {
  const cv = (CV[name] ??= cnv()); const c = cv.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); return c;
};
const paintCrowd = (list: Placed[], f: number, lookX?: number) => {
  const c = canvasFor("crowd"), t = f / 30;
  list.forEach((p, i) => {
    const L = LOOKS[p.k], bl = ((f + i * 37) % 117) < 4 ? 1 : 0;
    const turn = lookX === undefined ? (p.turn ?? 0) : Math.max(-0.6, Math.min(0.6, (lookX - p.x) / 500));
    c.setTransform(p.s, 0, 0, p.s, p.x + M, p.y + M);
    paintFigure(c, L.pal, { light: -1, rim: 1.6, ...L.o, breath: t * 0.25 + i * 0.3, sway: Math.sin(t * 0.8 + i) * 0.4, blink: bl, turn, look: [turn * 0.8, 0] });
  });
  return CV.crowd;
};
const paintOne = (name: string, pal: Palette, o: FigOpts, x: number, y: number, s: number) => {
  const c = canvasFor(name); c.setTransform(s, 0, 0, s, x + M, y + M); paintFigure(c, pal, o); return CV[name];
};

const finish = (c: CanvasRenderingContext2D, f: number, wrap = 0.32) => {
  const gl = c.createRadialGradient(SUNX - 120, HORIZON - 80, 50, SUNX, HORIZON, 1500);
  gl.addColorStop(0, `rgba(255,214,160,${wrap})`); gl.addColorStop(1, "rgba(255,214,160,0)");
  c.fillStyle = gl; c.fillRect(0, 0, W, H);
  const gv = c.createLinearGradient(0, H * 0.6, 0, H); gv.addColorStop(0, "rgba(40,20,40,0)"); gv.addColorStop(1, "rgba(40,20,40,0.35)");
  c.fillStyle = gv; c.fillRect(0, H * 0.6, W, H * 0.4);
  paintDust(c, W, H, f);
};
const background = (c: CanvasRenderingContext2D, cam: Cam, dof: number) => {
  const L = getLayers();
  put(c, L.sky, 9, cam);
  put(c, L.far, 7, cam, 1.5 + dof * 8);
  put(c, L.ground, 1.4, cam, dof * 6);
  put(c, L.mid, 2.2, cam, 2 + dof * 10);
};

// ---------------------------------------------------------------- shots
const drawFrame = (c: CanvasRenderingContext2D, f: number) => {
  const t = f / 30;
  c.setTransform(1, 0, 0, 1, 0, 0); c.filter = "none"; c.clearRect(0, 0, W, H);
  const shot = SHOTS.findIndex((s, i) => f >= s && f < SHOTS[i + 1]), u = (f - SHOTS[shot]) / (SHOTS[shot + 1] - SHOTS[shot]);

  if (shot === 0) { // S1: over-the-shoulder wide
    const cam = { push: 1 + 0.08 * ease(u), panX: -30 * u, fx: 620, fy: 1050 };
    background(c, cam, 0);
    shadowsAt(c, [...CROWD.s1, { x: 640, y: 1400, s: 0.56 }], 1.6, cam, 6);
    put(c, paintCrowd(CROWD.s1, f), 1.6, cam, 1.6);
    const bully = paintOne("bully", PALETTES.butcher, { ...BULLY, ...POSES.crossed, rim: 1.6, breath: t * 0.2, sway: Math.sin(t) * 0.3, smile: 0.4, turn: -0.25, look: [-0.3, 0], blink: f > 70 && f < 75 ? 1 : 0 }, 640, 1405, 0.56);
    put(c, bully, 1.5, cam);
    const hero = paintOne("hero", PALETTES.scholar, { ...HERO, view: "back", rim: 2, breath: t * 0.22, sway: Math.sin(t * 0.7) * 0.5, tilt: 0.03 }, 235, 2460, 1.72);
    put(c, hero, 1, cam, 2.5);
    finish(c, f);
  } else if (shot === 1) { // S2: the burly man unfolds his arms, points, laughs
    const cam = { push: 1 + 0.05 * ease(u), panX: -18 * u, fx: 560, fy: 900 };
    background(c, cam, 0.8);
    put(c, paintCrowd(CROWD.s2, f), 1.6, cam, 7);
    const pt = ease((f - 158) / 10), laugh = ease((f - 170) / 6) * (1 - ease((f - 228) / 8));
    const pose = mixPose(POSES.crossed, pointL, pt);
    const o: FigOpts = { ...BULLY, ...pose, rim: 1.8, breath: t * 0.2, sway: Math.sin(t) * 0.3, turn: -0.3 + pt * 0.05, look: [-0.5, 0],
      smile: 0.4 + laugh * 0.5, mouth: laugh * (0.6 + 0.25 * Math.abs(Math.sin(t * 17))), brow: laugh * 0.4, bob: -laugh * Math.abs(Math.sin(t * 9)) * 7, tilt: -laugh * 0.06, blink: f > 145 && f < 150 ? 1 : 0 };
    shadowsAt(c, [{ x: 560, y: 2050, s: 1.5 }], 1, cam, 12);
    put(c, paintOne("bully", PALETTES.butcher, o, 560, 2050, 1.5), 1, cam);
    finish(c, f, 0.26);
  } else if (shot === 2) { // S3: insert, the hand on the hilt
    const k = 1 + 0.04 * ease(u), lf = f - SHOTS[2];
    c.save(); c.translate(W / 2, H / 2); c.scale(k, k); c.translate(-W / 2, -H / 2);
    paintGripInsert(c, PALETTES.scholar, { approach: (lf - 4) / 16, wrap: (lf - 16) / 14, squeeze: (lf - 40) / 12, t });
    c.restore();
    paintDust(c, W, H, f);
  } else if (shot === 3) { // S4: the hero's close-up
    const cam = { push: 1 + 0.04 * ease(u), panX: -14 * u, fx: 560, fy: 700 };
    background(c, cam, 1);
    put(c, paintCrowd(CROWD.s4, f), 1.6, cam, 12);
    const lf = f - SHOTS[3];
    const blink = lf >= 16 && lf < 22 ? [0.5, 1, 1, 1, 0.6, 0.2][lf - 16] : lf >= 62 && lf < 67 ? [0.6, 1, 1, 0.6, 0.2][lf - 62] : 0;
    const down = ease((lf - 26) / 10) * (1 - ease((lf - 66) / 10)), relax = ease((lf - 36) / 22);
    const o: FigOpts = { ...HERO, rim: 1.8, breath: t * 0.22, sway: Math.sin(t * 0.7) * 0.5, turn: 0.18, look: [0.35, 0.6 * down], brow: -0.45 * (1 - relax), blink, tilt: 0.02 * down };
    put(c, paintOne("hero", PALETTES.scholar, o, 560, 680 + 928 * 3.1, 3.1), 1, cam);
    finish(c, f, 0.22);
  } else { // S5: he walks on, sideways across the street; the camera tracks him part of the way, heads follow him
    const lt = (f - SHOTS[4]) / 30, HS = 0.92, STRIDE = 0.7, HZ = 0.75;
    const travel = strideLength(STRIDE) * HZ * HS * lt; // screen px walked (feet planted: no sliding)
    const panX = 150 * ease(u * 1.1);
    const cam = { push: 1.02, panX, fx: 540, fy: 1200 };
    background(c, cam, 0.25);
    const hx = 930 - travel, hy = 1730, heroScreenX = hx + panX;
    const crowdLook = heroScreenX - panX / 1.6; // in the crowd layer's own coordinates
    shadowsAt(c, [...CROWD.s5, { x: 880, y: 1380, s: 0.52 }], 1.6, cam, 6);
    put(c, paintCrowd(CROWD.s5, f, crowdLook), 1.6, cam, 2.5);
    const bt = Math.max(-0.6, Math.min(0.6, (crowdLook - 880) / 500));
    put(c, paintOne("bully", PALETTES.butcher, { ...BULLY, ...POSES.crossed, rim: 1.6, breath: t * 0.2, turn: bt, look: [bt * 0.8, 0.1], brow: -0.4 }, 880, 1380, 0.52), 1.6, cam, 2.5);
    shadowsAt(c, [{ x: hx, y: hy, s: HS }], 1, cam, 10);
    const hc = canvasFor("hero"); hc.setTransform(HS, 0, 0, HS, hx + M, hy + M);
    paintFigureSide(hc, PALETTES.scholar, { ...HERO, ...sideWalk(lt * HZ, STRIDE), facing: -1, rim: 1.8, breath: t * 0.22, look: [0, 0.1] });
    put(c, CV.hero, 1, cam);
    finish(c, f);
  }
};

const Canvas: React.FC = () => {
  const f = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const c = ref.current!.getContext("2d")!; drawFrame(c, f); }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ width: "100%", height: "100%" }} />;
};

const Line: React.FC<{ words: [string, boolean][]; from: number; to: number }> = ({ words, from, to }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [from, from + 6, to - 6, to], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 80, right: 80, top: H * 0.7, textAlign: "center", opacity: a, fontFamily, fontWeight: 700, fontSize: 66, lineHeight: 1.25,
      color: "#fbf4e6", textShadow: "0 3px 10px rgba(30,15,20,0.75), 0 0 2px rgba(30,15,20,0.9)" }}>
      {"“"}{words.map(([w, gold], i) => <span key={i} style={gold ? { color: "#f2c35c" } : undefined}>{w}{i < words.length - 1 ? " " : ""}</span>)}{"”"}
    </div>
  );
};
const gold = (s: string, k: number): [string, boolean][] => s.split(" ").map((w, i, a) => [w, i >= a.length - k]);

export const PaintedTest: React.FC = () => {
  const f = useCurrentFrame();
  // focus dissolves: blur up, swap shots at the peak, blur down
  const dz = (a: number) => (f >= a - 10 && f < a + 10 ? 18 * Math.sin(((f - a + 10) / 20) * Math.PI) : 0);
  const b = dz(SHOTS[1]) + dz(SHOTS[4]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile("painted/mix.wav")} />
      <AbsoluteFill style={{ filter: b > 0.3 ? `blur(${b.toFixed(1)}px)` : undefined }}><Canvas /></AbsoluteFill>
      <div style={{ position: "absolute", left: 60, top: 70, fontFamily, fontWeight: 600, fontSize: 30, color: "rgba(255,248,236,0.92)", letterSpacing: 3, textShadow: "0 2px 6px rgba(0,0,0,0.45)",
        opacity: interpolate(f, [0, 8, 120, 134], [0, 1, 1, 0], { extrapolateRight: "clamp" }) }}>
        THE MARKET {"·"} DUSK
      </div>
      <Line words={gold("The whole street stopped.", 1)} from={10} to={130} />
      <Line words={gold("The big man laughed.", 1)} from={150} to={238} />
      <Line words={gold("His hand found the sword.", 1)} from={248} to={313} />
      <Line words={gold("Then he let it go.", 3)} from={325} to={397} />
      <Line words={gold("And walked on.", 2)} from={410} to={476} />
    </AbsoluteFill>
  );
};
