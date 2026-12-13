import { classifyRuns } from "./fit";
import { baseUnit, groupCircles, mirrorAxes, nearestRatio, rotationalOrder } from "./relate";
import type { Circle, Construction, Finding, Outline, Pt } from "./types";

const fmt = (n: number) => String(Number(n.toPrecision(3)));
const AXIS_NAME: Record<number, string> = { 90: "vertical", 0: "horizontal", 45: "diagonal ↗", 135: "diagonal ↘" };

interface Piece { circle: Circle; span: number; rms: number; startDeg: number }

function bounds(outlines: Outline[]) {
  const pts = outlines.flatMap((o) => o.points);
  if (pts.length < 3) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * Finds the geometry the artwork genuinely supports. Nothing is invented: every finding came from a fit
 * inside tolerance, and `notes` says so when there is none.
 */
export function analyze(outlines: Outline[]): Construction {
  const b = bounds(outlines);
  if (!b || (b.w === 0 && b.h === 0)) {
    return { size: 0, bounds: { x: 0, y: 0, w: 0, h: 0 }, outlines, findings: [], notes: ["Nothing to measure"] };
  }
  const size = Math.hypot(b.w, b.h);
  const findings: Finding[] = [];
  const pieces: Piece[] = [];
  const lines: { a: Pt; b: Pt; len: number; angle: number; rms: number }[] = [];

  for (const o of outlines) {
    const pts = o.closed ? [...o.points, o.points[0]] : o.points;
    const at = (i: number) => pts[i % pts.length];
    for (const r of classifyRuns(o, size)) {
      if (r.kind === "arc") {
        const sa = (Math.atan2(at(r.from).y - r.circle.cy, at(r.from).x - r.circle.cx) * 180) / Math.PI;
        pieces.push({ circle: r.circle, span: r.span, rms: r.rms, startDeg: sa });
      } else if (r.kind === "line") {
        const a = at(r.from), c = at(r.to);
        lines.push({ a, b: c, len: Math.hypot(c.x - a.x, c.y - a.y), angle: (Math.atan2(c.y - a.y, c.x - a.x) * 180) / Math.PI, rms: r.rms });
      }
    }
  }

  // Merge arcs that sit on one circle.
  const merged: { circle: Circle; span: number; rms: number; startDeg: number; n: number; cover: boolean[] }[] = [];
  const covered = (cover: boolean[]) => cover.reduce((a, b) => a + (b ? 1 : 0), 0);
  const mark = (cover: boolean[], start: number, span: number) => {
    for (let d = 0; d < Math.min(360, span); d++) cover[(((Math.round(start) + d) % 360) + 360) % 360] = true;
  };
  for (const p of pieces) {
    const m = merged.find((q) => Math.hypot(q.circle.cx - p.circle.cx, q.circle.cy - p.circle.cy) <= 0.006 * size && Math.abs(q.circle.r - p.circle.r) <= 0.006 * size);
    if (m) { mark(m.cover, p.startDeg, p.span); m.span = covered(m.cover); m.rms = Math.max(m.rms, p.rms); m.n++; }
    else { const cover = new Array<boolean>(360).fill(false); mark(cover, p.startDeg, p.span); merged.push({ ...p, n: 1, cover }); }
  }
  merged.forEach((m, i) => {
    const full = m.span >= 300;
    findings.push({
      id: `${full ? "circle" : "arc"}-${i}`,
      kind: full ? "circle" : "arc",
      label: full ? `Circle r ${fmt(m.circle.r)}` : `Arc r ${fmt(m.circle.r)}`,
      value: full ? `r ${fmt(m.circle.r)} · Ø ${fmt(m.circle.r * 2)}` : `r ${fmt(m.circle.r)} · ${fmt(m.span)}°`,
      deviation: m.rms / size,
      geometry: { type: "circle", circle: m.circle, startDeg: full ? undefined : m.startDeg, spanDeg: full ? undefined : m.span },
    });
  });

  lines.forEach((l, i) => {
    findings.push({
      id: `line-${i}`, kind: "line", label: `Line ${fmt(l.len)}`, value: `${fmt(l.len)} @ ${fmt(((l.angle % 180) + 180) % 180)}°`,
      deviation: l.rms / size, geometry: { type: "line", a: l.a, b: l.b },
    });
  });

  // Relations between circles.
  const circles = merged.map((m) => m.circle);
  const groups = groupCircles(circles, size);
  groups.concentric.forEach((g, i) =>
    findings.push({ id: `concentric-${i}`, kind: "concentric", label: `Concentric ×${g.length}`, value: g.map((c) => `r ${fmt(c.r)}`).join(", "), deviation: 0, geometry: { type: "center", at: { x: g[0].cx, y: g[0].cy }, n: g.length } })
  );
  groups.equalRadius.forEach((g, i) =>
    findings.push({ id: `equal-${i}`, kind: "equal-radius", label: `Equal radius ×${g.length}`, value: `r ${fmt(g[0].r)}`, deviation: Math.max(...g.map((c) => Math.abs(c.r - g[0].r))) / size, geometry: { type: "link", circles: g } })
  );

  // Symmetry.
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (const ax of mirrorAxes(outlines, size)) {
    const th = (ax.angle * Math.PI) / 180;
    const d = { x: Math.cos(th), y: Math.sin(th) };
    const foot = { x: -Math.sin(th) * ax.offset, y: Math.cos(th) * ax.offset };
    const t = (cx - foot.x) * d.x + (cy - foot.y) * d.y;
    const anchor = { x: foot.x + d.x * t, y: foot.y + d.y * t };
    const half = size * 0.6;
    findings.push({
      id: `axis-${ax.angle}`, kind: "mirror-axis", label: `Mirror axis, ${AXIS_NAME[ax.angle]}`, value: `${AXIS_NAME[ax.angle]} through centre`, deviation: ax.deviation,
      geometry: { type: "axis", a: { x: anchor.x - d.x * half, y: anchor.y - d.y * half }, b: { x: anchor.x + d.x * half, y: anchor.y + d.y * half } },
    });
  }
  // Circles about one centre are symmetric at every angle, so "n-fold" would just be our search cap.
  const allOneCentre = merged.length === outlines.length && circles.every((c) => Math.hypot(c.cx - circles[0].cx, c.cy - circles[0].cy) <= 0.006 * size);
  const rot = allOneCentre ? null : rotationalOrder(outlines, size);
  if (rot && rot.n >= 3) {
    findings.push({ id: "rotational", kind: "rotational", label: `Rotational symmetry ×${rot.n}`, value: `${rot.n}-fold, ${fmt(360 / rot.n)}° step`, deviation: rot.deviation, geometry: { type: "center", at: { x: cx, y: cy }, n: rot.n } });
  }

  // Proportions and unit: only if they genuinely fit.
  // A bounds ratio only means something when the mark has real construction to hang it on.
  const hasGeometry = merged.length > 0 || lines.length > 0;
  const ratio = hasGeometry ? nearestRatio(b.w, b.h) : null;
  if (ratio) findings.push({ id: "ratio", kind: "ratio", label: `Bounds ${ratio.name}`, value: ratio.name, deviation: ratio.deviation, geometry: { type: "box", ...b } });
  // Needs at least four distinct sizes: with fewer, a shared unit is usually coincidence.
  const sizes = [...circles.map((c) => c.r), ...lines.map((l) => l.len)];
  const distinct = sizes.filter((v, i) => sizes.findIndex((w) => Math.abs(w - v) <= 0.006 * size) === i);
  const unit = distinct.length >= 4 ? baseUnit(distinct, size) : null;
  if (unit) findings.push({ id: "unit", kind: "unit", label: `Base unit ${fmt(unit.unit)}`, value: `${fmt(unit.unit)}`, deviation: unit.deviation, geometry: { type: "none" } });

  const notes: string[] = [];
  if (findings.length === 0) notes.push("No circles, arcs, lines or symmetry found within tolerance. The artwork is free-form, so nothing was drawn.");
  return { size, bounds: b, outlines, findings, notes };
}
