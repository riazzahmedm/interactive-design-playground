import { seededRandom } from "@/core/identity";

export const ARTBOARD_W = 700;
export const ARTBOARD_H = 500;

export type GeoShapeType =
  | "circle"
  | "square"
  | "rect"
  | "triangle"
  | "polygon"
  | "ellipse"
  | "line"
  | "arc"
  | "ring"
  | "star";

export type BooleanOp = "combine" | "subtract" | "intersect";

export interface GeoShapeObject {
  id: string;
  type: GeoShapeType;
  cx: number;
  cy: number;
  w: number;
  h: number;
  rot: number;
  scaleX: number;
  scaleY: number;
  fill: string;
  stroke: string;
  sw: number;
  opacity: number;
  corner?: number;
  sides?: number;
  innerR?: number;
  arcSpan?: number;
  ringR?: number;
}

export interface GeoBooleanObject {
  id: string;
  type: "boolean";
  op: BooleanOp;
  a: GeoShapeObject;
  b: GeoShapeObject;
  fill: string;
  stroke: "none";
  sw: 0;
  opacity: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export type GeoObject = GeoShapeObject | GeoBooleanObject;

export type GeoGridType = "square" | "isometric" | "circular" | "radial" | "modular" | "triangle" | "custom";

export interface GeoGridConfig {
  show: boolean;
  snap: boolean;
  type: GeoGridType;
  size: number; // square/isometric/circular/radial/triangle
  cellW: number; // modular
  cellH: number; // modular
  cols: number; // custom
  rows: number; // custom
  segs: number; // radial
}

export const DEFAULT_GEO_GRID: GeoGridConfig = {
  show: true,
  snap: false,
  type: "square",
  size: 40,
  cellW: 60,
  cellH: 60,
  cols: 8,
  rows: 6,
  segs: 12,
};

let idSeq = 1;
export function newGeoId(): string {
  return "g" + idSeq++;
}

export function geoDefaults() {
  return { corner: 0, sides: 6, innerR: 35, arcSpan: 270, ringR: 0.5 };
}

function polyPoints(cx: number, cy: number, r: number, sides: number, innerR: number, isStar: boolean): string {
  const pts: string[] = [];
  const total = isStar ? sides * 2 : sides;
  for (let i = 0; i < total; i++) {
    const a = (Math.PI * 2 * i) / total - Math.PI / 2;
    const rad = isStar ? (i % 2 === 0 ? r : innerR) : r;
    pts.push(`${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`);
  }
  return pts.join(" ");
}

/** Shape geometry in local space, centered at (0,0). */
export function geoLocalShape(obj: GeoShapeObject, fillVal: string, strokeVal: string, swVal: number, opVal: number): string {
  const w = obj.w,
    h = obj.h;
  const base = `fill="${fillVal}" ${strokeVal && strokeVal !== "none" ? `stroke="${strokeVal}" stroke-width="${swVal}"` : 'stroke="none"'} opacity="${opVal}"`;
  switch (obj.type) {
    case "circle": {
      const r = Math.min(w, h) / 2;
      return `<circle cx="0" cy="0" r="${r}" ${base}/>`;
    }
    case "square": {
      const s = Math.min(w, h);
      return `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${obj.corner || 0}" ${base}/>`;
    }
    case "rect":
      return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${obj.corner || 0}" ${base}/>`;
    case "triangle":
      return `<polygon points="${polyPoints(0, 0, Math.min(w, h) / 2, 3, 0, false)}" ${base}/>`;
    case "polygon":
      return `<polygon points="${polyPoints(0, 0, Math.min(w, h) / 2, obj.sides || 6, 0, false)}" ${base}/>`;
    case "ellipse":
      return `<ellipse cx="0" cy="0" rx="${w / 2}" ry="${h / 2}" ${base}/>`;
    case "line":
      return `<line x1="${-w / 2}" y1="0" x2="${w / 2}" y2="0" stroke="${strokeVal && strokeVal !== "none" ? strokeVal : fillVal}" stroke-width="${swVal || 2}" opacity="${opVal}"/>`;
    case "arc": {
      const r = Math.min(w, h) / 2,
        span = ((obj.arcSpan || 270) * Math.PI) / 180;
      const x1 = r * Math.cos(-Math.PI / 2),
        y1 = r * Math.sin(-Math.PI / 2);
      const x2 = r * Math.cos(-Math.PI / 2 + span),
        y2 = r * Math.sin(-Math.PI / 2 + span);
      const large = span > Math.PI ? 1 : 0;
      return `<path d="M ${x1},${y1} A ${r},${r} 0 ${large},1 ${x2},${y2}" fill="none" stroke="${strokeVal && strokeVal !== "none" ? strokeVal : fillVal}" stroke-width="${swVal || 4}" opacity="${opVal}"/>`;
    }
    case "ring": {
      const rOut = Math.min(w, h) / 2,
        rIn = rOut * (obj.ringR != null ? obj.ringR : 0.5);
      const d = `M ${rOut},0 A ${rOut},${rOut} 0 1,0 ${-rOut},0 A ${rOut},${rOut} 0 1,0 ${rOut},0 M ${rIn},0 A ${rIn},${rIn} 0 1,1 ${-rIn},0 A ${rIn},${rIn} 0 1,1 ${rIn},0 Z`;
      return `<path d="${d}" fill-rule="evenodd" fill="${fillVal}" opacity="${opVal}" ${strokeVal && strokeVal !== "none" ? `stroke="${strokeVal}" stroke-width="${swVal}"` : ""}/>`;
    }
    case "star":
      return `<polygon points="${polyPoints(0, 0, Math.min(w, h) / 2, obj.sides || 5, obj.innerR != null ? obj.innerR : (Math.min(w, h) / 2) * 0.45, true)}" ${base}/>`;
    default:
      return "";
  }
}

export function geoAbsShape(obj: GeoShapeObject, fillVal: string, strokeVal: string, swVal: number, opVal: number): string {
  return `<g transform="translate(${obj.cx},${obj.cy}) rotate(${obj.rot || 0}) scale(${obj.scaleX || 1},${obj.scaleY || 1})">${geoLocalShape(
    obj,
    fillVal,
    strokeVal,
    swVal,
    opVal
  )}</g>`;
}

/** Flattened shape with the transform inlined as an attribute, for use inside
 * <clipPath>/<mask>, which only read geometry directly, not from a nested <g>. */
function geoClipGeom(obj: GeoShapeObject, fillVal: string): string {
  const t = `translate(${obj.cx},${obj.cy}) rotate(${obj.rot || 0}) scale(${obj.scaleX || 1},${obj.scaleY || 1})`;
  const inner = geoLocalShape(obj, fillVal, "none", 0, 1).trim();
  return inner.replace(/^<(\w+)/, `<$1 transform="${t}"`);
}

// ─── Grid overlay + snapping ─────────────────────────────────────────

export function geoSnapPoint(grid: GeoGridConfig, x: number, y: number): { x: number; y: number } {
  if (!grid.snap) return { x, y };
  const { type: t, size } = grid;
  if (t === "square" || t === "isometric" || t === "triangle") {
    return { x: Math.round(x / size) * size, y: Math.round(y / size) * size };
  }
  if (t === "modular") {
    return { x: Math.round(x / grid.cellW) * grid.cellW, y: Math.round(y / grid.cellH) * grid.cellH };
  }
  if (t === "custom") {
    const cw = ARTBOARD_W / grid.cols,
      ch = ARTBOARD_H / grid.rows;
    return { x: Math.round(x / cw) * cw, y: Math.round(y / ch) * ch };
  }
  if (t === "circular" || t === "radial") {
    const cx = ARTBOARD_W / 2,
      cy = ARTBOARD_H / 2,
      dx = x - cx,
      dy = y - cy,
      r = Math.sqrt(dx * dx + dy * dy);
    const snappedR = Math.round(r / size) * size;
    let ang = Math.atan2(dy, dx);
    if (t === "radial") {
      const step = (Math.PI * 2) / grid.segs;
      ang = Math.round(ang / step) * step;
    }
    return { x: cx + snappedR * Math.cos(ang), y: cy + snappedR * Math.sin(ang) };
  }
  return { x, y };
}

export function geoGridOverlayMarkup(grid: GeoGridConfig): string {
  if (!grid.show) return "";
  const { type: t, size } = grid;
  const W = ARTBOARD_W,
    H = ARTBOARD_H,
    stroke = "rgba(122,22,255,0.22)";
  let s = '<g pointer-events="none">';
  if (t === "square") {
    for (let x = 0; x <= W; x += size) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${stroke}"/>`;
    for (let y = 0; y <= H; y += size) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${stroke}"/>`;
  } else if (t === "modular") {
    for (let x = 0; x <= W; x += grid.cellW) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${stroke}"/>`;
    for (let y = 0; y <= H; y += grid.cellH) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${stroke}"/>`;
  } else if (t === "custom") {
    const cw = W / grid.cols,
      ch = H / grid.rows;
    for (let i = 0; i <= grid.cols; i++) s += `<line x1="${i * cw}" y1="0" x2="${i * cw}" y2="${H}" stroke="${stroke}"/>`;
    for (let i = 0; i <= grid.rows; i++) s += `<line x1="0" y1="${i * ch}" x2="${W}" y2="${i * ch}" stroke="${stroke}"/>`;
  } else if (t === "circular") {
    const cx = W / 2,
      cy = H / 2,
      maxR = Math.sqrt(cx * cx + cy * cy);
    for (let r = size; r < maxR; r += size) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}"/>`;
  } else if (t === "radial") {
    const cx = W / 2,
      cy = H / 2,
      maxR = Math.sqrt(cx * cx + cy * cy);
    for (let r = size; r < maxR; r += size) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}"/>`;
    for (let i = 0; i < grid.segs; i++) {
      const a = (Math.PI * 2 * i) / grid.segs;
      s += `<line x1="${cx}" y1="${cy}" x2="${cx + maxR * Math.cos(a)}" y2="${cy + maxR * Math.sin(a)}" stroke="${stroke}"/>`;
    }
  } else if (t === "isometric") {
    const run = H / Math.tan(Math.PI / 3);
    for (let i = -30; i < 50; i++) {
      s += `<line x1="${i * size}" y1="0" x2="${i * size + run}" y2="${H}" stroke="${stroke}"/>`;
      s += `<line x1="${W - i * size}" y1="0" x2="${W - i * size - run}" y2="${H}" stroke="${stroke}"/>`;
    }
    for (let y = 0; y <= H; y += size) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${stroke}" stroke-dasharray="2,4"/>`;
  } else if (t === "triangle") {
    const h2 = (size * Math.sqrt(3)) / 2,
      run = H / Math.tan(Math.PI / 3);
    for (let y = 0; y <= H; y += h2) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${stroke}"/>`;
    for (let i = -30; i < 50; i++) {
      s += `<line x1="${i * size}" y1="0" x2="${i * size + run}" y2="${H}" stroke="${stroke}"/>`;
      s += `<line x1="${i * size}" y1="0" x2="${i * size - run}" y2="${H}" stroke="${stroke}"/>`;
    }
  }
  s += "</g>";
  return s;
}

