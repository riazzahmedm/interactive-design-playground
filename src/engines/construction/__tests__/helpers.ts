import type { Outline, Pt } from "../types";

/** Points every ~1 unit along a circle. */
export function circlePts(cx: number, cy: number, r: number, step = 1, a0 = 0, a1 = Math.PI * 2): Pt[] {
  const n = Math.max(8, Math.round((r * (a1 - a0)) / step));
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return out;
}

export function closed(points: Pt[]): Outline {
  return { points, closed: true };
}

export function lerpPts(a: Pt, b: Pt, step = 1): Pt[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.round(len / step));
  return Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
}

/** Rounded rectangle outline, x,y = top-left, dense points, clockwise. */
export function roundedRect(x: number, y: number, w: number, h: number, r: number): Outline {
  const P = Math.PI;
  const pts: Pt[] = [
    ...lerpPts({ x: x + r, y }, { x: x + w - r, y }),
    ...circlePts(x + w - r, y + r, r, 1, -P / 2, 0),
    ...lerpPts({ x: x + w, y: y + r }, { x: x + w, y: y + h - r }),
    ...circlePts(x + w - r, y + h - r, r, 1, 0, P / 2),
    ...lerpPts({ x: x + w - r, y: y + h }, { x: x + r, y: y + h }),
    ...circlePts(x + r, y + h - r, r, 1, P / 2, P),
    ...lerpPts({ x, y: y + h - r }, { x, y: y + r }),
    ...circlePts(x + r, y + r, r, 1, P, (3 * P) / 2),
  ];
  return closed(pts);
}

export function square(x: number, y: number, s: number): Outline {
  return closed([
    ...lerpPts({ x, y }, { x: x + s, y }),
    ...lerpPts({ x: x + s, y }, { x: x + s, y: y + s }),
    ...lerpPts({ x: x + s, y: y + s }, { x, y: y + s }),
    ...lerpPts({ x, y: y + s }, { x, y }),
  ]);
}

/** Smooth irregular blob: radius 40 plus three fixed harmonics. Has no circular arcs. */
export function blob(cx = 100, cy = 100, phase = 0, scale = 1): Outline {
  const pts: Pt[] = [];
  const n = 360;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = scale * (40 + 10 * Math.sin(2 * a + 0.4 + phase) + 8 * Math.sin(3 * a + 1 + phase * 2) + 5 * Math.sin(5 * a + 2 + phase * 3));
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return closed(pts);
}
