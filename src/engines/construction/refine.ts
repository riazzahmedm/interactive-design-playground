import { classifyRuns } from "./fit";
import type { Circle, Outline, Pt, Run } from "./types";

export interface Change {
  id: string;
  kind: "equal-radius" | "concentric" | "axis-align";
  label: string;
  from: string;
  to: string;
  /** size of the move as a fraction of the mark */
  magnitude: number;
}

export interface Refined {
  /** every snap the strictness allows, whether or not it is accepted */
  changes: Change[];
  /** one SVG path `d` per outline, with the accepted changes applied */
  paths: string[];
}

const n = (v: number) => String(Number(v.toFixed(3)));
const f3 = (v: number) => String(Number(v.toPrecision(4)));

function sizeOf(outlines: Outline[]): number {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const o of outlines) for (const p of o.points) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return Number.isFinite(x0) ? Math.hypot(x1 - x0, y1 - y0) : 0;
}

function runPoints(pts: Pt[], r: Run): Pt[] {
  const len = pts.length;
  return r.from <= r.to ? pts.slice(r.from, r.to + 1) : [...pts.slice(r.from, len), ...pts.slice(1, r.to + 1)];
}

function cluster<T>(items: T[], key: (t: T) => number, near: (a: T, b: T) => boolean): T[][] {
  const out: T[][] = [];
  for (const it of [...items].sort((a, b) => key(a) - key(b))) {
    const g = out.find((grp) => near(grp[0], it));
    if (g) g.push(it); else out.push([it]);
  }
  return out;
}

/**
 * Proposes snaps that move near-miss geometry onto its own construction (equal radii, shared centres, true horizontals
 * and verticals), and rebuilds each outline as a path with the accepted snaps applied. Strictness 0 proposes nothing;
 * 1 allows moves up to 2% of the mark (3 degrees for lines). Free-form stretches are never touched.
 */
