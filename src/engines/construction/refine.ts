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
    // 1. Final geometry of every run (accepted snaps applied).
    type G =
      | { k: "arc"; c: Circle; s: Pt; e: Pt; sweep: 0 | 1; moved: boolean }
      | { k: "line"; a: Pt; b: Pt }
      | { k: "free"; pts: Pt[] }
      | { k: "circle"; c: Circle };
    const geo: G[] = runs.map((r, ri) => {
      const key = `${oi}:${ri}`;
      const sl = runPoints(pts, r);
      if (r.kind === "arc") {
        const c0 = r.circle;
        const c: Circle = { cx: centreTo.get(key)?.x ?? c0.cx, cy: centreTo.get(key)?.y ?? c0.cy, r: radiusTo.get(key) ?? c0.r };
        if (runs.length === 1 && r.span >= 359.5) return { k: "circle", c };
        const s0 = sl[0], m = sl[Math.floor(sl.length / 2)], e0 = sl[sl.length - 1];
        const sweep = (m.x - s0.x) * (e0.y - m.y) - (m.y - s0.y) * (e0.x - m.x) > 0 ? 1 : 0;
        return { k: "arc", c, s: s0, e: e0, sweep, moved: radiusTo.has(key) || centreTo.has(key) };
      }
      if (r.kind === "line") {
        let a = sl[0], b = sl[sl.length - 1];
        const target = lineTo.get(key);
        if (target !== undefined) {
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, h = Math.hypot(b.x - a.x, b.y - a.y) / 2;
          const dir = (b.x - a.x) * Math.cos((target * Math.PI) / 180) + (b.y - a.y) * Math.sin((target * Math.PI) / 180) >= 0 ? 1 : -1;
          const ux = dir * Math.cos((target * Math.PI) / 180), uy = dir * Math.sin((target * Math.PI) / 180);
          a = { x: mx - ux * h, y: my - uy * h };
          b = { x: mx + ux * h, y: my + uy * h };
        }
        return { k: "line", a, b };
      }
      return { k: "free", pts: sl };
    });

    // 2. Where a line meets an arc, join them at the point where the line touches the circle.
    //    The fit tolerance lets a line run a little way into a curve; the tangent point is what a designer would draw.
    const maxMove = 0.1 * size;
    const join = (li: number, ai: number, lineEnd: "a" | "b", arcEnd: "s" | "e") => {
      const L = geo[li], A = geo[ai];
      if (L.k !== "line" || A.k !== "arc") return;
      const dx = L.b.x - L.a.x, dy = L.b.y - L.a.y, len2 = dx * dx + dy * dy;
      if (len2 === 0) return;
      const t = ((A.c.cx - L.a.x) * dx + (A.c.cy - L.a.y) * dy) / len2;
      const T = { x: L.a.x + t * dx, y: L.a.y + t * dy };
      const dist = Math.hypot(A.c.cx - T.x, A.c.cy - T.y);
      const cur = lineEnd === "a" ? L.a : L.b;
      if (Math.hypot(T.x - cur.x, T.y - cur.y) > maxMove || Math.abs(dist - A.c.r) > 0.02 * size) return; // not a tangent join: leave it alone
      if (lineEnd === "a") L.a = T; else L.b = T;
      if (arcEnd === "s") A.s = T; else A.e = T;
    };
    const closedLoop = o.closed && runs.length > 1;
    for (let i = 0; i < geo.length; i++) {
      const next = i + 1 < geo.length ? i + 1 : closedLoop ? 0 : -1;
      if (next < 0) continue;
      join(i, next, "b", "s");
      join(next, i, "a", "e");
    }

    // 3. Emit the path.
    const d: string[] = [];
    let started = false;
    const to = (p: Pt) => { d.push(`${started ? "L" : "M"}${n(p.x)} ${n(p.y)}`); started = true; };
    let wholeCircle = false;
    for (const g of geo) {
      if (g.k === "circle") {
        const c = g.c;
        d.push(`M${n(c.cx + c.r)} ${n(c.cy)}A${n(c.r)} ${n(c.r)} 0 1 1 ${n(c.cx - c.r)} ${n(c.cy)}A${n(c.r)} ${n(c.r)} 0 1 1 ${n(c.cx + c.r)} ${n(c.cy)}Z`);
        wholeCircle = true;
      } else if (g.k === "arc") {
        const { c } = g;
        const onCircle = (p: Pt): Pt => { const dx = p.x - c.cx, dy = p.y - c.cy, l = Math.hypot(dx, dy) || 1; return { x: c.cx + (dx / l) * c.r, y: c.cy + (dy / l) * c.r }; };
        const S = g.moved ? onCircle(g.s) : g.s, E = g.moved ? onCircle(g.e) : g.e;
        // The "large arc" flag comes from the sweep between the end points about the centre, not from the fit's span.
        const aS = Math.atan2(S.y - c.cy, S.x - c.cx), aE = Math.atan2(E.y - c.cy, E.x - c.cx);
        let sweepAngle = (g.sweep ? aE - aS : aS - aE) % (Math.PI * 2);
        if (sweepAngle < 0) sweepAngle += Math.PI * 2;
        // Near a half circle the two possible arcs differ visibly; a radius of exactly half the chord leaves only one.
        const half = Math.hypot(E.x - S.x, E.y - S.y) / 2;
        const nearHalf = Math.abs(sweepAngle - Math.PI) < (15 * Math.PI) / 180 && Math.abs(c.r - half) <= 0.03 * size;
        const rOut = nearHalf ? half : c.r;
        to(S);
        d.push(`A${n(rOut)} ${n(rOut)} 0 ${!nearHalf && sweepAngle > Math.PI ? 1 : 0} ${g.sweep} ${n(E.x)} ${n(E.y)}`);
      } else if (g.k === "line") {
        to(g.a);
        to(g.b);
      } else {
        g.pts.forEach(to);
      }
    }
    if (o.closed && !wholeCircle) d.push("Z");
    return d.join("");
  });

  return { changes, paths };
}
