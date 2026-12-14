import type { Construction } from "./types";
import { overlayMarkup } from "./overlay";

export interface SheetMeta { designer: string; client: string; year: string; notes: string }
export interface SheetArt { viewBox: { x: number; y: number; w: number; h: number }; inner: string }

const W = 1000, H = 1200, M = 24, HEAD = 76;
const INK = "#111111", PAPER = "#ECECE8";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (v: number) => String(Number(v.toFixed(2)));

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if ((cur + " " + w).trim().length > max) { if (cur) lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

/** What the engine found, in one plain sentence, for the sheet's notes box. */
export function summarise(c: Construction): string {
  if (c.findings.length === 0) return c.notes[0] ?? "";
  const count = (k: string) => c.findings.filter((f) => f.kind === k).length;
  const parts: string[] = [];
  if (count("circle")) parts.push(`${count("circle")} circle${count("circle") > 1 ? "s" : ""}`);
  if (count("arc")) parts.push(`${count("arc")} arc${count("arc") > 1 ? "s" : ""}`);
  if (count("line")) parts.push(`${count("line")} straight line${count("line") > 1 ? "s" : ""}`);
  const rot = c.findings.find((f) => f.kind === "rotational");
  const mirror = c.findings.filter((f) => f.kind === "mirror-axis").length;
  const tail = [rot ? rot.label.toLowerCase() : "", mirror ? `${mirror} mirror axis${mirror > 1 ? "es" : ""}` : ""].filter(Boolean);
  return `Measured construction: ${[...parts, ...tail].join(", ")}.`;
}

/**
 * A standalone construction sheet (SVG text, no theme variables): title strip, the artwork in grey with hairline
 * construction over it, a notes box and a small copy of the original mark. Fonts are generic so it exports anywhere.
 */
export function sheetMarkup(c: Construction, art: SheetArt, meta: SheetMeta): string {
  const areaX = M + 30, areaY = HEAD + M + 24, areaW = W - 2 * (M + 30), areaH = 700;
  const vb = art.viewBox;
  // Frame the mark itself (with a margin for stroke width and construction), not the whole artboard.
  const pad = 0.14 * Math.max(c.bounds.w, c.bounds.h);
  const region = c.size > 0 ? { x: c.bounds.x - pad, y: c.bounds.y - pad, w: c.bounds.w + 2 * pad, h: c.bounds.h + 2 * pad } : vb;
  const k = Math.min(areaW / region.w, areaH / region.h);
  const ox = areaX + (areaW - region.w * k) / 2 - region.x * k;
  const oy = areaY + (areaH - region.h * k) / 2 - region.y * k;
  const overlay = overlayMarkup(c, { color: INK, solid: true, font: "ui-monospace,Menlo,Consolas,monospace", weight: 1.2 / ((c.size || 1) * 0.0028 * Math.max(k, 1e-6)) });
  const b = c.bounds;
  const box = c.findings.length > 0 ? `<rect x="${f(b.x)}" y="${f(b.y)}" width="${f(b.w)}" height="${f(b.h)}" style="fill:none;stroke:${INK};stroke-width:${f((c.size || 1) * 0.0014)}"/>` : "";
  const font = (px: number, weight = 400) => `font-family="ui-monospace,Menlo,Consolas,monospace" font-size="${px}" font-weight="${weight}" fill="${INK}"`;
  const cells = [
    { x: M, w: 360, t: meta.designer },
    { x: M + 360, w: 340, t: meta.client },
    { x: M + 700, w: W - 2 * M - 700, t: meta.year },
  ];
  const noteY = areaY + areaH + 60;
  const lines = [...wrap(summarise(c), 78), ...wrap(meta.notes, 78)];
  const small = 150, sx = W - M - small, sy = H - M - small;
  const sk = Math.min((small - 24) / vb.w, (small - 24) / vb.h);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
    `<defs><clipPath id="sheet-frame"><rect x="${areaX}" y="${areaY}" width="${areaW}" height="${areaH}"/></clipPath><filter id="sheet-grey" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="0.35" intercept="0.5"/><feFuncG type="linear" slope="0.35" intercept="0.5"/><feFuncB type="linear" slope="0.35" intercept="0.5"/></feComponentTransfer></filter></defs>`,
    `<rect width="${W}" height="${H}" fill="${PAPER}"/>`,
    `<rect x="${M}" y="${M}" width="${W - 2 * M}" height="${H - 2 * M}" fill="none" stroke="${INK}" stroke-width="2.5"/>`,
    `<line x1="${M}" y1="${M + HEAD}" x2="${W - M}" y2="${M + HEAD}" stroke="${INK}" stroke-width="2"/>`,
    ...cells.flatMap((cell, i) => [
      i > 0 ? `<line x1="${cell.x}" y1="${M}" x2="${cell.x}" y2="${M + HEAD}" stroke="${INK}" stroke-width="2"/>` : "",
      `<text x="${cell.x + 28}" y="${M + HEAD / 2 + 6}" ${font(18, 600)}>${esc(cell.t)}</text>`,
    ]),
    `<g clip-path="url(#sheet-frame)"><g transform="translate(${f(ox)} ${f(oy)}) scale(${f(k)})">`,
    `<g filter="url(#sheet-grey)">${art.inner}</g>`,
    box,
    overlay,
    `</g></g>`,
    `<line x1="${M}" y1="${noteY - 30}" x2="${W - M}" y2="${noteY - 30}" stroke="${INK}" stroke-width="0" />`,
    `<text x="${M + 30}" y="${noteY}" ${font(16, 700)}>REFERENCE</text>`,
    `<text x="${M + 30}" y="${noteY + 30}" ${font(14)}>${lines.map((l, i) => `<tspan x="${M + 30}" dy="${i === 0 ? 0 : 22}">${esc(l)}</tspan>`).join("")}</text>`,
    `<rect x="${sx}" y="${sy}" width="${small}" height="${small}" fill="none" stroke="${INK}" stroke-width="2"/>`,
    `<g transform="translate(${f(sx + 12 + ((small - 24) - vb.w * sk) / 2 - vb.x * sk)} ${f(sy + 12 + ((small - 24) - vb.h * sk) / 2 - vb.y * sk)}) scale(${f(sk)})">${art.inner}</g>`,
    `</svg>`,
  ].join("");
}