// ─── Full-scene render (defs + body + selection outlines) ────────────

export function renderGeoSVG(objects: GeoObject[], selIds: string[], grid: GeoGridConfig): string {
  let defs = "";
  let body = geoGridOverlayMarkup(grid);

  for (const obj of objects) {
    if (obj.type === "boolean") {
      const mid = "m-" + obj.id,
        cid = "c-" + obj.id;
      if (obj.op === "intersect") {
        defs += `<clipPath id="${cid}">${geoClipGeom(obj.b, "#fff")}</clipPath>`;
        body += `<g data-id="${obj.id}" clip-path="url(#${cid})" style="cursor:pointer">${geoAbsShape(obj.a, obj.fill, "none", 0, obj.opacity)}</g>`;
      } else {
        let maskInner = geoClipGeom(obj.a, "#fff");
        maskInner += geoClipGeom(obj.b, obj.op === "subtract" ? "#000" : "#fff");
        defs += `<mask id="${mid}">${maskInner}</mask>`;
        body += `<rect data-id="${obj.id}" x="0" y="0" width="${ARTBOARD_W}" height="${ARTBOARD_H}" fill="${obj.fill}" opacity="${obj.opacity}" mask="url(#${mid})" style="cursor:pointer"/>`;
      }
    } else {
      body += `<g data-id="${obj.id}" style="cursor:pointer">${geoAbsShape(obj, obj.fill, obj.stroke, obj.sw, obj.opacity)}</g>`;
    }

    if (selIds.includes(obj.id)) {
      let bw: number, bh: number, bcx: number, bcy: number, brot: number;
      if (obj.type === "boolean") {
        const allX = [obj.a.cx - obj.a.w / 2, obj.a.cx + obj.a.w / 2, obj.b.cx - obj.b.w / 2, obj.b.cx + obj.b.w / 2];
        const allY = [obj.a.cy - obj.a.h / 2, obj.a.cy + obj.a.h / 2, obj.b.cy - obj.b.h / 2, obj.b.cy + obj.b.h / 2];
        bw = Math.max(...allX) - Math.min(...allX) + 8;
        bh = Math.max(...allY) - Math.min(...allY) + 8;
        bcx = (Math.max(...allX) + Math.min(...allX)) / 2;
        bcy = (Math.max(...allY) + Math.min(...allY)) / 2;
        brot = 0;
      } else {
        bw = obj.w * Math.abs(obj.scaleX || 1) + 8;
        bh = obj.h * Math.abs(obj.scaleY || 1) + 8;
        bcx = obj.cx;
        bcy = obj.cy;
        brot = obj.rot || 0;
      }
      body += `<rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" fill="none" stroke="#345c46" stroke-width="1.5" stroke-dasharray="4,3" transform="translate(${bcx},${bcy}) rotate(${brot})" pointer-events="none"/>`;
    }
  }

  return `<defs>${defs}</defs>${body}`;
}

