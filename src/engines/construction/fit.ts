import type { Circle, Outline, Pt, Run } from "./types";

/** Algebraic least-squares circle fit (Kåsa) on mean-centred data. Null if < 3 points or (near) collinear. */
export function fitCircle(pts: Pt[]): { circle: Circle; rms: number } | null {
  const n = pts.length;
  if (n < 3) return null;
  let mx = 0, my = 0;
  for (const p of pts) { mx += p.x; my += p.y; }
  mx /= n; my /= n;
  let suu = 0, suv = 0, svv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const p of pts) {
    const u = p.x - mx, v = p.y - my;
    suu += u * u; suv += u * v; svv += v * v;
    suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-9 * (suu + svv) * (suu + svv) || det === 0) return null;
  const b1 = 0.5 * (suuu + suvv), b2 = 0.5 * (svvv + svuu);
  const uc = (b1 * svv - b2 * suv) / det;
  const vc = (b2 * suu - b1 * suv) / det;
  const cx = uc + mx, cy = vc + my;
  const r = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
  if (!Number.isFinite(r)) return null;
  let e = 0;
  for (const p of pts) e += (Math.hypot(p.x - cx, p.y - cy) - r) ** 2;
  return { circle: { cx, cy, r }, rms: Math.sqrt(e / n) };
}

/** Total least-squares line. `angle` in radians; `maxDev` is the largest perpendicular distance. */
export function fitLine(pts: Pt[]): { rms: number; maxDev: number; angle: number } {
  const n = pts.length;
  let mx = 0, my = 0;
  for (const p of pts) { mx += p.x; my += p.y; }
  mx /= n; my /= n;
  let sxx = 0, sxy = 0, syy = 0;
  for (const p of pts) {
    const u = p.x - mx, v = p.y - my;
    sxx += u * u; sxy += u * v; syy += v * v;
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const nx = -Math.sin(angle), ny = Math.cos(angle);
  let e = 0, maxDev = 0;
  for (const p of pts) {
    const d = Math.abs((p.x - mx) * nx + (p.y - my) * ny);
    e += d * d;
    if (d > maxDev) maxDev = d;
  }
  return { rms: Math.sqrt(e / n), maxDev, angle };
}

export interface Tolerances {
  /** arc rms, fraction of mark size */
  arc: number;
  /** line max perpendicular deviation, fraction of mark size */
  line: number;
  /** arc rms relative to the arc's own length: separates a true arc from a smooth curve that merely looks round over a short window */
  arcRel: number;
  /** same idea for lines: rms relative to the line's length */
  lineRel: number;
  /** a closed outline that wraps a fitted circle with at most this radial error (fraction of r) is reported as one circle, deviation included */
  wholeCircle: number;
  /** minimum angular span (degrees) for a stretch to count as an arc */
  minArcSpan: number;
}
export const DEFAULT_TOL: Tolerances = { arc: 0.004, arcRel: 0.0008, lineRel: 0.0008, wholeCircle: 0.0115, line: 0.003, minArcSpan: 45 };

const MIN_PTS = 6;

/** Angular coverage (degrees) of `pts` around `c`, following the path. */
export function arcSpan(pts: Pt[], c: Circle): number {
  let total = 0;
  let prev = Math.atan2(pts[0].y - c.cy, pts[0].x - c.cx);
  for (let i = 1; i < pts.length; i++) {
    const a = Math.atan2(pts[i].y - c.cy, pts[i].x - c.cx);
    let d = a - prev;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    total += d;
    prev = a;
  }
  return Math.abs((total * 180) / Math.PI);
}

function arcOk(pts: Pt[], size: number, tol: Tolerances) {
  const f = fitCircle(pts);
  if (!f) return null;
  if (f.circle.r > size * 8) return null; // effectively straight
  if (f.rms > tol.arc * size) return null;
  const arcLen = f.circle.r * ((arcSpan(pts, f.circle) * Math.PI) / 180);
  if (f.rms > tol.arcRel * arcLen) return null;
  return f;
}
function lineOk(pts: Pt[], size: number, tol: Tolerances) {
  const f = fitLine(pts);
  const len = Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y);
  return f.maxDev <= tol.line * size && f.rms <= tol.lineRel * len;
}

/** Longest end index e (>= s+MIN_PTS-1) such that pts[s..e] is accepted by `ok`; -1 if even the minimum window fails. */
function grow(pts: Pt[], s: number, ok: (w: Pt[]) => boolean): number {
  let e = s + MIN_PTS - 1;
  if (e >= pts.length || !ok(pts.slice(s, e + 1))) return -1;
  while (e + 1 < pts.length && ok(pts.slice(s, e + 2))) e++;
  return e;
}

/**
 * Splits an outline into lines, circular arcs and free stretches.
 * Tolerances are fractions of `size` (the mark's bounding-box diagonal).
 * A stretch only counts as an arc if it sweeps at least `minArcSpan` degrees:
 * any smooth curve looks like a circle over a short enough window.
 */
