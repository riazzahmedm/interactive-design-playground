import type { ShapeInfo } from "./corrected";
import type { Outline, Pt } from "./types";

/** An error whose message is safe to show to the user as-is. */
export class IngestError extends Error {
  constructor(public userMessage: string) {
    super(userMessage);
    this.name = "IngestError";
  }
}

export interface Ingested {
  /** sanitised, complete SVG document */
  svg: string;
  /** sanitised children of the root <svg>, for drawing inside our own <svg viewBox> */
  inner: string;
  viewBox: { x: number; y: number; w: number; h: number };
  outlines: Outline[];
  /** per drawable element (document order): how to put a refined path back inside it */
  shapes: ShapeInfo[];
  warnings: string[];
}

const MAX_BYTES = 5 * 1024 * 1024;
const SVG_NS = "http://www.w3.org/2000/svg";
/** Only these SVG elements survive. Anything else (including every non-SVG-namespace element) is dropped with its children. */
const ALLOWED_ELEMENTS = new Set([
  "svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "defs", "clippath", "mask", "use", "symbol",
  "lineargradient", "radialgradient", "stop", "pattern", "marker", "title", "desc", "text", "tspan",
]);
/** Only these attributes survive. No class (it would pick up the app's own CSS), no src/filter/data-*, no event handlers. */
const ALLOWED_ATTRS = new Set([
  "id", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "width", "height", "points", "transform", "viewbox",
  "preserveaspectratio", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray",
  "stroke-dashoffset", "stroke-opacity", "fill-opacity", "fill-rule", "clip-rule", "opacity", "display", "visibility", "clip-path", "mask",
  "offset", "stop-color", "stop-opacity", "gradientunits", "gradienttransform", "patternunits", "patterntransform", "patterncontentunits",
  "fx", "fy", "markerwidth", "markerheight", "refx", "refy", "orient", "font-size", "font-family", "font-weight", "text-anchor",
  "href", "xlink:href", "style", "xmlns", "xmlns:xlink", "version",
]);
/** Style properties allowed inside style="…". */
const ALLOWED_STYLE_PROPS = new Set([
  "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset",
  "stroke-opacity", "fill-opacity", "fill-rule", "clip-rule", "opacity", "display", "visibility", "stop-color", "stop-opacity",
]);
const MAX_ELEMENTS = 20000;