// ─── Add / mutate helpers (pure — the page owns the object array state) ──

export function makeShape(type: GeoShapeType, cx: number, cy: number, fill: string, stroke: string, sw: number): GeoShapeObject {
  let w = 100,
    h = 100;
  if (type === "line") {
    w = 140;
    h = 4;
  }
  if (type === "rect") {
    w = 160;
    h = 90;
  }
  return { id: newGeoId(), type, cx, cy, w, h, rot: 0, scaleX: 1, scaleY: 1, fill, stroke, sw, opacity: 1, ...geoDefaults() };
}

export function alignShape(obj: GeoShapeObject, where: "left" | "centerh" | "right" | "top" | "middlev" | "bottom"): GeoShapeObject {
  const bw = obj.w * Math.abs(obj.scaleX || 1),
    bh = obj.h * Math.abs(obj.scaleY || 1);
  const next = { ...obj };
  if (where === "left") next.cx = bw / 2;
  else if (where === "centerh") next.cx = ARTBOARD_W / 2;
  else if (where === "right") next.cx = ARTBOARD_W - bw / 2;
  else if (where === "top") next.cy = bh / 2;
  else if (where === "middlev") next.cy = ARTBOARD_H / 2;
  else if (where === "bottom") next.cy = ARTBOARD_H - bh / 2;
  return next;
}

