// Mouth motion from word timings (words.json written by tools/voice.py): a syllable-rate open/close inside each word,
// closed between words. Feed the result to FigOpts.mouth for whoever is speaking.
export type Word = { word: string; start: number; end: number };
const syllables = (w: string) => Math.max(1, (w.toLowerCase().replace(/[^a-z]/g, "").replace(/e$/, "").match(/[aeiouy]+/g) ?? []).length);
/** mouth opening 0..~0.7 at time t (seconds); `offset` shifts the speech start (the clip's start time) */
export const mouthAt = (words: Word[], t: number, offset = 0) => {
  const tt = t - offset;
  for (const w of words) {
    if (tt < w.start - 0.04 || tt > w.end + 0.04) continue;
    const d = Math.max(0.08, w.end - w.start), n = syllables(w.word), u = Math.max(0, Math.min(1, (tt - w.start) / d));
    const env = Math.min(1, (tt - w.start + 0.04) / 0.06, (w.end + 0.04 - tt) / 0.06);
    return Math.max(0, env) * (0.12 + 0.55 * Math.abs(Math.sin(Math.PI * n * u)));
  }
  return 0;
};