export function classifyRuns(o: Outline, size: number, tol: Partial<Tolerances> = {}): Run[] {
  const t = { ...DEFAULT_TOL, ...tol };
  const pts = o.closed ? [...o.points, o.points[0]] : o.points;
  const n = pts.length;
  const runs: Run[] = [];

  // A closed outline that is one slightly imperfect circle: report it whole, with its error.
  if (o.closed && o.points.length >= 12) {
    const whole = fitCircle(o.points);
    if (whole) {
      const worst = Math.max(...o.points.map((p) => Math.abs(Math.hypot(p.x - whole.circle.cx, p.y - whole.circle.cy) - whole.circle.r)));
      if (worst / whole.circle.r <= t.wholeCircle) {
        return [{ kind: "arc", from: 0, to: o.points.length - 1, circle: whole.circle, rms: whole.rms, span: 360 }];
      }
    }
  }
  let i = 0;
  let freeFrom = -1;
  const flushFree = (to: number) => {
    if (freeFrom >= 0) { runs.push({ kind: "free", from: freeFrom, to }); freeFrom = -1; }
  };

  while (i < n - 1) {
    const eLine = grow(pts, i, (w) => lineOk(w, size, t));
    const eArc = grow(pts, i, (w) => !!arcOk(w, size, t));
    let chosen: Run | null = null;
    if (eLine >= 0 && eLine >= eArc) {
      const w = pts.slice(i, eLine + 1);
      chosen = { kind: "line", from: i, to: eLine, rms: fitLine(w).rms };
    } else if (eArc >= 0) {
      const w = pts.slice(i, eArc + 1);
      const f = arcOk(w, size, t)!;
      const span = arcSpan(w, f.circle);
      if (span >= t.minArcSpan) chosen = { kind: "arc", from: i, to: eArc, circle: f.circle, rms: f.rms, span };
    }
    if (chosen) {
      flushFree(i);
      runs.push(chosen);
      i = chosen.to;
    } else {
      if (freeFrom < 0) freeFrom = i;
      i++;
    }
  }
  flushFree(n - 1);

  // Closed outlines: join a run that straddles the start (same primitive at both ends).
  if (o.closed && runs.length > 1) {
    const a = runs[runs.length - 1], b = runs[0];
    if (a.kind === "arc" && b.kind === "arc") {
      const joined = [...pts.slice(a.from, n), ...pts.slice(1, b.to + 1)];
      const f = arcOk(joined, size, t);
      if (f) {
        runs.splice(runs.length - 1, 1);
        runs[0] = { kind: "arc", from: a.from, to: b.to, circle: f.circle, rms: f.rms, span: arcSpan(joined, f.circle) };
      }
    } else if (a.kind === "line" && b.kind === "line") {
      const joined = [...pts.slice(a.from, n), ...pts.slice(1, b.to + 1)];
      if (lineOk(joined, size, t)) {
        runs.splice(runs.length - 1, 1);
        runs[0] = { kind: "line", from: a.from, to: b.to, rms: fitLine(joined).rms };
      }
    }
  }
  return demoteUnsupported(runs, pts, size, o.closed);
}

/**
 * Any smooth curve contains stretches that look like short arcs or lines. A stretch is only kept
 * as evidence if it is substantial (an arc sweeping >= 120 degrees, a line >= 20% of the mark)
 * or it joins directly onto a run that is. This is what stops a hand-drawn blob from "finding" circles.
 */
function demoteUnsupported(runs: Run[], pts: Pt[], size: number, closed: boolean): Run[] {
  const len = (r: Run) => Math.hypot(pts[r.to].x - pts[r.from].x, pts[r.to].y - pts[r.from].y);
  const strong = runs.map((r) => (r.kind === "arc" ? r.span >= 120 : r.kind === "line" ? len(r) >= 0.2 * size : false));
  const ok = [...strong];
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < runs.length; i++) {
      if (ok[i] || runs[i].kind === "free") continue;
      const prev = i > 0 ? i - 1 : closed ? runs.length - 1 : -1;
      const next = i < runs.length - 1 ? i + 1 : closed ? 0 : -1;
      if ((prev >= 0 && ok[prev] && runs[prev].kind !== "free") || (next >= 0 && ok[next] && runs[next].kind !== "free")) {
        ok[i] = true;
        changed = true;
      }
    }
  }
  const out: Run[] = [];
  runs.forEach((r, i) => {
    const run: Run = ok[i] || r.kind === "free" ? r : { kind: "free", from: r.from, to: r.to };
    const last = out[out.length - 1];
    if (run.kind === "free" && last && last.kind === "free") out[out.length - 1] = { kind: "free", from: last.from, to: run.to };
    else out.push(run);
  });
  return out;
}
