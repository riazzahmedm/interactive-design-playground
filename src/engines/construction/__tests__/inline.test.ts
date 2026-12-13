// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { IngestError, inlineUses, rootPresentation } from "../ingest";

const parse = (inner: string, attrs = "") =>
  new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" ${attrs}>${inner}</svg>`, "image/svg+xml").documentElement;

describe("inlineUses", () => {
  it("replaces a <use> with a transformed copy of what it references", () => {
    const root = parse("<defs><circle id='c' r='5'/></defs><use href='#c' x='10' y='20'/>");
    inlineUses(root);
    expect(root.querySelector("use")).toBeNull();
    const g = root.querySelector("g")!;
    expect(g.getAttribute("transform")).toBe("translate(10 20)");
    expect(g.querySelector("circle")!.getAttribute("r")).toBe("5");
  });
  it("keeps the <use> element's own transform", () => {
    const root = parse("<defs><path id='p' d='M0 0L5 5'/></defs><use href='#p' transform='rotate(60)'/>");
    inlineUses(root);
    expect(root.querySelector("g")!.getAttribute("transform")).toBe("rotate(60) translate(0 0)");
  });
  it("copies a <symbol>'s children, not the symbol itself", () => {
    const root = parse("<symbol id='s'><rect width='4' height='4'/></symbol><use href='#s'/>");
    inlineUses(root);
    expect(root.querySelector("g rect")).not.toBeNull();
    expect(root.querySelectorAll("g symbol")).toHaveLength(0);
  });
  it("stops a use-bomb with an IngestError", () => {
    let defs = "<circle id='u0' r='1'/>";
    for (let i = 1; i <= 12; i++) defs += `<g id='u${i}'><use href='#u${i - 1}'/><use href='#u${i - 1}'/><use href='#u${i - 1}'/></g>`;
    const root = parse(`<defs>${defs}</defs><use href='#u12'/>`);
    expect(() => inlineUses(root)).toThrow(IngestError);
  });
  it("leaves a dangling or self-referencing use out without looping", () => {
    const root = parse("<use href='#missing'/><g id='a'><use href='#a'/></g><use href='#a'/>");
    expect(() => inlineUses(root)).not.toThrow();
    expect(root.querySelector("use")).toBeNull();
  });
});

describe("rootPresentation", () => {
  it("returns the root's inheritable presentation attributes as an attribute string", () => {
    const root = parse("<path d='M0 0'/>", "fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' onload='x()' width='24'");
    const s = rootPresentation(root);
    expect(s).toContain('fill="none"');
    expect(s).toContain('stroke="currentColor"');
    expect(s).toContain('stroke-width="2"');
    expect(s).toContain('stroke-linecap="round"');
    expect(s).not.toMatch(/width="24"|onload/);
  });
  it("is empty when the root has none", () => {
    expect(rootPresentation(parse("<path d='M0 0'/>"))).toBe("");
  });
});
