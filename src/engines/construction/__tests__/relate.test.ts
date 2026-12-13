import { describe, expect, it } from "vitest";
import { baseUnit, groupCircles, mirrorAxes, nearestRatio, rotationalOrder } from "../relate";
import { blob, circlePts, closed } from "./helpers";

const size = (os: { points: { x: number; y: number }[] }[]) => {
  const all = os.flatMap((o) => o.points);
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};
const twoRings = () => [closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105))];

describe("groupCircles", () => {
  it("finds two equal-radius circles", () => {
    const g = groupCircles([{ cx: 260, cy: 260, r: 105 }, { cx: 380, cy: 260, r: 105 }], 330);
    expect(g.equalRadius).toHaveLength(1);
    expect(g.equalRadius[0]).toHaveLength(2);
    expect(g.concentric).toHaveLength(0);
  });
  it("finds concentric rings", () => {
    const g = groupCircles([{ cx: 100, cy: 100, r: 40 }, { cx: 100, cy: 100, r: 90 }], 260);
    expect(g.concentric).toHaveLength(1);
    expect(g.concentric[0]).toHaveLength(2);
  });
  it("ignores a 5% radius difference", () => {
    const g = groupCircles([{ cx: 260, cy: 260, r: 105 }, { cx: 380, cy: 260, r: 110.25 }], 330);
    expect(g.equalRadius).toHaveLength(0);
  });
});

describe("mirrorAxes", () => {
  it("finds both the vertical and horizontal axis of two equal rings, vertical first", () => {
    const os = twoRings();
    const axes = mirrorAxes(os, size(os));
    expect(axes.map((a) => a.angle)).toEqual([90, 0]);
    expect(axes[0].offset).toBeCloseTo(-320, 0); // normal is (-sin a, cos a), so a vertical axis at x=320 has offset -320
    expect(axes[0].deviation).toBeLessThan(0.002);
  });
  it("finds no axis in an irregular blob", () => {
    const os = [blob()];
    expect(mirrorAxes(os, size(os))).toEqual([]);
  });
});

describe("rotationalOrder", () => {
  it("is 6 for a ring of six equal circles", () => {
    const os = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      return closed(circlePts(200 + 60 * Math.cos(a), 200 + 60 * Math.sin(a), 20));
    });
    expect(rotationalOrder(os, size(os))!.n).toBe(6);
  });
  it("returns null for an irregular blob", () => {
    const os = [blob()];
    expect(rotationalOrder(os, size(os))).toBeNull();
  });
  it.each([3, 5])("finds %i-fold symmetry, whose centre is not the bounding-box centre", (n) => {
    const os = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      return closed(circlePts(200 + 60 * Math.cos(a), 200 + 60 * Math.sin(a), 20));
    });
    expect(rotationalOrder(os, size(os))!.n).toBe(n);
  });
});

describe("nearestRatio", () => {
  it("names 1:1", () => expect(nearestRatio(100, 100)!.name).toBe("1:1"));
  it("names 1:φ", () => expect(nearestRatio(100, 161.8)!.name).toBe("1:φ"));
  it("returns null when no common ratio is close (1:1.37)", () => expect(nearestRatio(100, 137)).toBeNull());
});

describe("baseUnit", () => {
  it("finds 24 for 24, 48, 72, 96", () => expect(baseUnit([24, 48, 72, 96], 200)!.unit).toBe(24));
  it("returns null for values with no shared unit", () => expect(baseUnit([24, 31, 50], 100)).toBeNull());
});
