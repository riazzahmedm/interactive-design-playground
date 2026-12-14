/** Per drawn element: how to put a root-space path back inside it, and how much that element scales lengths. */
export interface ShapeInfo {
  /** inverse of (root <- parent) as an SVG matrix [a b c d e f]; a path with this transform draws its root-space `d` correctly under the parent */
  inverse: [number, number, number, number, number, number];
  /** length scale from the element's own space to the root's (for stroke width) */
  scale: number;
}

const GEOMETRY = "path,circle,ellipse,rect,line,polyline,polygon";
const GEOMETRY_ATTRS = new Set(["d", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "points", "x1", "y1", "x2", "y2", "transform"]);
const SVG_NS = "http://www.w3.org/2000/svg";
const num = (v: number) => String(Number(v.toFixed(6)));

function inheritedStrokeWidth(el: Element): number {
  for (let e: Element | null = el; e; e = e.parentElement) {
    const m = /(?:^|;)\s*stroke-width\s*:\s*([\d.]+)/.exec(e.getAttribute("style") ?? "");
    const v = m ? m[1] : e.getAttribute("stroke-width");
    if (v !== null && Number.isFinite(parseFloat(v))) return parseFloat(v);
  }
  return 1;
}

/**
 * The artwork with the accepted snaps applied. Only elements whose refined path differs from the baseline are
 * replaced (by a <path> in the original's style); everything else stays exactly as the designer drew it.
 * `outlines[i].shape` is the index of the element outline i came from; `accepted` and `baseline` are refine() paths per outline.
 */
export function correctedSvg(
  art: { svg: string; shapes: ShapeInfo[] },
  outlines: { shape?: number }[],
  accepted: string[],
  baseline: string[]
): string {
  const doc = new DOMParser().parseFromString(art.svg, "image/svg+xml");
  const root = doc.documentElement;
  const nodes = Array.from(root.querySelectorAll(GEOMETRY));

  const byShape = new Map<number, { d: string[]; changed: boolean }>();
  outlines.forEach((o, i) => {
    if (o.shape === undefined) return;
    const g = byShape.get(o.shape) ?? { d: [], changed: false };
    g.d.push(accepted[i]);
    if (accepted[i] !== baseline[i]) g.changed = true;
    byShape.set(o.shape, g);
  });

  byShape.forEach((g, idx) => {
    const el = nodes[idx];
    const info = art.shapes[idx];
    if (!g.changed || !el || !info) return;
    const path = doc.createElementNS(SVG_NS, "path");
    for (const a of Array.from(el.attributes)) if (!GEOMETRY_ATTRS.has(a.name)) path.setAttribute(a.name, a.value);
    path.setAttribute("d", g.d.join(""));
    const [a, b, c, d, e, f] = info.inverse;
    if (!(a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0)) path.setAttribute("transform", `matrix(${[a, b, c, d, e, f].map(num).join(" ")})`);
    if (Math.abs(info.scale - 1) > 1e-6) {
      const sw = num(inheritedStrokeWidth(el) * info.scale);
      path.setAttribute("style", `${path.getAttribute("style") ?? ""};stroke-width:${sw}`.replace(/^;/, ""));
    }
    el.replaceWith(path);
  });
  return new XMLSerializer().serializeToString(root);
}
