import type { Construction, Finding, Pt } from "./types";

const n = (v: number) => String(Number(v.toFixed(2)));
const fmt = (v: number) => String(Number(v.toPrecision(3)));

/**
 * Construction diagram as inner SVG markup, in document coordinates. Colours come from theme tokens
 * (`--c-accent`), so it follows light/dark. One <g data-id="…"> per finding so the UI can hide any of them.
 */
export function overlayMarkup(c: Construction, opts: { hidden?: Set<string>; color?: string; solid?: boolean; weight?: number; font?: string } = {}): string {
  if (c.findings.length === 0) return "";
  const hidden = opts.hidden ?? new Set<string>();
  const stroke = c.size * 0.0028 * (opts.weight ?? 1);
  const dash = `${n(c.size * 0.012)} ${n(c.size * 0.008)}`;
  const font = c.size * 0.026;
  const mark = c.size * 0.012;
  const col = opts.color ?? "rgb(var(--c-accent))";
  const ink = `stroke:${col};fill:none`;
  const da = (v: string) => (opts.solid ? "" : `;stroke-dasharray:${v}`);
  const sw = `stroke-width:${n(stroke)}`;
  const cross = (p: Pt) => `<path d="M${n(p.x - mark)} ${n(p.y)}H${n(p.x + mark)}M${n(p.x)} ${n(p.y - mark)}V${n(p.y + mark)}" style="${ink};${sw}"/>`;
  const text = (x: number, y: number, s: string) =>
    `<text x="${n(x)}" y="${n(y)}" font-size="${n(font)}" font-family="${opts.font ?? "var(--font-mono)"}" style="fill:${col};stroke:none">${s}</text>`;

  const draw = (f: Finding): string => {
    const g = f.geometry;
    switch (g.type) {
      case "circle": {
        const { cx, cy, r } = g.circle;
        const arc = g.spanDeg !== undefined && g.startDeg !== undefined;
        let body = `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" style="${ink};${sw}${da(dash)}"/>${cross({ x: cx, y: cy })}`;
        if (arc) {
          const a0 = (g.startDeg! * Math.PI) / 180, a1 = ((g.startDeg! + g.spanDeg!) * Math.PI) / 180;
          const large = g.spanDeg! > 180 ? 1 : 0;
          body += `<path d="M${n(cx + r * Math.cos(a0))} ${n(cy + r * Math.sin(a0))}A${n(r)} ${n(r)} 0 ${large} 1 ${n(cx + r * Math.cos(a1))} ${n(cy + r * Math.sin(a1))}" style="${ink};stroke-width:${n(stroke * 2.2)}"/>`;
        }
        return body + text(cx + r * 0.72, cy - r * 0.72 - font * 0.4, `r ${fmt(r)}`);
      }
      case "line": {
        const dx = g.b.x - g.a.x, dy = g.b.y - g.a.y, len = Math.hypot(dx, dy) || 1;
        const ext = c.size * 0.06, ux = dx / len, uy = dy / len;
        return `<line x1="${n(g.a.x - ux * ext)}" y1="${n(g.a.y - uy * ext)}" x2="${n(g.b.x + ux * ext)}" y2="${n(g.b.y + uy * ext)}" style="${ink};${sw}${da(dash)}"/>`;
      }
      case "axis":
        return `<line x1="${n(g.a.x)}" y1="${n(g.a.y)}" x2="${n(g.b.x)}" y2="${n(g.b.y)}" style="${ink};${sw}${da(`${n(c.size * 0.03)} ${n(c.size * 0.008)} ${n(c.size * 0.004)} ${n(c.size * 0.008)}`)}"/>`;
      case "link": {
        const cs = g.circles;
        return cs.slice(1).map((q, i) => `<line x1="${n(cs[i].cx)}" y1="${n(cs[i].cy)}" x2="${n(q.cx)}" y2="${n(q.cy)}" style="${ink};${sw}${da(`${n(stroke)} ${n(stroke * 3)}`)}"/>`).join("") + cs.map((q) => cross({ x: q.cx, y: q.cy })).join("");
      }
      case "center":
        return cross(g.at) + (g.n ? text(g.at.x + mark * 1.5, g.at.y - mark * 1.2, `×${g.n}`) : "");
      case "box":
        return `<rect x="${n(g.x)}" y="${n(g.y)}" width="${n(g.w)}" height="${n(g.h)}" style="${ink};${sw}${da(dash)}"/>`;
      default:
        return "";
    }
  };

  return c.findings
    .filter((f) => !hidden.has(f.id))
    .map((f) => ({ f, body: draw(f) }))
    .filter((x) => x.body)
    .map(({ f, body }) => `<g data-id="${f.id}">${body}</g>`)
    .join("");
}
