import { overlayMarkup } from "./overlay";
import type { Construction } from "./types";
import type { SheetArt } from "./sheet";

const INK = "#111111";
const MONO = "ui-monospace,Menlo,Consolas,monospace";
const head = (a: SheetArt) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.viewBox.x} ${a.viewBox.y} ${a.viewBox.w} ${a.viewBox.h}" width="${a.viewBox.w}" height="${a.viewBox.h}">`;

/** The artwork with its measured construction over it, as a standalone SVG. */
export function constructionSvg(c: Construction, art: SheetArt): string {
  return `${head(art)}<g opacity="0.45">${art.inner}</g>${overlayMarkup(c, { color: INK, solid: true, font: MONO, weight: 0.7 })}</svg>`;
}

/** The refined outlines (hairlines, no fill) on top of the faded original, as a standalone SVG. */
export function refinedSvg(art: SheetArt, paths: string[], size: number): string {
  const w = (size * 0.003).toFixed(3);
  const ps = paths.map((d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`).join("");
  return `${head(art)}<g opacity="0.25">${art.inner}</g>${ps}</svg>`;
}
