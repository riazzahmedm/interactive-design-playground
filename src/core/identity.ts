import { Matrix } from "./types";

let counter = 0;

export function generateId(): string {
  counter++;
  return `node_${Date.now()}_${counter}_${Math.random().toString(36).slice(2, 8)}`;
}

export const IDENTITY_MATRIX: Matrix = [1, 0, 0, 1, 0, 0];

export function createTranslation(x: number, y: number): Matrix {
  return [1, 0, 0, 1, x, y];
}

export function multiplyMatrices(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

export function createRotation(angleRad: number): Matrix {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [c, s, -s, c, 0, 0];
}

export function createScale(sx: number, sy: number): Matrix {
  return [sx, 0, 0, sy, 0, 0];
}

/** Builds a matrix for translate(x,y) · rotate(angleDeg) · scale(sx,sy), in that order. */
export function composeTransform(
  x: number,
  y: number,
  angleDeg: number,
  sx: number,
  sy: number
): Matrix {
  const rad = (angleDeg * Math.PI) / 180;
  const t = multiplyMatrices(createTranslation(x, y), createRotation(rad));
  return multiplyMatrices(t, createScale(sx, sy));
}

/** Inverse of composeTransform — assumes the matrix has no independent skew. */
export function decomposeTransform(m: Matrix): {
  x: number;
  y: number;
  angleDeg: number;
  sx: number;
  sy: number;
} {
  const [a, b, c, d, e, f] = m;
  const sx = Math.hypot(a, b);
  const det = a * d - b * c;
  const sy = sx !== 0 ? det / sx : 0;
  const angleDeg = (Math.atan2(b, a) * 180) / Math.PI;
  return { x: e, y: f, angleDeg, sx, sy };
}

/** Seeded PRNG (mulberry32) for reproducible variations */
export function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