export function mirrorShape(obj: GeoShapeObject, axis: "h" | "v"): GeoShapeObject {
  const copy: GeoShapeObject = { ...obj, id: newGeoId() };
  if (axis === "h") {
    copy.cx = ARTBOARD_W - obj.cx;
    copy.scaleX = -(obj.scaleX || 1);
    copy.rot = -(obj.rot || 0);
  } else {
    copy.cy = ARTBOARD_H - obj.cy;
    copy.scaleY = -(obj.scaleY || 1);
    copy.rot = -(obj.rot || 0);
  }
  return copy;
}

export function duplicateShape(obj: GeoObject): GeoObject {
  const copy = JSON.parse(JSON.stringify(obj)) as GeoObject;
  copy.id = newGeoId();
  if (copy.type !== "boolean") {
    copy.cx += 20;
    copy.cy += 20;
  }
  return copy;
}

export function booleanCombine(a: GeoShapeObject, b: GeoShapeObject, op: BooleanOp): GeoBooleanObject {
  return {
    id: newGeoId(),
    type: "boolean",
    op,
    a: JSON.parse(JSON.stringify(a)),
    b: JSON.parse(JSON.stringify(b)),
    fill: a.fill,
    stroke: "none",
    sw: 0,
    opacity: Math.max(a.opacity, b.opacity),
    cx: (a.cx + b.cx) / 2,
    cy: (a.cy + b.cy) / 2,
    w: Math.max(a.w, b.w),
    h: Math.max(a.h, b.h),
  };
}

