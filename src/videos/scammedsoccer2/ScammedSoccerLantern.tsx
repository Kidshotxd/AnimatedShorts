// "Scammed Soccer Team" rebuilt in the lantern look (2.5D: flat 2D cast in a realistic lit 3D world). Same story,
// timings, camera keys and audio as ScammedSoccerTeamShort; new sets (setStadium/Club/Office/Locker), cast on lit
// cards (cast.ts, actor.ts), wide lens + strong lens blur, bloom, ACES and the film grade per set. No captions.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { LensBlur } from "../scammedsoccer/lensblur";
import { LanternGrade } from "../lantern/grade";
import { World } from "./world";
import { TOTAL, FLASH_AT, dofAt, whipAt, shotAt } from "./story";

export type ShortProps = { style?: string; words?: string; voice?: string; music?: string };
export const SCAMMED_LANTERN_FRAMES = TOTAL;
const SET_OF: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 0, 5: 3, 6: 0, 7: 3 };

/** debug switches for test stills only: inputProps { post: { lens: false, bloom: false } } */
const on = { lens: true, bloom: true, ...((getInputProps() as { post?: { lens?: boolean; bloom?: boolean } }).post ?? {}) };
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => {
    const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.25, luminanceThreshold: 0.95, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
    // keep the glow the same size relative to the frame at every output size
    const mip = bloom.mipmapBlurPass, setSize = mip.setSize.bind(mip);
    mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
    return { lens: new LensBlur({ maxCoC: 26, nearScale: 1.2 }), bloom, tone: new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), grade: new LanternGrade() };
  }, []);
  // headless fix (as in the other shorts): render once more after mount and hold the frame until then
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const h = delayRender("post render");
    const r = requestAnimationFrame(() => { advance(performance.now()); requestAnimationFrame(() => continueRender(h)); });
    return () => { cancelAnimationFrame(r); continueRender(h); };
  }, [f, advance]);

  const cam = camera as THREE.PerspectiveCamera;
  const look = world.update(f, cam, scene);
  const set = world.sets[SET_OF[shotAt(f).id]];
  // grade + bloom per set
  const u = fx.grade.uniforms;
  u.get("sat")!.value = set.grade.sat; u.get("contrast")!.value = set.grade.contrast; u.get("vig")!.value = set.grade.vig;
  (u.get("lift")!.value as THREE.Vector3).set(...set.grade.lift); (u.get("gain")!.value as THREE.Vector3).set(...set.grade.gain);
  fx.bloom.intensity = set.bloom;
  // thin-lens focus on the shot's subject (default: the camera's look point)
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(look);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;

  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {on.lens ? <primitive object={fx.lens.pre} dispose={null} /> : <></>}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : <></>}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : <></>}
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  ), [fx, on]);
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

export const ScammedSoccerLanternShort: React.FC<ShortProps> = ({ voice, music }) => {
  const f = useCurrentFrame();
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  const w = whipAt(f);
  return (
    <AbsoluteFill style={{ background: "#c3cfd9" }}>
      <svg width="0" height="0" style={{ position: "absolute" }}><filter id="whipL" x="-10%" y="0" width="120%" height="100%"><feGaussianBlur stdDeviation={`${w.blur} ${(w.blur * 0.35).toFixed(2)}`} /></filter></svg>
      <AbsoluteFill style={{ filter: w.blur > 0 ? "url(#whipL)" : undefined }}>
        <ThreeCanvas width={1080} height={1920} shadows={{ type: THREE.PCFSoftShadowMap }}
          gl={{ antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }}
          camera={{ fov: 56, near: 0.05, far: 900 }}>
          <Inner />
        </ThreeCanvas>
      </AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {voice && <Audio src={staticFile(voice)} />}
      {music && <Audio src={staticFile(music)} />}
    </AbsoluteFill>
  );
};
