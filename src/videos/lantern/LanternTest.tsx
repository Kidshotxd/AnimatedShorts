// Look test for the "lantern" style: Kaiser on the bench, a ball whizzes past his head, the lens pulls back to
// reveal the stadium. Realistic lit world (textures, sun + sky light, real shadows, haze, ACES, film grade),
// flat 2D cast on cards.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "../scammedsoccer/lensblur";
import { LanternGrade } from "./grade";
import { Stadium, KAISER } from "./stadium";
import type { Expr } from "./figure";

export const LANTERN_FRAMES = 180;
const FPS = 30;
type V3 = [number, number, number];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const HEAD: V3 = [KAISER[0], 1.25, KAISER[1]];

/** camera: close wide-angle on Kaiser's face, flinch shake as the ball passes, then a long pull back + rise */
function camAt(f: number) {
  const A = { p: [-0.42, 0.98, -1.28] as V3, l: [0.02, 1.4, 0.05] as V3, fov: 56 };
  const B = { p: [-0.3, 0.95, -1.16] as V3, l: [0.0, 1.42, 0.05] as V3, fov: 55 };
  const C = { p: [2.4, 1.45, -6.6] as V3, l: [-0.4, 3.1, 4.0] as V3, fov: 48 };
  const t1 = ss(0, 50, f), t2 = ss(62, 175, f);
  let p = lerp3(lerp3(A.p, B.p, t1), C.p, t2), l = lerp3(lerp3(A.l, B.l, t1), C.l, t2);
  const fov = (A.fov + (B.fov - A.fov) * t1) * (1 - t2) + C.fov * t2;
  const k = f >= 46 && f < 60 ? Math.exp(-(f - 46) / 4) * 0.035 : 0; // impact shake
  p = [p[0] + Math.sin(f * 2.7) * k, p[1] + Math.cos(f * 3.3) * k, p[2]];
  return { p, l, fov, roll: (f >= 46 && f < 60 ? Math.sin(f * 1.9) * k * 0.8 : 0) + 0.02 * (1 - t2) };
}
/** ball: in from the pitch past his ear, off the perspex, drops and rolls */
function ballAt(f: number): V3 {
  const K: [number, V3][] = [[0, [7, 2.2, -14]], [46, [0.4, 1.38, -0.08]], [50, [-0.35, 1.5, 0.55]], [60, [-0.6, 0.11, -0.2]], [66, [-0.7, 0.35, -0.4]], [72, [-0.8, 0.11, -0.55]], [110, [-1.2, 0.11, -0.9]]];
  for (let i = 0; i < K.length - 1; i++) {
    const [f0, a] = K[i], [f1, b] = K[i + 1];
    if (f <= f1) { const t = Math.max(0, (f - f0) / (f1 - f0)); return i === 0 ? lerp3(a, b, t * t * 0.3 + t * 0.7) : lerp3(a, b, i === 5 ? 1 - (1 - t) * (1 - t) : t); }
  }
  return K[K.length - 1][1];
}

const Inner: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene } = useThree();
  const world = useMemo(() => new Stadium(), []);
  const fx = useMemo(() => ({
    lens: new LensBlur({ maxCoC: 22, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.22, luminanceThreshold: 0.95, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    grade: new LanternGrade(),
  }), []);
  useEffect(() => { scene.fog = new THREE.FogExp2("#c9c6c0", 0.008); scene.background = new THREE.Color("#c9c6c0"); }, [scene]);
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const h = delayRender("post render");
    const r = requestAnimationFrame(() => { advance(performance.now()); requestAnimationFrame(() => continueRender(h)); });
    return () => { cancelAnimationFrame(r); continueRender(h); };
  }, [f, advance]);

  // camera
  const cam = camera as THREE.PerspectiveCamera, c = camAt(f);
  cam.position.set(...c.p); cam.up.set(Math.sin(c.roll), Math.cos(c.roll), 0); cam.lookAt(...c.l);
  cam.fov = c.fov; cam.near = 0.05; cam.far = 900; cam.updateProjectionMatrix();

  // actors
  const shock = f >= 44 && f < 64, after = f >= 64;
  const kEx: Expr = shock ? "shock" : after ? "grin" : "bored";
  const blink = (f % 83 > 79 && !shock) ? 1 : 0;
  const flinch = ss(42, 47, f) * (1 - ss(56, 72, f));
  world.kaiser.draw({
    seated: true, expr: kEx, blink, mouth: shock ? 1 : 0,
    look: f < 36 ? [0.6, 0.1] : f < 64 ? [-1, -0.2] : f < 100 ? [0.8, 0.6] : [0, 0],
    lean: 12 * flinch, headTilt: 10 * flinch + (after ? -4 : 0), turn: f < 36 ? 0.25 : f < 64 ? -0.3 : f < 100 ? 0.4 : 0,
    armL: shock ? { a: 60, e: 80 } : { a: 24, e: -30 }, armR: shock ? { a: 75, e: 90 } : { a: 24, e: -30 },
    bob: Math.sin(t * 2.2) * 3,
  });
  const mateEx: Expr = f < 46 ? "smug" : f < 66 ? "shock" : "cheer";
  world.mates[0].draw({ seated: true, expr: mateEx, blink: f % 97 > 93 ? 1 : 0, look: f < 46 ? [-0.5, 0] : [0.6, 0.4], armL: f >= 66 ? { a: 165, e: 10 } : { a: 24, e: -30 }, armR: { a: 24, e: -30 }, headTilt: f >= 66 ? -6 : 0 });
  world.mates[1].draw({ seated: true, expr: f < 50 ? "bored" : "shock", blink: f % 71 > 67 ? 1 : 0, look: f < 50 ? [0.2, 0] : [-0.8, 0.3], armL: { a: 24, e: -30 }, armR: f >= 50 ? { a: 110, e: 70 } : { a: 24, e: -30 } });
  world.ball.position.set(...ballAt(f));
  world.ball.rotation.set(f * 0.35, f * 0.21, 0);
  world.update(t, cam, f < 50 ? 0.15 : 0.15 + 0.6 * ss(50, 80, f));

  // depth of field: focus on Kaiser's head
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, new THREE.Vector3(...HEAD).sub(cam.position).dot(fwd));
  fx.lens.cInf = 11 - 4 * ss(62, 175, f);

  return (
    <>
      <primitive object={world.root} dispose={null} />
      <EffectComposer multisampling={4}>
        <primitive object={fx.lens.pre} dispose={null} />
        <primitive object={fx.lens.main} dispose={null} />
        <primitive object={fx.bloom} dispose={null} />
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.grade} dispose={null} />
      </EffectComposer>
    </>
  );
};

export const LanternTest: React.FC = () => (
  <AbsoluteFill style={{ background: "#c3cfd9" }}>
    <ThreeCanvas width={1080} height={1920} shadows={{ type: THREE.PCFSoftShadowMap }}
      gl={{ antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }}
      camera={{ fov: 50, near: 0.05, far: 900 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