// ─── Structure generators ─────────────────────────────────────────────

export function genInterlocking(): GeoObject[] {
  const n = 5,
    r = 50,
    sp = 70,
    sx = 350 - ((n - 1) * sp) / 2,
    y = 250,
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let i = 0; i < n; i++)
    out.push({
      id: newGeoId(),
      type: "circle",
      cx: sx + i * sp,
      cy: y + (i % 2 === 0 ? -18 : 18),
      w: r * 2,
      h: r * 2,
      rot: 0,
      scaleX: 1,
      scaleY: 1,
      fill: "none",
      stroke: i % 2 === 0 ? "#345c46" : "#a78bfa",
      sw: 3,
      opacity: 0.95,
      ...d,
    });
  return out;
}

export function genRepeated(): GeoObject[] {
  const cols = 6,
    rows = 4,
    sp = 100,
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      out.push({
        id: newGeoId(),
        type: "triangle",
        cx: 70 + c * sp,
        cy: 70 + r * sp,
        w: 60,
        h: 60,
        rot: (r + c) % 2 === 0 ? 0 : 180,
        scaleX: 1,
        scaleY: 1,
        fill: (r + c) % 2 === 0 ? "#345c46" : "#1e1e2e",
        stroke: "#2a2a2a",
        sw: 1,
        opacity: 1,
        ...d,
      });
  return out;
}

export function genOverlapping(): GeoObject[] {
  const d = geoDefaults();
  return [
    { cx: 280, cy: 220, fill: "#345c46" },
    { cx: 400, cy: 220, fill: "#ec4899" },
    { cx: 340, cy: 320, fill: "#22d3ee" },
  ].map(
    (s) =>
      ({
        id: newGeoId(),
        type: "circle",
        w: 220,
        h: 220,
        rot: 0,
        scaleX: 1,
        scaleY: 1,
        stroke: "none",
        sw: 0,
        opacity: 0.55,
        ...d,
        ...s,
      }) as GeoObject
  );
}

export function genRadial(): GeoObject[] {
  const n = 10,
    R = 150,
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n;
    out.push({
      id: newGeoId(),
      type: "polygon",
      cx: 350 + R * Math.cos(a),
      cy: 250 + R * Math.sin(a),
      w: 50,
      h: 50,
      rot: (a * 180) / Math.PI + 90,
      scaleX: 1,
      scaleY: 1,
      fill: "#345c46",
      stroke: "#fff",
      sw: 1,
      opacity: 1,
      ...d,
      sides: 3,
    });
  }
  return out;
}

