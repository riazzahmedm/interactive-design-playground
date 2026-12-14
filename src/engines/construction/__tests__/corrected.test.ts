// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { correctedSvg } from "../corrected";

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const svg = (inner: string) => `<svg ${NS} viewBox="0 0 100 100" width="100" height="100">${inner}</svg>`;
const ident = [1, 0, 0, 1, 0, 0] as [number, number, number, number, number, number];
const info = (n: number) => Array.from({ length: n }, () => ({ inverse: ident, scale: 1 }));
const count = (s: string, tag: string) => (s.match(new RegExp(`<${tag}[\\s/>]`, "g")) ?? []).length;

describe("correctedSvg", () => {
  it("returns the artwork untouched when nothing changed", () => {
    const src = svg('<circle cx="30" cy="50" r="20" fill="#f00"/><rect x="60" y="30" width="30" height="40" fill="#00f"/>');
    const out = correctedSvg({ svg: src, shapes: info(2) }, [{ shape: 0 }, { shape: 1 }], ["M0 0Z", "M1 1Z"], ["M0 0Z", "M1 1Z"]);
    expect(count(out, "circle")).toBe(1);
    expect(count(out, "rect")).toBe(1);
    expect(count(out, "path")).toBe(0);
  });
  it("replaces only the shape whose refined path differs, in its own style, and leaves the rest as drawn", () => {
    const src = svg('<circle cx="30" cy="50" r="20" fill="#f00" stroke="#000" stroke-width="2"/><rect x="60" y="30" width="30" height="40" fill="#00f"/>');
    const out = correctedSvg({ svg: src, shapes: info(2) }, [{ shape: 0 }, { shape: 1 }], ["M10 50A21 21 0 1 1 50 50Z", "M1 1Z"], ["M10 50A20 20 0 1 1 50 50Z", "M1 1Z"]);
    expect(count(out, "circle")).toBe(0);
    expect(count(out, "rect")).toBe(1);
    expect(count(out, "path")).toBe(1);
    expect(out).toContain('d="M10 50A21 21 0 1 1 50 50Z"');
    expect(out).toContain('fill="#f00"');
    expect(out).toContain('stroke="#000"');
    expect(out).not.toMatch(/\scx=|\sr="/); // geometry attributes of the old element are gone
  });
  it("puts the refined path back into the element's own coordinate space with its inverse matrix", () => {
    const src = svg('<g transform="translate(10 0)"><circle cx="30" cy="50" r="20"/></g>');
    const out = correctedSvg({ svg: src, shapes: [{ inverse: [1, 0, 0, 1, -10, 0], scale: 1 }] }, [{ shape: 0 }], ["M0 0Z"], ["M9 9Z"]);
    expect(out).toContain('transform="matrix(1 0 0 1 -10 0)"');
  });
  it("keeps the stroke's real thickness when the element sat under a scale", () => {
    const src = svg('<g transform="scale(2)"><circle cx="10" cy="10" r="5" fill="none" stroke="#000" stroke-width="1.5"/></g>');
    const out = correctedSvg({ svg: src, shapes: [{ inverse: [0.5, 0, 0, 0.5, 0, 0], scale: 2 }] }, [{ shape: 0 }], ["M0 0Z"], ["M9 9Z"]);
    expect(out).toMatch(/stroke-width:\s*3(\.0+)?\b/);
  });
  it("writes one path with every subpath of a shape that had several (a ring keeps its hole)", () => {
    const src = svg('<path d="M0 0H10V10H0ZM2 2H8V8H2Z" fill="#000" fill-rule="evenodd"/>');
    const out = correctedSvg({ svg: src, shapes: info(1) }, [{ shape: 0 }, { shape: 0 }], ["M0 0Z", "M2 2Z"], ["M0 0Z", "M3 3Z"]);
    expect(count(out, "path")).toBe(1);
    expect(out).toContain('d="M0 0ZM2 2Z"');
    expect(out).toContain('fill-rule="evenodd"');
  });
  it("copies style declarations and gradients references rather than dropping them", () => {
    const src = svg('<defs><linearGradient id="g"/></defs><circle cx="30" cy="50" r="20" style="fill:url(#g)"/>');
    const out = correctedSvg({ svg: src, shapes: info(1) }, [{ shape: 0 }], ["M0 0Z"], ["M1 1Z"]);
    expect(out).toContain("url(#g)");
    expect(out).toContain("<linearGradient");
  });
});
