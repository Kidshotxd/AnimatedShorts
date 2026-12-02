// Word-timed captions: 1-2 words at a time, white with a thick black outline, popping in on each new chunk.
// Input is words.json from tools/voice.py: [{ word, start, end }] in seconds.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadPoppins } from "@remotion/google-fonts/Poppins";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import type { CaptionStyle } from "./styles";

export type Word = { word: string; start: number; end: number };
type Chunk = { text: string; start: number; end: number };

const fonts = {
  Poppins: loadPoppins("normal", { weights: ["700", "800", "900"], subsets: ["latin", "latin-ext"] }).fontFamily,
  Montserrat: loadMontserrat("normal", { weights: ["700", "800", "900"], subsets: ["latin", "latin-ext"] }).fontFamily,
};

/** Group words into chunks of up to maxWords, breaking after punctuation; each chunk stays until the next begins. */
export const chunkWords = (words: Word[], maxWords: number): Chunk[] => {
  const out: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => { if (cur.length) out.push({ text: cur.map((w) => w.word).join(" "), start: cur[0].start, end: cur[cur.length - 1].end }); cur = []; };
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.,!?;:]$/.test(w.word)) flush();
  }
  flush();
  for (let i = 0; i < out.length; i++) {
    const next = out[i + 1];
    // hold through short gaps, clear during long pauses
    out[i].end = next && next.start - out[i].end < 0.6 ? next.start : out[i].end + 0.25;
  }
  return out;
};

/** Load a words.json from public/ (path relative to public). */
export const useWords = (publicPath?: string): Word[] | null => {
  const [words, setWords] = useState<Word[] | null>(publicPath ? null : []);
  const [handle] = useState(() => (publicPath ? delayRender(`words ${publicPath}`) : null));
  useEffect(() => {
    if (!publicPath || handle === null) return;
    fetch(staticFile(publicPath)).then((r) => r.json()).then((w: Word[]) => { setWords(w); continueRender(handle); })
      .catch(() => { setWords([]); continueRender(handle); });
  }, [publicPath, handle]);
  return words;
};

export const Captions: React.FC<{ words: Word[]; style: CaptionStyle; offsetSec?: number }> = ({ words, style, offsetSec = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const t = frame / fps - offsetSec;
  const chunks = React.useMemo(() => chunkWords(words, style.maxWords), [words, style.maxWords]);
  const c = chunks.find((k) => t >= k.start && t < k.end);
  if (!c) return null;
  const s = height / 1920;
  const age = (t - c.start) * fps; // frames since this chunk appeared
  const scale = style.pop ? interpolate(age, [0, 3, 6], [0.82, 1.06, 1], { extrapolateRight: "clamp" }) : 1;
  const text = style.uppercase ? c.text.toUpperCase() : c.text;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{
        position: "absolute", left: 0, right: 0, top: `${style.y * 100}%`, transform: `translateY(-50%) scale(${scale})`,
        textAlign: "center", padding: `0 ${80 * s}px`,
        fontFamily: fonts[style.font], fontWeight: style.weight, fontSize: style.sizePx * s, lineHeight: 1.1,
        color: style.color, WebkitTextStroke: `${style.strokePx * s}px ${style.stroke}`, paintOrder: "stroke fill",
        textShadow: `0 ${4 * s}px ${8 * s}px rgba(0,0,0,0.35)`, letterSpacing: `${-0.5 * s}px`,
      }}>{text}</div>
    </AbsoluteFill>
  );
};
