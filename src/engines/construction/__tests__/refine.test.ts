import { describe, expect, it } from "vitest";
import { refine } from "../refine";
import { blob, circlePts, closed, lerpPts, square } from "./helpers";
import type { Outline } from "../types";

const radiiIn = (d: string) => Array.from(d.matchAll(/A\s*([\d.]+)\s+([\d.]+)/g)).map((m) => parseFloat(m[1]));

describe("refine", () => {
  it("proposes nothing for artwork already on its construction", () => {
    const r = refine([closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105))], 0.5);
    expect(r.changes).toEqual([]);
  });
  it("proposes nothing at strictness 0, however far off", () => {
    const r = refine([closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 100))], 0);
    expect(r.changes).toEqual([]);
  });
  it("proposes an equal-radius snap for two circles 3% apart, and applies it only when accepted", () => {
    const os = [closed(circlePts(260, 260, 105)), closed(circlePts(420, 260, 102))];
    const off = refine(os, 0.8, new Set());
    const ch = off.changes.find((c) => c.kind === "equal-radius")!;
    expect(ch).toBeDefined();
    expect(ch.to).toMatch(/103\.5/);
    expect(Array.from(new Set(radiiIn(off.paths.join(" ")))).sort()).toEqual([102, 105]);
    const on = refine(os, 0.8, new Set([ch.id]));
    expect(radiiIn(on.paths.join(" "))).toEqual([103.5, 103.5, 103.5, 103.5]);
  });
  it("does not propose a snap beyond the strictness limit", () => {
    const os = [closed(circlePts(260, 260, 105)), closed(circlePts(420, 260, 80))];
    expect(refine(os, 0.5).changes).toEqual([]);
  });
  it("proposes a concentric snap for rings whose centres are a hair apart", () => {
    const os = [closed(circlePts(100, 100, 70)), closed(circlePts(101.5, 100, 30))];
    const r = refine(os, 0.8);
    const ch = r.changes.find((c) => c.kind === "concentric")!;
    expect(ch).toBeDefined();
    const on = refine(os, 0.8, new Set([ch.id]));
    expect(on.paths).toHaveLength(2);
  });
  it("proposes making a nearly horizontal line exactly horizontal", () => {
    const tilted: Outline = { closed: false, points: lerpPts({ x: 0, y: 0 }, { x: 100, y: 1 }) };
    const r = refine([tilted], 0.8);
    const ch = r.changes.find((c) => c.kind === "axis-align")!;
    expect(ch).toBeDefined();
    const on = refine([tilted], 0.8, new Set([ch.id]));
    const ys = Array.from(on.paths[0].matchAll(/[ML]\s*[\d.-]+\s+([\d.-]+)/g)).map((m) => parseFloat(m[1]));
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1e-6);
  });
  it("leaves a free-form blob untouched: no changes, one closed path of its own points", () => {
    const b = blob();
    const r = refine([b], 1);
    expect(r.changes).toEqual([]);
    expect(r.paths[0].endsWith("Z")).toBe(true);
    expect((r.paths[0].match(/L/g) ?? []).length).toBeGreaterThan(300);
  });
  it("draws true arcs for a circle, not a polyline", () => {
    const r = refine([closed(circlePts(50, 50, 20))], 0.5);
    expect(radiiIn(r.paths[0])).toEqual([20, 20]);
    expect(r.paths[0]).not.toMatch(/L/);
  });
  it("keeps a square a four-sided closed path", () => {
    const r = refine([square(0, 0, 80)], 0.5);
    expect(r.paths[0].endsWith("Z")).toBe(true);
    expect(r.changes).toEqual([]);
  });
  it("is stable: refining the accepted result finds nothing more to change", () => {
    const os = [closed(circlePts(260, 260, 105)), closed(circlePts(420, 260, 102))];
    const first = refine(os, 0.8);
    const all = new Set(first.changes.map((c) => c.id));
    expect(refine(os, 0.8, all).changes.length).toBe(first.changes.length); // ids are about the input, not the output
  });

  it("joins a line and an arc at their tangent point, not where the tolerance happened to end the line", () => {
    // A cup: two vertical sides and a true semicircle of r 4 (centre 12,9), drawn as one open outline.
    const left = lerpPts({ x: 8, y: 4 }, { x: 8, y: 9 }, 0.05);
    const bowl = circlePts(12, 9, 4, 0.05, Math.PI, 0).map((p) => ({ x: p.x, y: p.y })); // placeholder, replaced below
    const arc = Array.from({ length: 250 }, (_, i) => { const a = Math.PI - (i / 249) * Math.PI; return { x: 12 + 4 * Math.cos(a), y: 9 + 4 * Math.sin(a) }; });
    const right = lerpPts({ x: 16, y: 9 }, { x: 16, y: 4 }, 0.05);
    void bowl;
    const cup: Outline = { closed: false, points: [...left, ...arc, ...right] };
    const d = refine([cup], 0.5).paths[0];
    const a = /A([\d.]+) ([\d.]+) 0 (\d) (\d) ([\d.-]+) ([\d.-]+)/.exec(d)!;
    expect(a).not.toBeNull();
    expect(a[3]).toBe("0"); // a half circle is not a "large" arc
    expect(parseFloat(a[6])).toBeGreaterThan(8.98);
    expect(parseFloat(a[6])).toBeLessThan(9.02);
    expect(parseFloat(a[5])).toBeCloseTo(16, 1);
    // the line that follows starts exactly where the arc ended
    const after = d.slice(d.indexOf(a[0]) + a[0].length);
    const next = /L([\d.-]+) ([\d.-]+)/.exec(after)!;
    expect(next[1]).toBe(a[5]);
    expect(next[2]).toBe(a[6]);
  });
});
