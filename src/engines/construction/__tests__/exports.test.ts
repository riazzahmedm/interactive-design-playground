import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { constructionSvg, refinedSvg } from "../exports";
import { circlePts, closed } from "./helpers";

const c = analyze([closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105))]);
const art = { viewBox: { x: 0, y: 0, w: 640, h: 520 }, inner: '<circle cx="260" cy="260" r="105"/>' };

describe("standalone exports", () => {
  it("constructionSvg keeps the artwork's viewBox, draws the overlay, and has no theme variables", () => {
    const s = constructionSvg(c, art);
    expect(s).toContain('viewBox="0 0 640 520"');
    expect(s).toContain("<circle");
    expect(s).not.toMatch(/var\(--/);
  });
  it("refinedSvg draws one hairline path per outline, from the refined data", () => {
    const s = refinedSvg(art, ["M0 0L1 1Z", "M2 2L3 3Z"], 400);
    expect((s.match(/<path /g) ?? []).length).toBe(2);
    expect(s).toContain('viewBox="0 0 640 520"');
    expect(s).toContain("M0 0L1 1Z");
    expect(s).not.toMatch(/var\(--/);
  });
});
