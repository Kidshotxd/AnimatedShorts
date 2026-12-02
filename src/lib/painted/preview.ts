// Preview page for painted figures (scripts/paint-preview.mjs screenshots it).
// modes: body (one figure), face (head close-up), cast (a lineup from a JSON list in ?spec=)
import { paintFigure, PALETTES, FigOpts, POSES, walkPose } from "./figure";
import { paintFigureSide, sideWalk, KNEEL_SIDE, SEIZA_SIDE, SideOpts } from "./figureSide";
import { modernPal } from "./modern";

const q = new URLSearchParams(location.search);
const mode = q.get("mode") ?? "body";
const opts: FigOpts = JSON.parse(q.get("opts") ?? "{}");
const pal = PALETTES[(q.get("pal") ?? "scholar") as keyof typeof PALETTES];
const W = 1080, H = 1920;
const cv = document.getElementById("c") as HTMLCanvasElement;
cv.width = W; cv.height = H;
const c = cv.getContext("2d")!;
const g = c.createLinearGradient(0, 0, 0, H);
g.addColorStop(0, "#6f6f9e"); g.addColorStop(0.45, "#e7a77c"); g.addColorStop(0.62, "#f3c58f"); g.addColorStop(1, "#b98a62");
c.fillStyle = g; c.fillRect(0, 0, W, H);

const fig = document.createElement("canvas"); fig.width = W; fig.height = H;
const f = fig.getContext("2d")!;
const poseOf = (o: FigOpts & { pose?: string; walk?: number }): FigOpts => ({
  ...(o.pose ? (POSES as Record<string, Partial<FigOpts>>)[o.pose] : {}), ...(o.walk !== undefined ? walkPose(o.walk) : {}), ...o,
});
if (mode === "body") { f.translate(W / 2, 1860); f.scale(1.75, 1.75); paintFigure(f, pal, poseOf(opts)); }
else if (mode === "face") { f.translate(W / 2, 820 + 928 * 7.2); f.scale(7.2, 7.2); paintFigure(f, pal, poseOf(opts)); }
else { // cast: [{pal, x, y, s, o}]
  const spec: { pal: keyof typeof PALETTES; mpal?: Parameters<typeof modernPal>; x: number; y: number; s: number; o: SideOpts & { pose?: string; walk?: number; side?: boolean; swalk?: number; spose?: string } }[] = JSON.parse(q.get("spec") ?? "[]");
  for (const p of spec) {
    const P = p.mpal ? modernPal(...p.mpal) : PALETTES[p.pal];
    f.setTransform(p.s, 0, 0, p.s, p.x, p.y);
    if (p.o.side) paintFigureSide(f, P, { ...(p.o.swalk !== undefined ? sideWalk(p.o.swalk) : {}), ...(p.o.spose === "kneel" ? KNEEL_SIDE : p.o.spose === "seiza" ? SEIZA_SIDE : {}), ...p.o });
    else paintFigure(f, P, poseOf(p.o));
  }
}
c.drawImage(fig, 0, 0);
document.title = "done";