/** A value is safe if it has no escapes and every url() points at a local #id. */
function safeValue(v: string): boolean {
  if (/\\|javascript:|expression\(|@import|image-set|data:/i.test(v)) return false;
  const re = /url\(([^)]*)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(v))) if (!/^\s*['"]?#[\w.-]+['"]?\s*$/.test(m[1])) return false;
  return true;
}

function cleanStyle(style: string): string {
  return style
    .split(";")
    .map((d) => d.trim())
    .filter((d) => {
      const i = d.indexOf(":");
      return i > 0 && ALLOWED_STYLE_PROPS.has(d.slice(0, i).trim().toLowerCase()) && safeValue(d.slice(i + 1));
    })
    .join(";");
}

/**
 * Reduces an untrusted SVG to an allowlist: SVG-namespace shape, group, gradient and text elements,
 * geometry and presentation attributes, and a few style properties. Everything else is dropped,
 * so nothing can run code, load a remote resource, restyle the app, or add non-SVG elements.
 * <style> blocks are removed (their fills are not preserved; geometry is unaffected).
 */
export function sanitizeSvg(src: string): string {
  if (/<!DOCTYPE|<!ENTITY/i.test(src)) throw new IngestError("That SVG contains a DOCTYPE or entity declaration, which isn't supported. Re-export it as plain SVG.");
  const doc = new DOMParser().parseFromString(src, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || doc.getElementsByTagName("parsererror").length > 0 || root.localName.toLowerCase() !== "svg" || root.namespaceURI !== SVG_NS) {
    throw new IngestError("That doesn't look like a valid SVG file.");
  }
  let count = 0;
  const walk = (el: Element) => {
    if (++count > MAX_ELEMENTS) throw new IngestError("That SVG is too complex (over 20,000 elements). Simplify it and try again.");
    for (const child of Array.from(el.children)) {
      if (child.namespaceURI !== SVG_NS || !ALLOWED_ELEMENTS.has(child.localName.toLowerCase())) { child.remove(); continue; }
      walk(child);
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const v = attr.value;
      if (!ALLOWED_ATTRS.has(name) && !name.startsWith("xmlns")) { el.removeAttributeNode(attr); continue; }
      if (name === "href" || name === "xlink:href") { if (!/^#[\w.-]+$/.test(v.trim())) el.removeAttributeNode(attr); continue; }
      if (name === "style") { const c = cleanStyle(v); if (c) attr.value = c; else el.removeAttributeNode(attr); continue; }
      if (!name.startsWith("xmlns") && !safeValue(v)) el.removeAttributeNode(attr);
    }
  };
  walk(root);
  return new XMLSerializer().serializeToString(root);
}

const PRESENTATION = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "stroke-opacity", "fill-opacity", "fill-rule", "opacity"];

/** The root <svg>'s inheritable presentation attributes (e.g. fill="none" stroke="currentColor"), as attribute text for a wrapping <g>. */
export function rootPresentation(root: Element): string {
  return PRESENTATION.filter((a) => root.hasAttribute(a))
    .map((a) => `${a}="${(root.getAttribute(a) ?? "").replace(/"/g, "&quot;")}"`)
    .join(" ");
}

/**
 * Replaces every <use> with a transformed copy of what it references, so flattening sees the real shapes.
 * Dangling and self-referencing uses are dropped; an expansion over MAX_ELEMENTS (a "use bomb") is refused.
 */
export function inlineUses(root: Element): void {
  const byId = () => {
    const m = new Map<string, Element>();
    root.querySelectorAll("[id]").forEach((e) => m.set(e.getAttribute("id")!, e));
    return m;
  };
  let added = 0;
  for (let pass = 0; pass < 16; pass++) {
    const uses = Array.from(root.querySelectorAll("use"));
    if (uses.length === 0) return;
    const ids = byId();
    for (const u of uses) {
      const ref = (u.getAttribute("href") ?? u.getAttribute("xlink:href") ?? "").replace(/^#/, "");
      const target = ids.get(ref);
      if (!target || target === u || target.contains(u)) { u.remove(); continue; }
      const g = u.ownerDocument.createElementNS(SVG_NS, "g");
      const own = u.getAttribute("transform");
      const t = `translate(${u.getAttribute("x") ?? 0} ${u.getAttribute("y") ?? 0})`;
      g.setAttribute("transform", own ? `${own} ${t}` : t);
      const clones = target.localName.toLowerCase() === "symbol" ? Array.from(target.children) : [target];
      for (const c of clones) {
        const copy = c.cloneNode(true) as Element;
        copy.removeAttribute("id");
        copy.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
        added += 1 + copy.querySelectorAll("*").length;
        if (added > MAX_ELEMENTS) throw new IngestError("That SVG is too complex once its repeated <use> elements are expanded. Simplify it and try again.");
        g.appendChild(copy);
      }
      u.replaceWith(g);
    }
  }
  root.querySelectorAll("use").forEach((u) => u.remove()); // cyclic references that never resolve
}

function parseViewBox(root: Element): { x: number; y: number; w: number; h: number } | null {
  const vb = root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  if (vb && vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) return { x: vb[0], y: vb[1], w: vb[2], h: vb[3] };
  const w = parseFloat(root.getAttribute("width") ?? ""), h = parseFloat(root.getAttribute("height") ?? "");
  if (w > 0 && h > 0) return { x: 0, y: 0, w, h };
  return null;
}

const GEOMETRY = "path,circle,ellipse,rect,line,polyline,polygon";
const NON_RENDERED = "defs,clipPath,mask,symbol,pattern,marker";
const MAX_POINTS = 2000;

/** True when the element would actually paint: not display:none (itself or an ancestor), not hidden, not fully transparent, and has a fill or a stroke. */
function paints(el: Element, root: Element): boolean {
  const cs = getComputedStyle(el);
  if (cs.visibility === "hidden" || cs.visibility === "collapse") return false;
  if (cs.fill === "none" && (cs.stroke === "none" || parseFloat(cs.strokeWidth) === 0)) return false;
  for (let a: Element | null = el; a && a !== root.parentElement; a = a.parentElement) {
    const c = getComputedStyle(a);
    if (c.display === "none" || parseFloat(c.opacity) === 0) return false;
  }
  return true;
}

const MAX_GEOMETRY = 5000;

/** Browser only. Samples every drawn shape into polylines in the root's user space (transforms applied). */
export function flattenSvg(svg: string): { outlines: Outline[]; shapes: ShapeInfo[]; hasText: boolean } {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;width:800px;height:800px;opacity:0;pointer-events:none;overflow:hidden";
  host.innerHTML = svg;
  document.body.appendChild(host);
  try {
    const root = host.querySelector("svg") as SVGSVGElement | null;
    if (!root) return { outlines: [], shapes: [], hasText: false };
    const vb = parseViewBox(root) ?? { x: 0, y: 0, w: 800, h: 800 }; // read before we overwrite width/height
    root.setAttribute("width", "800");
    root.setAttribute("height", "800");
    const target = Math.hypot(vb.w, vb.h) / 1200; // sample spacing in user units
    const nodes = Array.from(root.querySelectorAll(GEOMETRY));
    if (nodes.length > MAX_GEOMETRY) throw new IngestError(`That SVG has over ${MAX_GEOMETRY} shapes. Simplify it and try again.`);
    const outlines: Outline[] = [];
    const shapes: ShapeInfo[] = nodes.map(() => ({ inverse: [1, 0, 0, 1, 0, 0], scale: 1 }));
    for (let shapeIndex = 0; shapeIndex < nodes.length; shapeIndex++) {
      const node = nodes[shapeIndex];
      if (node.closest(NON_RENDERED) || !paints(node, root)) continue;
      const el = node as unknown as SVGGeometryElement;
      const len = el.getTotalLength();
      // Element space -> root user space (viewBox units), independent of how big the host draws the root.
      const rootInv = root.getScreenCTM()?.inverse();
      const elScreen = el.getScreenCTM();
      if (!(len > 0) || !Number.isFinite(len) || !rootInv || !elScreen) continue;
      const ctm = rootInv.multiply(elScreen);
      const scale = Math.hypot(ctm.a, ctm.b) || 1;
      const parentScreen = (node.parentElement as unknown as SVGGraphicsElement | null)?.getScreenCTM?.();
      const inv = parentScreen ? rootInv.multiply(parentScreen).inverse() : new DOMMatrix();
      shapes[shapeIndex] = { inverse: [inv.a, inv.b, inv.c, inv.d, inv.e, inv.f], scale };
      const count = Math.min(MAX_POINTS, Math.max(16, Math.ceil((len * scale) / Math.max(target, 1e-6))));
      const step = (len / count) * scale; // sample spacing in root units
      let current: Pt[] = [];
      const flush = (closedHint: boolean) => {
        if (current.length >= 3) {
          const a = current[0], b = current[current.length - 1];
          const meets = Math.hypot(a.x - b.x, a.y - b.y) <= step * 2;
          outlines.push({ points: meets && current.length > 3 ? current.slice(0, -1) : current, closed: closedHint || meets, shape: shapeIndex });
        }
        current = [];
      };
      for (let i = 0; i <= count; i++) {
        const p = el.getPointAtLength((i * len) / count);
        const q = new DOMPoint(p.x, p.y).matrixTransform(ctm);
        if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) continue;
        const prev = current[current.length - 1];
        if (prev && Math.hypot(q.x - prev.x, q.y - prev.y) > step * 4) flush(false); // a moveto
        current.push({ x: q.x, y: q.y });
      }
      flush(node.localName === "circle" || node.localName === "ellipse" || node.localName === "polygon");
    }
    return { outlines, shapes, hasText: root.querySelector("text") !== null };
  } finally {
    host.remove();
  }
}

export async function ingestFile(file: File): Promise<Ingested> {
  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
  const isRaster = /^image\/(png|jpe?g)$/.test(file.type) || /\.(png|jpe?g)$/i.test(file.name);
  if (isRaster) throw new IngestError("PNG and JPG tracing arrives in a later stage. Use an SVG for now.");
  if (!isSvg) throw new IngestError("Unsupported file. Use an SVG.");
  if (file.size > MAX_BYTES) throw new IngestError("That file is over 5 MB. Simplify the SVG and try again.");

  const text = await file.text();
  const sanitized = sanitizeSvg(text);
  const doc = new DOMParser().parseFromString(sanitized, "image/svg+xml");
  const root = doc.documentElement;
  inlineUses(root);
  const clean = new XMLSerializer().serializeToString(root);
  const { outlines, shapes, hasText } = flattenSvg(clean);
  const warnings: string[] = [];
  if (hasText) warnings.push("Text found: convert it to outlines to include it in the construction.");
  if (/<style[\s>]/i.test(text)) warnings.push("Embedded stylesheets were removed, so colours may differ. The construction is unaffected.");

  let viewBox = parseViewBox(root);
  if (!viewBox) {
    if (outlines.length === 0) viewBox = { x: 0, y: 0, w: 100, h: 100 };
    else {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const o of outlines) for (const p of o.points) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
      viewBox = { x: x0, y: y0, w: x1 - x0 || 1, h: y1 - y0 || 1 };
    }
  }
  const attrs = rootPresentation(root);
  return { svg: clean, inner: `<g ${attrs}>${root.innerHTML}</g>`, viewBox, outlines, shapes, warnings };
}