export function genSymmetrical(): GeoObject[] {
  const rng = seededRandom(7),
    n = 4,
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let i = 0; i < n; i++) {
    const w = 30 + rng() * 50,
      h = 30 + rng() * 50,
      cy = 100 + rng() * 300,
      off = 40 + rng() * 160;
    const type = (["circle", "rect", "triangle"] as const)[Math.floor(rng() * 3)];
    out.push({ id: newGeoId(), type, cx: 350 - off, cy, w, h, rot: 0, scaleX: 1, scaleY: 1, fill: "#345c46", stroke: "none", sw: 0, opacity: 0.9, ...d, corner: 6 });
    out.push({ id: newGeoId(), type, cx: 350 + off, cy, w, h, rot: 0, scaleX: 1, scaleY: 1, fill: "#a78bfa", stroke: "none", sw: 0, opacity: 0.9, ...d, corner: 6 });
  }
  return out;
}

export function genModular(): GeoObject[] {
  const cell = 70,
    cols = 8,
    rows = 6,
    rng = seededRandom(3),
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (rng() > 0.55)
        out.push({
          id: newGeoId(),
          type: "rect",
          cx: 40 + c * cell + cell / 2,
          cy: 40 + r * cell + cell / 2,
          w: cell - 6,
          h: cell - 6,
          rot: 0,
          scaleX: 1,
          scaleY: 1,
          fill: rng() > 0.5 ? "#345c46" : "#1e1e2e",
          stroke: "#2a2a2a",
          sw: 1,
          opacity: 1,
          ...d,
          corner: 2,
        });
  return out;
}

export function genPolygonCombo(): GeoObject[] {
  const d = geoDefaults();
  return [
    { id: newGeoId(), type: "polygon", cx: 300, cy: 250, w: 160, h: 160, rot: 0, scaleX: 1, scaleY: 1, fill: "#345c46", stroke: "none", sw: 0, opacity: 0.85, ...d, sides: 6 },
    { id: newGeoId(), type: "polygon", cx: 400, cy: 250, w: 160, h: 160, rot: 30, scaleX: 1, scaleY: 1, fill: "#ec4899", stroke: "none", sw: 0, opacity: 0.85, ...d, sides: 3 },
    { id: newGeoId(), type: "star", cx: 350, cy: 160, w: 90, h: 90, rot: 0, scaleX: 1, scaleY: 1, fill: "#fbbf24", stroke: "none", sw: 0, opacity: 1, ...d, sides: 5, innerR: 18 },
  ] as GeoObject[];
}

export function genAbstract(): GeoObject[] {
  const rng = seededRandom(Math.floor(Math.random() * 1000)),
    n = 14,
    types: GeoShapeType[] = ["circle", "rect", "triangle", "polygon", "ring", "star"],
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let i = 0; i < n; i++) {
    const type = types[Math.floor(rng() * types.length)];
    const w = 20 + rng() * 120,
      h = type === "rect" ? 20 + rng() * 120 : w;
    out.push({
      id: newGeoId(),
      type,
      cx: 30 + rng() * 640,
      cy: 30 + rng() * 440,
      w,
      h,
      rot: rng() * 360,
      scaleX: 1,
      scaleY: 1,
      fill: rng() > 0.3 ? `hsl(${Math.floor(rng() * 360)},70%,60%)` : "none",
      stroke: "#fff",
      sw: rng() > 0.5 ? 0 : 1.5,
      opacity: 0.4 + rng() * 0.6,
      ...d,
      corner: 4,
      sides: 3 + Math.floor(rng() * 6),
      innerR: w * 0.3,
      ringR: 0.4 + rng() * 0.3,
    });
  }
  return out;
}

export function genOrganic(): GeoObject[] {
  const rng = seededRandom(21),
    n = 10,
    d = geoDefaults();
  const out: GeoObject[] = [];
  for (let i = 0; i < n; i++) {
    const w = 40 + rng() * 140;
    out.push({
      id: newGeoId(),
      type: "circle",
      cx: 100 + rng() * 500,
      cy: 80 + rng() * 340,
      w,
      h: w,
      rot: 0,
      scaleX: 1,
      scaleY: 1,
      fill: `hsl(${200 + rng() * 80},60%,60%)`,
      stroke: "none",
      sw: 0,
      opacity: 0.25 + rng() * 0.25,
      ...d,
    });
  }
  return out;
}
