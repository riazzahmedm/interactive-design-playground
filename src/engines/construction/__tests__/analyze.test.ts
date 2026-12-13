import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { blob, circlePts, closed, roundedRect, square } from "./helpers";
import type { Outline } from "../types";

const twoRings = () => [closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105))];

describe("analyze", () => {
  it("reports two equal rings with their symmetry", () => {
    const c = analyze(twoRings());
    const circles = c.findings.filter((f) => f.kind === "circle");
    expect(circles).toHaveLength(2);
    expect(circles.every((f) => f.value.includes("105"))).toBe(true);
    expect(c.findings.some((f) => f.kind === "equal-radius")).toBe(true);
    const axes = c.findings.filter((f) => f.kind === "mirror-axis");
    expect(axes.map((f) => f.label)).toEqual(["Mirror axis, vertical", "Mirror axis, horizontal"]);
  });
  it("finds nothing circular or symmetric in a blob, and says so", () => {
    const c = analyze([blob()]);
    expect(c.findings.filter((f) => ["circle", "arc", "mirror-axis", "rotational"].includes(f.kind))).toHaveLength(0);
    expect(c.notes.join(" ")).toMatch(/within tolerance/i);
  });
  it("reports nothing at all for a free-form blob, not even a coincidental bounds ratio", () => {
    const c = analyze([blob()]);
    expect(c.findings).toEqual([]);
  });
  it("does not report a bounds ratio for a free-form mark whose box happens to be 4:5", () => {
    const b = blob();
    const xs = b.points.map((p) => p.x), ys = b.points.map((p) => p.y);
    const k = (0.8 * (Math.max(...ys) - Math.min(...ys))) / (Math.max(...xs) - Math.min(...xs));
    const squashed = { ...b, points: b.points.map((p) => ({ x: p.x * k, y: p.y })) };
    expect(analyze([squashed]).findings).toEqual([]);
  });
  it("does not claim n-fold rotation for concentric rings, which are symmetric at every angle", () => {
    const c = analyze([closed(circlePts(100, 100, 70)), closed(circlePts(100, 100, 30))]);
    expect(c.findings.some((f) => f.kind === "rotational")).toBe(false);
    expect(c.findings.some((f) => f.kind === "concentric")).toBe(true);
  });
  it("does not claim a base unit from only two distinct sizes", () => {
    const c = analyze([closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105)), closed(circlePts(320, 260, 26))]);
    expect(c.findings.some((f) => f.kind === "unit")).toBe(false);
  });
  it("says there is nothing to measure for empty input", () => {
    const c = analyze([]);
    expect(c.findings).toEqual([]);
    expect(c.notes).toContain("Nothing to measure");
  });
  it("lists the four sides of a square as lines and names its 1:1 bounds", () => {
    const c = analyze([square(10, 10, 80)]);
    expect(c.findings.filter((f) => f.kind === "line")).toHaveLength(4);
    expect(c.findings.find((f) => f.kind === "ratio")!.value).toBe("1:1");
  });
  it("describes a rounded rectangle's corners as arcs of equal radius", () => {
    const c = analyze([roundedRect(10, 10, 100, 60, 10)]);
    expect(c.findings.filter((f) => f.kind === "arc")).toHaveLength(4);
    expect(c.findings.some((f) => f.kind === "equal-radius")).toBe(true);
  });
  it("never reports a deviation worse than its tolerance", () => {
    for (const f of analyze(twoRings()).findings) expect(f.deviation).toBeLessThanOrEqual(0.01);
  });

  it("does not call a 6%-elliptical outline a circle", () => {
    const ell: Outline = { closed: true, points: Array.from({ length: 360 }, (_, i) => { const a = (i / 360) * Math.PI * 2; return { x: 200 + 106 * Math.cos(a), y: 200 + 100 * Math.sin(a) }; }) };
    expect(analyze([ell]).findings.filter((f) => f.kind === "circle")).toHaveLength(0);
  });
  it("does not call a 16-sided polygon a circle", () => {
    const v = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return { x: 200 + 100 * Math.cos(a), y: 200 + 100 * Math.sin(a) }; });
    const poly: Outline = { closed: true, points: v.flatMap((a, i) => { const b = v[(i + 1) % 16]; return Array.from({ length: 20 }, (_, t) => ({ x: a.x + ((b.x - a.x) * t) / 20, y: a.y + ((b.y - a.y) * t) / 20 })); }) };
    expect(analyze([poly]).findings.filter((f) => f.kind === "circle")).toHaveLength(0);
  });
  it("does not sum two overlapping copies of one 150-degree arc into a full circle", () => {
    const arc = (): Outline => ({ closed: false, points: Array.from({ length: 150 }, (_, i) => { const a = (i / 149) * (150 * Math.PI) / 180; return { x: 100 + 80 * Math.cos(a), y: 100 + 80 * Math.sin(a) }; }) });
    const c = analyze([arc(), arc()]);
    expect(c.findings.filter((f) => f.kind === "circle")).toHaveLength(0);
    expect(c.findings.filter((f) => f.kind === "arc")).toHaveLength(1);
  });
  it("needs four distinct sizes before claiming a base unit", () => {
    const sq = [square(0, 0, 24), square(100, 0, 48), square(300, 0, 72)];
    expect(analyze(sq).findings.some((f) => f.kind === "unit")).toBe(false);
  });
});