export function refine(outlines: Outline[], strictness: number, accepted: Set<string> = new Set()): Refined {
  const size = sizeOf(outlines);
  const tol = Math.max(0, strictness) * 0.02 * size;
  const angTol = Math.max(0, strictness) * 3;
  const eps = 1e-4 * size;

  const all = outlines.map((o) => {
    const pts = o.closed ? [...o.points, o.points[0]] : o.points;
    return { o, pts, runs: size > 0 ? classifyRuns(o, size) : ([] as Run[]) };
  });

  type ArcRef = { key: string; circle: Circle };
  const arcs: ArcRef[] = [];
  const lines: { key: string; a: Pt; b: Pt; angle: number }[] = [];
  all.forEach(({ pts, runs }, oi) =>
    runs.forEach((r, ri) => {
      const key = `${oi}:${ri}`;
      if (r.kind === "arc") arcs.push({ key, circle: r.circle });
      if (r.kind === "line") {
        const sl = runPoints(pts, r);
        const a = sl[0], b = sl[sl.length - 1];
        lines.push({ key, a, b, angle: (((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) % 180 + 180) % 180 });
      }
    })
  );

  const changes: Change[] = [];
  const radiusTo = new Map<string, number>();
  const centreTo = new Map<string, Pt>();
  const lineTo = new Map<string, number>(); // key -> target angle

  if (tol > 0) {
    cluster(arcs, (a) => a.circle.r, (a, b) => Math.abs(b.circle.r - a.circle.r) <= tol).forEach((g, k) => {
      if (g.length < 2) return;
      const mean = g.reduce((s, a) => s + a.circle.r, 0) / g.length;
      const spread = Math.max(...g.map((a) => Math.abs(a.circle.r - mean)));
      if (spread <= eps) return;
      const id = `eq-r-${k}`;
      changes.push({ id, kind: "equal-radius", label: `Equal radius ×${g.length}`, from: g.map((a) => `r ${f3(a.circle.r)}`).join(", "), to: `r ${f3(mean)}`, magnitude: spread / size });
      if (accepted.has(id)) g.forEach((a) => radiusTo.set(a.key, mean));
    });
    cluster(arcs, (a) => a.circle.cx * 1e6 + a.circle.cy, (a, b) => Math.hypot(b.circle.cx - a.circle.cx, b.circle.cy - a.circle.cy) <= tol).forEach((g, k) => {
      if (g.length < 2) return;
      const mean = { x: g.reduce((s, a) => s + a.circle.cx, 0) / g.length, y: g.reduce((s, a) => s + a.circle.cy, 0) / g.length };
      const spread = Math.max(...g.map((a) => Math.hypot(a.circle.cx - mean.x, a.circle.cy - mean.y)));
      if (spread <= eps) return;
      const id = `concentric-${k}`;
      changes.push({ id, kind: "concentric", label: `Shared centre ×${g.length}`, from: g.map((a) => `(${f3(a.circle.cx)}, ${f3(a.circle.cy)})`).join(" "), to: `(${f3(mean.x)}, ${f3(mean.y)})`, magnitude: spread / size });
      if (accepted.has(id)) g.forEach((a) => centreTo.set(a.key, mean));
    });
  }
  if (angTol > 0) {
    lines.forEach((l, k) => {
      const target = [0, 90, 180].reduce((best, t) => (Math.abs(l.angle - t) < Math.abs(l.angle - best) ? t : best), 0);
      const off = Math.abs(l.angle - target);
      if (off <= 0.02 || off > angTol) return;
      const id = `axis-${k}`;
      const name = target === 90 ? "vertical" : "horizontal";
      changes.push({ id, kind: "axis-align", label: `Line → ${name}`, from: `${f3(l.angle)}°`, to: `${target % 180}°`, magnitude: (Math.sin((off * Math.PI) / 180) * Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y)) / size });
      if (accepted.has(id)) lineTo.set(l.key, target % 180);
    });
  }

  const paths = all.map(({ o, pts, runs }, oi) => {
    const d: string[] = [];
    let started = false;
    const to = (p: Pt) => { d.push(`${started ? "L" : "M"}${n(p.x)} ${n(p.y)}`); started = true; };
    let wholeCircle = false;
    runs.forEach((r, ri) => {
      const key = `${oi}:${ri}`;
      const sl = runPoints(pts, r);
      if (r.kind === "arc") {
        const c0 = r.circle;
        const c: Circle = { cx: centreTo.get(key)?.x ?? c0.cx, cy: centreTo.get(key)?.y ?? c0.cy, r: radiusTo.get(key) ?? c0.r };
        if (runs.length === 1 && r.span >= 359.5) {
          d.push(`M${n(c.cx + c.r)} ${n(c.cy)}A${n(c.r)} ${n(c.r)} 0 1 1 ${n(c.cx - c.r)} ${n(c.cy)}A${n(c.r)} ${n(c.r)} 0 1 1 ${n(c.cx + c.r)} ${n(c.cy)}Z`);
          wholeCircle = true;
          return;
        }
        // Only an arc that was actually moved has its ends re-projected; an untouched arc keeps its original ends so it still meets its neighbours exactly.
        const moved = radiusTo.has(key) || centreTo.has(key);
        const proj = (p: Pt): Pt => { if (!moved) return p; const dx = p.x - c.cx, dy = p.y - c.cy, l = Math.hypot(dx, dy) || 1; return { x: c.cx + (dx / l) * c.r, y: c.cy + (dy / l) * c.r }; };
        const s = sl[0], m = sl[Math.floor(sl.length / 2)], e = sl[sl.length - 1];
        const sweep = (m.x - s.x) * (e.y - m.y) - (m.y - s.y) * (e.x - m.x) > 0 ? 1 : 0;
        to(proj(s));
        const pe = proj(e);
        d.push(`A${n(c.r)} ${n(c.r)} 0 ${r.span > 180 ? 1 : 0} ${sweep} ${n(pe.x)} ${n(pe.y)}`);
      } else if (r.kind === "line") {
        let a = sl[0], b = sl[sl.length - 1];
        const target = lineTo.get(key);
        if (target !== undefined) {
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, h = Math.hypot(b.x - a.x, b.y - a.y) / 2;
          const dir = (b.x - a.x) * Math.cos((target * Math.PI) / 180) + (b.y - a.y) * Math.sin((target * Math.PI) / 180) >= 0 ? 1 : -1;
          const ux = dir * Math.cos((target * Math.PI) / 180), uy = dir * Math.sin((target * Math.PI) / 180);
          a = { x: mx - ux * h, y: my - uy * h };
          b = { x: mx + ux * h, y: my + uy * h };
        }
        to(a);
        to(b);
      } else {
        sl.forEach(to);
      }
    });
    if (o.closed && !wholeCircle) d.push("Z");
    return d.join("");
  });

  return { changes, paths };
}
