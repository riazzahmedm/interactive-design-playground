import { describe, expect, it } from "vitest";
import { classifyRuns, fitCircle, fitLine } from "../fit";
import { blob, circlePts, closed, lerpPts, roundedRect, square } from "./helpers";

const diag = (o: { points: { x: number; y: number }[] }) => {
  const xs = o.points.map((p) => p.x), ys = o.points.map((p) => p.y);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

describe("fitCircle", () => {
  it("recovers a sampled circle", () => {
    const f = fitCircle(circlePts(100, 50, 40, 0.5))!;
    expect(f.circle.cx).toBeCloseTo(100, 6);
    expect(f.circle.cy).toBeCloseTo(50, 6);
    expect(f.circle.r).toBeCloseTo(40, 6);
    expect(f.rms).toBeLessThan(1e-6);
  });
  it("returns null for collinear points", () => {
    expect(fitCircle(lerpPts({ x: 0, y: 0 }, { x: 50, y: 50 }))).toBeNull();
  });
});

describe("fitLine", () => {
  it("fits y = 2x + 1 with ~zero error", () => {
    const pts = Array.from({ length: 20 }, (_, i) => ({ x: i, y: 2 * i + 1 }));
    const f = fitLine(pts);
    expect(f.rms).toBeLessThan(1e-9);
    expect(f.maxDev).toBeLessThan(1e-9);
    expect(Math.tan(f.angle)).toBeCloseTo(2, 6);
  });
});

describe("classifyRuns", () => {
  it("explains a full circle as one arc spanning 360 degrees", () => {
    const o = closed(circlePts(100, 100, 40));
    const runs = classifyRuns(o, diag(o));
    const arcs = runs.filter((r) => r.kind === "arc");
    expect(runs.length).toBe(1);
    expect(arcs).toHaveLength(1);
    const a = arcs[0] as Extract<(typeof runs)[number], { kind: "arc" }>;
    expect(a.circle.r).toBeCloseTo(40, 3);
    expect(a.span).toBeGreaterThan(355);
  });
  it("explains a square as four lines and no arcs", () => {
    const o = square(10, 10, 80);
    const runs = classifyRuns(o, diag(o));
    expect(runs.filter((r) => r.kind === "line")).toHaveLength(4);
    expect(runs.filter((r) => r.kind === "arc")).toHaveLength(0);
  });
  it("explains a rounded rectangle as four lines and four equal arcs", () => {
    const o = roundedRect(10, 10, 100, 60, 10);
    const runs = classifyRuns(o, diag(o));
    const arcs = runs.filter((r) => r.kind === "arc") as Extract<(typeof runs)[number], { kind: "arc" }>[];
    expect(runs.filter((r) => r.kind === "line")).toHaveLength(4);
    expect(arcs).toHaveLength(4);
    for (const a of arcs) expect(Math.abs(a.circle.r - 10) / 10).toBeLessThan(0.01);
  });
  it("finds no arcs in an irregular blob", () => {
    const o = blob();
    const runs = classifyRuns(o, diag(o));
    expect(runs.filter((r) => r.kind === "arc")).toHaveLength(0);
    expect(runs.filter((r) => r.kind === "line")).toHaveLength(0);
  });
  it("finds no arcs or lines in several other blobs", () => {
    for (const [phase, scale] of [[0.7, 1], [1.9, 2.5], [3.1, 0.6], [4.4, 1.3]] as const) {
      const o = blob(100, 100, phase, scale);
      const runs = classifyRuns(o, diag(o));
      expect(runs.filter((r) => r.kind !== "free")).toHaveLength(0);
    }
  });
  it("still sees a slightly elliptical circle (2%) as one arc with non-zero error", () => {
    const pts = circlePts(100, 100, 40).map((p) => ({ x: 100 + (p.x - 100) * 1.02, y: p.y }));
    const o = closed(pts);
    const arcs = classifyRuns(o, diag(o)).filter((r) => r.kind === "arc") as Extract<ReturnType<typeof classifyRuns>[number], { kind: "arc" }>[];
    expect(arcs).toHaveLength(1);
    expect(arcs[0].rms).toBeGreaterThan(0);
  });
});
