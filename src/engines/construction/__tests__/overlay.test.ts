import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { overlayMarkup } from "../overlay";
import { circlePts, closed } from "./helpers";

const rings = () => analyze([closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105))]);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe("overlayMarkup", () => {
  it("draws one group per circle and per mirror axis", () => {
    const m = overlayMarkup(rings());
    expect(count(m, /data-id="circle-\d+"/g)).toBe(2);
    expect(count(m, /data-id="axis-\d+"/g)).toBe(2);
    expect(m).toContain("<circle");
    expect(m).toContain("<line");
  });
  it("labels circles with their radius", () => {
    expect(overlayMarkup(rings())).toContain("r 105");
  });
  it("omits hidden findings", () => {
    const c = rings();
    const m = overlayMarkup(c, { hidden: new Set(["circle-0", "axis-90"]) });
    expect(m).not.toContain('data-id="circle-0"');
    expect(m).not.toContain('data-id="axis-90"');
    expect(m).toContain('data-id="circle-1"');
  });
  it("returns an empty string when there is nothing to draw", () => {
    expect(overlayMarkup(analyze([]))).toBe("");
  });
  it("styles with theme tokens only (no hard-coded colours)", () => {
    expect(overlayMarkup(rings())).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
  it("scales line weight and labels with the mark, so a 24-unit icon gets hairlines, not thick bars", () => {
    const icon = analyze([closed(circlePts(12, 12, 9)), closed(circlePts(12, 12, 3))]);
    const m = overlayMarkup(icon);
    const widths = Array.from(m.matchAll(/stroke-width:([\d.]+)/g)).map((x) => parseFloat(x[1]));
    const fonts = Array.from(m.matchAll(/font-size="([\d.]+)"/g)).map((x) => parseFloat(x[1]));
    expect(Math.max(...widths)).toBeLessThan(icon.size * 0.012);
    expect(Math.max(...fonts)).toBeLessThan(icon.size * 0.06);
  });
});
