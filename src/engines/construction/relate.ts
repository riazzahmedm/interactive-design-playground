import type { Circle, Outline, Pt } from "./types";

/** Groups circles that share a centre (concentric) or a radius (equal-radius), within tol × size. */
export function groupCircles(cs: Circle[], size: number, tol = 0.006): { concentric: Circle[][]; equalRadius: Circle[][] } {
  const eps = tol * size;
  const cluster = (same: (a: Circle, b: Circle) => boolean) => {
    const groups: Circle[][] = [];
    for (const c of cs) {
      const g = groups.find((grp) => same(grp[0], c));
      if (g) g.push(c); else groups.push([c]);
    }
    return groups.filter((g) => g.length > 1);
  };
  const concentric = cluster((a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy) <= eps && Math.abs(a.r - b.r) > eps);
  const equalRadius = cluster((a, b) => Math.abs(a.r - b.r) <= eps && Math.hypot(a.cx - b.cx, a.cy - b.cy) > eps);
  return { concentric, equalRadius };
}

function allPoints(outlines: Outline[], cap = 3000): Pt[] {
  const pts = outlines.flatMap((o) => o.points);
  if (pts.length <= cap) return pts;
  const step = pts.length / cap;
  return Array.from({ length: cap }, (_, i) => pts[Math.floor(i * step)]);
}

function sample(pts: Pt[], cap = 400): Pt[] {
  if (pts.length <= cap) return pts;
  const step = pts.length / cap;
  return Array.from({ length: cap }, (_, i) => pts[Math.floor(i * step)]);
}

function bboxOf(pts: Pt[]) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

/** RMS distance from each transformed point to its nearest original point (a symmetric-ish Chamfer score). */
function chamfer(a: Pt[], b: Pt[]): number {
  let e = 0;
  for (const p of a) {
    let best = Infinity;
    for (const q of b) {
      const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
      if (d < best) best = d;
    }
    e += best;
  }
  return Math.sqrt(e / a.length);
}

/**
 * Every mirror axis through the bounding-box centre at 90, 0, 45 or 135 degrees that the artwork honours (two equal rings have both 90 and 0).
 * `angle` is the axis direction in degrees; `offset` is the signed distance of the axis from the origin along the normal (-sin a, cos a): a vertical axis at x = 320 has offset -320.
 */
export function mirrorAxes(outlines: Outline[], size: number, tol = 0.006): { angle: number; offset: number; deviation: number }[] {
  const pts = allPoints(outlines);
  if (pts.length < 8) return [];
  const { cx, cy } = bboxOf(pts);
  const found: { angle: number; offset: number; deviation: number }[] = [];
  for (const angle of [90, 0, 45, 135]) {
    const th = (angle * Math.PI) / 180;
    const c = Math.cos(2 * th), s = Math.sin(2 * th);
    const reflect = (p: Pt) => {
      const dx = p.x - cx, dy = p.y - cy;
      return { x: cx + dx * c + dy * s, y: cy + dx * s - dy * c };
    };
    const deviation = (chamfer(sample(pts).map(reflect), pts) + chamfer(sample(pts), pts.map(reflect))) / 2 / size;
    if (deviation <= tol) found.push({ angle, offset: -Math.sin(th) * cx + Math.cos(th) * cy, deviation });
  }
  return found;
}

/**
 * Highest n in 2..12 such that rotating by 360/n maps the artwork onto itself. The centre is tried at the
 * bounding-box centre and at the centroid of the outline points (odd orders such as 3 or 5 are not centred on the box).
 */
export function rotationalOrder(outlines: Outline[], size: number, tol = 0.006): { n: number; deviation: number } | null {
  const pts = allPoints(outlines);
  if (pts.length < 8) return null;
  const box = bboxOf(pts);
  const centroid = { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
  let best: { n: number; deviation: number } | null = null;
  for (const centre of [{ x: box.cx, y: box.cy }, centroid]) {
    for (let n = 2; n <= 12; n++) {
      const th = (Math.PI * 2) / n;
      const c = Math.cos(th), s = Math.sin(th);
      const rot = (p: Pt) => ({ x: centre.x + (p.x - centre.x) * c - (p.y - centre.y) * s, y: centre.y + (p.x - centre.x) * s + (p.y - centre.y) * c });
      const deviation = (chamfer(sample(pts).map(rot), pts) + chamfer(sample(pts), pts.map(rot))) / 2 / size;
      if (deviation <= tol && (!best || n > best.n || (n === best.n && deviation < best.deviation))) best = { n, deviation };
    }
  }
  return best;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const RATIOS: { name: string; v: number }[] = [
  { name: "1:1", v: 1 },
  { name: "1:2", v: 2 },
  { name: "2:3", v: 3 / 2 },
  { name: "3:4", v: 4 / 3 },
  { name: "4:5", v: 5 / 4 },
  { name: "1:√2", v: Math.SQRT2 },
  { name: "1:φ", v: PHI },
];

/** Names the common ratio w:h is closest to — only if it is within `tol` (relative). Otherwise null: no ratio is invented. */
export function nearestRatio(w: number, h: number, tol = 0.005): { name: string; deviation: number } | null {
  if (w <= 0 || h <= 0) return null;
  const r = Math.max(w, h) / Math.min(w, h);
  let best: { name: string; deviation: number } | null = null;
  for (const c of RATIOS) {
    const deviation = Math.abs(r - c.v) / c.v;
    if (deviation <= tol && (!best || deviation < best.deviation)) best = { name: c.name, deviation };
  }
  return best;
}

/** Largest unit u such that every value is an integer multiple of u (within tol × size). Needs >= 3 values. */
export function baseUnit(values: number[], size: number, tol = 0.006): { unit: number; deviation: number } | null {
  const vs = values.filter((v) => v > 0);
  if (vs.length < 3) return null;
  const smallest = Math.min(...vs);
  for (const k of [1, 2, 3, 4]) {
    const unit = smallest / k;
    if (unit < 0.03 * size) continue;
    const worst = Math.max(...vs.map((v) => Math.abs(v - Math.round(v / unit) * unit)));
    if (worst <= tol * size) return { unit, deviation: worst / size };
  }
  return null;
}
