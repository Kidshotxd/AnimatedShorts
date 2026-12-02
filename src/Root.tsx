import React from "react";
import { Composition, getStaticFiles } from "remotion";
import { BridgeShort, BRIDGE_FRAMES, ShortProps } from "./videos/bridge/Bridge";
import { EmuWarShort, EMUWAR_FRAMES } from "./videos/emuwar/EmuWar";
import { PaintedTest, PAINTED_FRAMES } from "./videos/painted/PaintedTest";
import { LanternTest, LANTERN_FRAMES } from "./videos/lantern/LanternTest";
import { ScammedSoccerLanternShort, SCAMMED_LANTERN_FRAMES } from "./videos/scammedsoccer2/ScammedSoccerLantern";

// Personal shorts live in src/Root.local.tsx (git-ignored). require.context finds it when present and is empty otherwise.
declare const require: { context: (dir: string, deep: boolean, re: RegExp) => { keys(): string[]; (k: string): { LocalCompositions: React.FC } } };
const localCtx = require.context("./", false, /^\.\/Root\.local\.tsx$/);
const LocalCompositions: React.FC = localCtx.keys().length ? localCtx(localCtx.keys()[0]).LocalCompositions : () => null;

// Reference builds (Emu War, Scammed Soccer Lantern) are shared without their voice/music; only point at media that exists.
const media = (p: ShortProps): ShortProps => {
  const have = new Set(getStaticFiles().map((f) => f.name));
  return { ...p, words: p.words && have.has(p.words) ? p.words : undefined, voice: p.voice && have.has(p.voice) ? p.voice : undefined };
};

// Every short registers here (or in Root.local.tsx). Props: style = look preset (src/lib/styles.ts), words/voice/music = paths in public/.
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920}
      defaultProps={{ style: "ink", words: "shorts/_test/words.json", voice: "shorts/_test/voice.wav" } satisfies ShortProps} />
    <Composition id="PaintedTest" component={PaintedTest} durationInFrames={PAINTED_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="EmuWarShort" component={EmuWarShort} durationInFrames={EMUWAR_FRAMES} fps={30} width={1080} height={1920}
      defaultProps={media({ style: "ink", words: "shorts/emuwar/words.json", voice: "shorts/emuwar/mix.wav" })} />
    <Composition id="ScammedSoccerLanternShort" component={ScammedSoccerLanternShort} durationInFrames={SCAMMED_LANTERN_FRAMES} fps={30} width={1080} height={1920}
      defaultProps={media({ words: "shorts/scammed-soccer-team/words.json", voice: "shorts/scammed-soccer-team/mix.wav" })} />
    <Composition id="LanternTest" component={LanternTest} durationInFrames={LANTERN_FRAMES} fps={30} width={1080} height={1920} />
    <LocalCompositions />
  </>
);
