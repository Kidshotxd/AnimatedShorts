// Style presets: one look = one entry here. Every short reads its preset by name (composition prop `style`), so the
// same story can be rendered in any look. To add a look, copy an entry, change the numbers, render stills, compare.
//
//   ink   - bold black world outlines, saturated painted colours, strong lens blur (the "Boris"-type look)
//   soft  - thin faint outlines, softer grade and blur, gentler bloom (closer to the "Ramon"-type look)
//
// Only the post chain and captions read these; the world's own lighting/albedo live in each short's lights.ts/paint.ts.
import type { InkOptions } from "../videos/bridge/ink";

export type CaptionStyle = {
  font: "Poppins" | "Montserrat";
  weight: "700" | "800" | "900";
  sizePx: number; // at 1080x1920
  color: string;
  stroke: string;
  strokePx: number;
  y: number; // 0..1 of frame height (centre of the caption)
  maxWords: number; // words shown at once
  uppercase: boolean;
  pop: boolean; // quick scale-in on each new chunk
};

export type StylePreset = {
  label: string;
  ink: InkOptions | false; // false = no world outlines
  lensScale: number; // multiplies every shot's lens blur (0 = all sharp)
  bloom: number; // bloom intensity
  grade: number; // colour-grade strength 0..1
  captions: CaptionStyle | false;
};

const CAPTION_BASE: CaptionStyle = {
  font: "Poppins", weight: "800", sizePx: 68, color: "#ffffff", stroke: "#000000", strokePx: 12,
  y: 0.7, maxWords: 2, uppercase: false, pop: true,
};

export const STYLES = {
  ink: {
    label: "Bold ink outlines, saturated",
    ink: {}, // the template's tuned defaults (ink.ts DEF)
    lensScale: 1,
    bloom: 0.5,
    grade: 1,
    captions: CAPTION_BASE,
  },
  soft: {
    label: "Soft-lit, faint outlines",
    ink: { widthNear: 2.2, widthFar: 1.4, strength: 0.55, creaseScale: 0.5, farOpacity: 0.6 },
    lensScale: 1.25,
    bloom: 0.35,
    grade: 0.55,
    captions: { ...CAPTION_BASE, weight: "700", sizePx: 60, strokePx: 8, y: 0.68 },
  },
} satisfies Record<string, StylePreset>;

export type StyleName = keyof typeof STYLES;
export const STYLE_NAMES = Object.keys(STYLES) as StyleName[];
export const getStyle = (name?: string): StylePreset => STYLES[(name ?? "ink") as StyleName] ?? STYLES.ink;
