// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { IngestError, sanitizeSvg } from "../ingest";

const wrap = (inner: string, attrs = "") => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" ${attrs}>${inner}</svg>`;

describe("sanitizeSvg", () => {
  it("removes script elements", () => {
    expect(sanitizeSvg(wrap("<script>alert(1)</script><circle r='5'/>"))).not.toMatch(/script/i);
  });
  it("removes event-handler attributes, on the root and on children", () => {
    const out = sanitizeSvg(wrap("<circle r='5' onclick='x()'/>", "onload='y()'"));
    expect(out).not.toMatch(/onload|onclick/i);
    expect(out).toContain("<circle");
  });
  it("removes foreignObject and image elements", () => {
    const out = sanitizeSvg(wrap("<foreignObject><div>hi</div></foreignObject><image href='https://example.com/a.png'/><path d='M0 0L5 5'/>"));
    expect(out).not.toMatch(/foreignObject|<image/i);
    expect(out).toContain("<path");
  });
  it("removes javascript: and external hrefs but keeps internal references", () => {
    const out = sanitizeSvg(wrap("<a href='javascript:alert(1)'><circle r='5'/></a><use xlink:href='https://evil.example/x.svg#a'/><use href='#local'/>"));
    expect(out).not.toMatch(/javascript:|evil\.example/i);
    expect(out).toContain('href="#local"');
  });
  it("removes external url() references but keeps local ones", () => {
    const out = sanitizeSvg(wrap("<style>@import url(https://evil.example/a.css)</style><circle r='5' style='fill:url(https://evil.example/q)'/><circle r='6' style='fill:url(#g)'/><rect width='1' height='1' fill='url(https://evil.example/r)'/>"));
    expect(out).not.toMatch(/evil\.example|@import/i);
    expect(out).toContain("url(#g)");
  });
  it("keeps ordinary geometry untouched", () => {
    const out = sanitizeSvg(wrap("<g transform='translate(5 5)'><path d='M0 0C10 10 20 10 30 0Z' fill='#000'/></g>"));
    expect(out).toContain('d="M0 0C10 10 20 10 30 0Z"');
    expect(out).toContain("translate(5 5)");
  });
  it("throws a friendly IngestError for non-SVG input", () => {
    expect(() => sanitizeSvg("<html><body>hi</body></html>")).toThrow(IngestError);
    expect(() => sanitizeSvg("not xml at all <<")).toThrow(IngestError);
  });

  it("drops non-SVG-namespace elements such as an XHTML img or input that would load remotely", () => {
    const out = sanitizeSvg(wrap("<img xmlns='http://www.w3.org/1999/xhtml' src='https://evil.test/x.png'/><input xmlns='http://www.w3.org/1999/xhtml' type='image' src='https://evil.test/y'/><circle r='5'/>"));
    expect(out).not.toMatch(/evil\.test|<img|<input/i);
    expect(out).toContain("<circle");
  });
  it("drops elements and attributes that are not on the allowlist", () => {
    const out = sanitizeSvg(wrap("<meta xmlns='http://www.w3.org/1999/xhtml' http-equiv='refresh'/><circle r='5' data-x='1' src='https://evil.test' class='fixed inset-0' filter='url(https://evil.test/f)'/>"));
    expect(out).not.toMatch(/meta|data-x|src=|class=|evil\.test/i);
  });
  it("removes <style> elements entirely", () => {
    const out = sanitizeSvg(wrap("<style>body{display:none}</style><circle r='5'/>"));
    expect(out).not.toMatch(/<style|display:none/i);
  });
  it("keeps only safe style declarations and no remote or escaped urls", () => {
    const out = sanitizeSvg(wrap("<circle r='5' style='fill:#000;stroke-width:3;position:fixed;background:u\\72l(https://evil.test/a);fill-opacity:image-set(\"https://evil.test/b\" 1x)'/>"));
    expect(out).toContain("fill:#000");
    expect(out).toContain("stroke-width:3");
    expect(out).not.toMatch(/position|background|evil\.test|image-set/i);
  });
  it("rejects a DOCTYPE or entity declaration", () => {
    expect(() => sanitizeSvg('<!DOCTYPE svg [<!ENTITY a "aaaa">]><svg xmlns="http://www.w3.org/2000/svg"><text>&a;</text></svg>')).toThrow(IngestError);
  });
});
