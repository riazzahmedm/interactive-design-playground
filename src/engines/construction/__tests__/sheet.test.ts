import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { overlayMarkup } from "../overlay";
import { sheetMarkup } from "../sheet";
import { circlePts, closed } from "./helpers";

const c = () => analyze([closed(circlePts(260, 260, 105)), closed(circlePts(380, 260, 105))]);
const art = { viewBox: { x: 0, y: 0, w: 640, h: 520 }, inner: '<circle cx="260" cy="260" r="105" fill="none" stroke="#000" stroke-width="30"/>' };
const meta = { designer: "Rob Janoff", client: "Apple Inc", year: "1977", notes: "Built from two equal circles." };

describe("overlayMarkup options", () => {
  it("uses a concrete colour and solid lines when asked, with no theme variables", () => {
    const m = overlayMarkup(c(), { color: "#111", solid: true, weight: 0.5 });
    expect(m).toContain("#111");
    expect(m).not.toContain("var(--c-accent)");
    expect(m).not.toContain("stroke-dasharray:");
  });
});

describe("sheetMarkup", () => {
  it("is a standalone page with the title strip", () => {
    const s = sheetMarkup(c(), art, meta);
    expect(s.startsWith("<svg")).toBe(true);
    expect(s).toContain('viewBox="0 0 1000 1200"');
    for (const t of ["Rob Janoff", "Apple Inc", "1977"]) expect(s).toContain(t);
    expect(s).not.toMatch(/var\(--/);
  });
  it("draws the circles, the bounding box and the notes", () => {
    const s = sheetMarkup(c(), art, meta);
    expect((s.match(/<circle/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(s).toContain("<rect");
    expect(s).toContain("Built from two equal circles.");
    expect(s).toMatch(/REFERENCE|Reference/);
  });
  it("escapes text so a title cannot inject markup", () => {
    const s = sheetMarkup(c(), art, { ...meta, designer: '<script>alert(1)</script>&"' });
    expect(s).not.toContain("<script>");
    expect(s).toContain("&lt;script&gt;");
  });
  it("wraps long notes onto several lines", () => {
    const s = sheetMarkup(c(), art, { ...meta, notes: "word ".repeat(80) });
    expect((s.match(/<tspan/g) ?? []).length).toBeGreaterThan(2);
  });
  it("still renders for a mark with no findings", () => {
    const s = sheetMarkup(analyze([]), art, meta);
    expect(s.startsWith("<svg")).toBe(true);
  });
  it("clips the drawing to its frame so construction lines cannot cross the title strip or the notes", () => {
    const s = sheetMarkup(c(), art, meta);
    const id = /<clipPath id="([^"]+)"><rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/.exec(s)!;
    expect(id).not.toBeNull();
    expect(s).toContain(`clip-path="url(#${id[1]})"`);
    expect(parseFloat(id[3])).toBeGreaterThan(76 + 24); // starts below the title strip
    expect(parseFloat(id[3]) + parseFloat(id[5])).toBeLessThan(1200 - 120); // ends above the notes
  });
});
