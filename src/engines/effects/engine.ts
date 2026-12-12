import { seededRandom } from "@/core/identity";
import { geoLocalShape, type GeoShapeType } from "@/engines/geometric/engine";

export const ARTBOARD_W = 700;
export const ARTBOARD_H = 500;

export type FxCategory = "depth" | "distortion" | "pattern" | "outline" | "surface";

export type FxEffect =
  | "extrude"
  | "shadow"
  | "layered"
  | "offset"
  | "bevel"
  | "wave"
  | "twist"
  | "ripple"
  | "warp"
  | "stretch"
  | "fragmentation"
  | "repetition"
  | "duplication"
  | "offsetpattern"
  | "radial"
  | "symmetrical"
  | "geometric"
  | "doubleoutline"
  | "multistroke"
  | "innerouter"
  | "variablestroke"
  | "gradient"
  | "transparency"
  | "texture"
  | "overlay";

export const FX_CATALOG: Record<FxCategory, { key: FxEffect; label: string }[]> = {
  depth: [
    { key: "extrude", label: "Basic Extrusion" },
    { key: "shadow", label: "Shadow" },
    { key: "layered", label: "Layered Depth" },
    { key: "offset", label: "Offset Depth" },
    { key: "bevel", label: "Bevel-Style" },
  ],
  distortion: [
    { key: "wave", label: "Wave" },
    { key: "twist", label: "Twist" },
    { key: "ripple", label: "Ripple" },
    { key: "warp", label: "Warp" },
    { key: "stretch", label: "Stretch" },
    { key: "fragmentation", label: "Fragmentation" },
  ],
  pattern: [
    { key: "repetition", label: "Repetition" },
    { key: "duplication", label: "Duplication" },
    { key: "offsetpattern", label: "Offset Pattern" },
    { key: "radial", label: "Radial Repetition" },
    { key: "symmetrical", label: "Symmetrical" },
    { key: "geometric", label: "Geometric Repetition" },
  ],
  outline: [
    { key: "doubleoutline", label: "Double Outlines" },
    { key: "multistroke", label: "Multiple Strokes" },
    { key: "innerouter", label: "Inner & Outer" },
    { key: "variablestroke", label: "Variable Thickness" },
  ],
  surface: [
    { key: "gradient", label: "Gradient" },
    { key: "transparency", label: "Transparency" },
    { key: "texture", label: "Basic Texture" },
    { key: "overlay", label: "Colour Overlay" },
  ],
};

export type FxParam = "intensity" | "scale" | "angle" | "spacing" | "thickness" | "colour" | "colour2" | "opacity";

export const FX_PARAMS: Record<FxEffect, FxParam[]> = {
  extrude: ["intensity", "spacing", "angle", "colour", "opacity"],
  shadow: ["intensity", "spacing", "angle", "colour", "opacity"],
  layered: ["intensity", "spacing", "scale", "colour", "opacity"],
  offset: ["spacing", "angle", "colour", "opacity"],
  bevel: ["intensity", "angle", "thickness", "colour", "opacity"],
  wave: ["intensity", "scale", "colour", "opacity"],
  twist: ["intensity", "angle", "colour", "opacity"],
  ripple: ["intensity", "scale", "colour", "opacity"],
  warp: ["intensity", "scale", "colour", "opacity"],
  stretch: ["scale", "angle", "colour", "opacity"],
  fragmentation: ["intensity", "spacing", "colour", "opacity"],
  repetition: ["spacing", "scale", "colour", "opacity"],
  duplication: ["intensity", "spacing", "angle", "colour", "opacity"],
  offsetpattern: ["spacing", "scale", "colour", "opacity"],
  radial: ["intensity", "scale", "angle", "colour", "opacity"],
  symmetrical: ["spacing", "colour", "opacity"],
  geometric: ["spacing", "scale", "colour", "opacity"],
  doubleoutline: ["thickness", "colour", "colour2", "opacity"],
  multistroke: ["intensity", "spacing", "thickness", "colour", "opacity"],
  innerouter: ["thickness", "colour", "colour2", "opacity"],
  variablestroke: ["intensity", "thickness", "colour", "opacity"],
  gradient: ["angle", "colour", "colour2", "opacity"],
  transparency: ["opacity", "colour"],
  texture: ["intensity", "scale", "colour", "opacity"],
  overlay: ["colour", "colour2", "opacity"],
};

export interface FxParams {
  subjectType: "text" | "shape";
  text: string;
  font: string;
  fontSize: number;
  shapeType: GeoShapeType;
  shapeSize: number;

  effect: FxEffect;
  intensity: number;
  scale: number;
  angle: number;
  spacing: number;
  thickness: number;
  color: string;
  color2: string;
  opacity: number;
}

export const DEFAULT_FX_PARAMS: FxParams = {
  subjectType: "text",
  text: "AETHER",
  font: "'Inter',sans-serif",
  fontSize: 120,
  shapeType: "circle",
  shapeSize: 160,

  effect: "extrude",
  intensity: 50,
  scale: 1,
  angle: 45,
  spacing: 12,
  thickness: 3,
  color: "#345c46",
  color2: "#22d3ee",
  opacity: 1,
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function shadeHex(hex: string, amt: number): string {
  let c = (hex || "#345c46").replace("#", "");
  if (c.length === 3) c = c.split("").map((x) => x + x).join("");
  if (c.length !== 6) return hex;
  const num = parseInt(c, 16);
  let r = (num >> 16) + Math.round(255 * amt),
    g = ((num >> 8) & 0xff) + Math.round(255 * amt),
    b = (num & 0xff) + Math.round(255 * amt);
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function subjectInner(p: FxParams, fillVal: string, strokeVal: string, swVal: number, opVal: number): string {
  if (p.subjectType === "text") {
    return `<text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="${p.font}" font-size="${p.fontSize}" font-weight="700" fill="${fillVal}" ${
      strokeVal && strokeVal !== "none" ? `stroke="${strokeVal}" stroke-width="${swVal}"` : ""
    } opacity="${opVal}">${esc(p.text || "TEXT")}</text>`;
  }
  const obj = {
    type: p.shapeType,
    w: p.shapeSize,
    h: p.shapeSize,
    sides: 6,
    innerR: p.shapeSize * 0.4,
    corner: p.shapeSize * 0.08,
    ringR: 0.5,
    arcSpan: 270,
  };
  return geoLocalShape(obj as never, fillVal, strokeVal, swVal, opVal);
}

function subjectAbs(p: FxParams, fillVal: string, strokeVal: string, swVal: number, opVal: number, extraTransform = ""): string {
  return `<g transform="translate(350,250) ${extraTransform}">${subjectInner(p, fillVal, strokeVal, swVal, opVal)}</g>`;
}

function subjectFlat(p: FxParams, fillVal: string, tx: number, ty: number): string {
  const inner = subjectInner(p, fillVal, "none", 0, 1).trim();
  return inner.replace(/^<(\w+)/, `<$1 transform="translate(${tx},${ty})"`);
}

function turbFilter(id: string, baseFreq: number, numOct: number, scale: number, type: string): string {
  return `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feTurbulence type="${type}" baseFrequency="${baseFreq}" numOctaves="${numOct}" seed="7" result="turb"/><feDisplacementMap in="SourceGraphic" in2="turb" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
}

function bbox(p: FxParams): { hw: number; hh: number } {
  if (p.subjectType === "text") {
    const w = Math.max(200, (p.text || "TEXT").length * p.fontSize * 0.62);
    return { hw: w / 2 + 20, hh: p.fontSize * 0.75 };
  }
  return { hw: p.shapeSize / 2 + 20, hh: p.shapeSize / 2 + 20 };
}

interface RenderResult {
  defs: string;
  body: string;
}

const RENDERERS: Record<FxEffect, (p: FxParams) => RenderResult> = {
  extrude(p) {
    const layers = Math.max(2, Math.round(p.intensity / 8));
    const rad = (p.angle * Math.PI) / 180;
    let body = "";
    for (let i = layers; i >= 0; i--) {
      const ox = Math.cos(rad) * p.spacing * i * 0.3,
        oy = Math.sin(rad) * p.spacing * i * 0.3;
      const col = i === 0 ? p.color : shadeHex(p.color, -0.07 * i);
      body += subjectAbs(p, col, "none", 0, p.opacity, `translate(${ox},${oy})`);
    }
    return { defs: "", body };
  },
  shadow(p) {
    const blur = Math.max(0.5, p.intensity / 8),
      rad = (p.angle * Math.PI) / 180;
    const ox = Math.cos(rad) * p.spacing,
      oy = Math.sin(rad) * p.spacing;
    const defs = `<filter id="fx-blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${blur}"/></filter>`;
    const body = `<g filter="url(#fx-blur)">${subjectAbs(p, shadeHex(p.color, -0.5), "none", 0, p.opacity * 0.7, `translate(${ox},${oy})`)}</g>${subjectAbs(
      p,
      p.color,
      "none",
      0,
      1
    )}`;
    return { defs, body };
  },
  layered(p) {
    const layers = Math.max(2, Math.round(p.intensity / 10)),
      rad = (p.angle * Math.PI) / 180;
    let body = "";
    for (let i = layers; i >= 0; i--) {
      const sc = 1 + i * 0.015 * p.scale;
      const ox = Math.cos(rad) * p.spacing * i * 0.4,
        oy = Math.sin(rad) * p.spacing * i * 0.4;
      const opv = Math.max(0.05, p.opacity * (1 - i / (layers + 2)));
      const col = i === 0 ? p.color : shadeHex(p.color, i % 2 === 0 ? -0.03 * i : 0.03 * i);
      body += subjectAbs(p, col, "none", 0, opv, `translate(${ox},${oy}) scale(${sc})`);
    }
    return { defs: "", body };
  },
  offset(p) {
    const rad = (p.angle * Math.PI) / 180,
      ox = Math.cos(rad) * p.spacing,
      oy = Math.sin(rad) * p.spacing;
    const body = subjectAbs(p, shadeHex(p.color, -0.35), "none", 0, p.opacity, `translate(${ox},${oy})`) + subjectAbs(p, p.color, "none", 0, 1);
    return { defs: "", body };
  },
  bevel(p) {
    const defs = `<filter id="fx-bevel" x="-60%" y="-60%" width="220%" height="220%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${Math.max(0.5, p.thickness / 2)}" result="blur"/>
    <feSpecularLighting in="blur" surfaceScale="${Math.max(1, p.intensity / 10)}" specularConstant="0.9" specularExponent="12" lighting-color="#ffffff" result="spec"><feDistantLight azimuth="${p.angle}" elevation="55"/></feSpecularLighting>
    <feComposite in="spec" in2="SourceAlpha" operator="in" result="specc"/>
    <feComposite in="SourceGraphic" in2="specc" operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/>
  </filter>`;
    const body = `<g filter="url(#fx-bevel)">${subjectAbs(p, p.color, "none", 0, p.opacity)}</g>`;
    return { defs, body };
  },
  wave(p) {
    const defs = turbFilter("fx-wave", 0.01 * p.scale, 2, p.intensity * 0.5, "fractalNoise");
    return { defs, body: `<g filter="url(#fx-wave)">${subjectAbs(p, p.color, "none", 0, p.opacity)}</g>` };
  },
  ripple(p) {
    const defs = turbFilter("fx-ripple", 0.004 * p.scale, 1, p.intensity * 0.4, "fractalNoise");
    return { defs, body: `<g filter="url(#fx-ripple)">${subjectAbs(p, p.color, "none", 0, p.opacity)}</g>` };
  },
  warp(p) {
    const defs = turbFilter("fx-warp", 0.02 * p.scale, 3, p.intensity * 0.7, "turbulence");
    return { defs, body: `<g filter="url(#fx-warp)">${subjectAbs(p, p.color, "none", 0, p.opacity)}</g>` };
  },
  twist(p) {
    const { hw, hh } = bbox(p);
    const slices = 10,
      maxAngle = (p.intensity / 100) * 90 * (p.angle >= 180 ? -1 : 1);
    let defs = "",
      body = "";
    for (let i = 0; i < slices; i++) {
      const y0 = -hh + (2 * hh * i) / slices,
        y1 = -hh + (2 * hh * (i + 1)) / slices,
        cid = `fx-tw-${i}`;
      defs += `<clipPath id="${cid}"><rect x="${350 - hw}" y="${250 + y0}" width="${hw * 2}" height="${y1 - y0}"/></clipPath>`;
      const ang = maxAngle * ((i + 0.5) / slices - 0.5) * 2;
      body += `<g clip-path="url(#${cid})"><g transform="translate(350,250) rotate(${ang})">${subjectInner(p, p.color, "none", 0, p.opacity)}</g></g>`;
    }
    return { defs, body };
  },
  stretch(p) {
    const horiz = p.angle < 45 || p.angle > 315 || (p.angle > 135 && p.angle < 225);
    const scaleX = horiz ? Math.max(0.2, p.scale) : 1,
      scaleY = horiz ? 1 : Math.max(0.2, p.scale);
    return { defs: "", body: subjectAbs(p, p.color, "none", 0, p.opacity, `scale(${scaleX},${scaleY})`) };
  },
  fragmentation(p) {
    const { hw, hh } = bbox(p);
    const n = Math.max(2, Math.round(p.intensity / 12)),
      cellW = (hw * 2) / n,
      cellH = (hh * 2) / n,
      gap = Math.min(Math.min(cellW, cellH) * 0.5, p.spacing * 0.3);
    const rng = seededRandom(13);
    let defs = "",
      body = "";
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const x0 = -hw + c * cellW,
          y0 = -hh + r * cellH,
          cid = `fx-fr-${r}-${c}`;
        defs += `<clipPath id="${cid}"><rect x="${350 + x0 + gap / 2}" y="${250 + y0 + gap / 2}" width="${Math.max(1, cellW - gap)}" height="${Math.max(1, cellH - gap)}"/></clipPath>`;
        const jx = (rng() - 0.5) * gap * 2,
          jy = (rng() - 0.5) * gap * 2,
          jr = (rng() - 0.5) * 14;
        body += `<g clip-path="url(#${cid})"><g transform="translate(350,250) translate(${jx},${jy}) rotate(${jr})">${subjectInner(p, p.color, "none", 0, p.opacity)}</g></g>`;
      }
    return { defs, body };
  },
  repetition(p) {
    const sp = Math.max(20, p.spacing * 2),
      cols = Math.ceil(ARTBOARD_W / sp) + 1,
      rows = Math.ceil(ARTBOARD_H / sp) + 1;
    let body = "";
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) body += `<g transform="translate(${c * sp},${r * sp}) scale(${p.scale * 0.4})">${subjectInner(p, p.color, "none", 0, p.opacity)}</g>`;
    return { defs: "", body };
  },
  duplication(p) {
    const n = Math.max(1, Math.round(p.intensity / 15)),
      rad = (p.angle * Math.PI) / 180;
    let body = "";
    for (let i = n; i >= 0; i--) {
      const ox = 350 + Math.cos(rad) * p.spacing * i,
        oy = 250 + Math.sin(rad) * p.spacing * i,
        opv = Math.max(0.1, p.opacity * (1 - i * 0.12));
      body += `<g transform="translate(${ox},${oy})">${subjectInner(p, p.color, "none", 0, opv)}</g>`;
    }
    return { defs: "", body };
  },
  offsetpattern(p) {
    const sp = Math.max(20, p.spacing * 2),
      cols = Math.ceil(ARTBOARD_W / sp) + 1,
      rows = Math.ceil(ARTBOARD_H / sp) + 1;
    let body = "";
    for (let r = 0; r < rows; r++) {
      const rowOff = (r % 2) * (sp / 2);
      for (let c = 0; c < cols; c++) body += `<g transform="translate(${c * sp + rowOff},${r * sp}) scale(${p.scale * 0.4})">${subjectInner(p, p.color, "none", 0, p.opacity)}</g>`;
    }
    return { defs: "", body };
  },
  radial(p) {
    const n = Math.max(3, Math.round(p.intensity / 8)),
      R = 60 + p.scale * 60;
    let body = "";
    for (let i = 0; i < n; i++) {
      const a = (p.angle * Math.PI) / 180 + (Math.PI * 2 * i) / n,
        x = 350 + R * Math.cos(a),
        y = 250 + R * Math.sin(a);
      body += `<g transform="translate(${x},${y}) rotate(${(a * 180) / Math.PI + 90})">${subjectInner(p, p.color, "none", 0, p.opacity)}</g>`;
    }
    return { defs: "", body };
  },
  symmetrical(p) {
    const off = p.spacing;
    const body = `<g transform="translate(${350 - off},250)">${subjectInner(p, p.color, "none", 0, p.opacity)}</g><g transform="translate(${350 + off},250) scale(-1,1)">${subjectInner(
      p,
      p.color,
      "none",
      0,
      p.opacity
    )}</g>`;
    return { defs: "", body };
  },
  geometric(p) {
    const sp = Math.max(30, p.spacing * 2.5);
    let body = "";
    for (let y = sp / 2; y < ARTBOARD_H; y += sp * 0.87) {
      const rowIdx = Math.round(y / (sp * 0.87));
      for (let x = sp / 2; x < ARTBOARD_W; x += sp) {
        const xo = rowIdx % 2 === 1 ? sp / 2 : 0;
        body += `<g transform="translate(${x + xo},${y}) rotate(${(rowIdx % 2) * 30}) scale(${p.scale * 0.35})">${subjectInner(p, p.color, "none", 0, p.opacity)}</g>`;
      }
    }
    return { defs: "", body };
  },
  doubleoutline(p) {
    const body = subjectAbs(p, "none", p.color, p.thickness + 4, p.opacity * 0.6) + subjectAbs(p, "none", p.color2, Math.max(1, p.thickness * 0.4), p.opacity);
    return { defs: "", body };
  },
  multistroke(p) {
    const n = Math.max(2, Math.round(p.intensity / 15));
    let body = "";
    for (let i = n; i >= 0; i--)
      body += subjectAbs(p, "none", p.color, Math.max(0.5, p.thickness - i * 0.3), p.opacity * (1 - i * 0.1), `scale(${1 + i * 0.02 * (p.spacing / 10 || 1)})`);
    return { defs: "", body };
  },
  innerouter(p) {
    const body =
      subjectAbs(p, p.color, p.color2, p.thickness, p.opacity) + subjectAbs(p, "none", shadeHex(p.color, -0.4), Math.max(0.5, p.thickness * 0.4), p.opacity, "scale(0.92)");
    return { defs: "", body };
  },
  variablestroke(p) {
    const n = Math.max(3, Math.round(p.intensity / 12));
    let body = "";
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        w = p.thickness * (1 - t) + 0.3;
      body += subjectAbs(p, "none", p.color, w, p.opacity * (0.3 + 0.7 * t));
    }
    return { defs: "", body };
  },
  gradient(p) {
    const rad = (p.angle * Math.PI) / 180;
    const x1 = 50 - Math.cos(rad) * 50,
      y1 = 50 - Math.sin(rad) * 50,
      x2 = 50 + Math.cos(rad) * 50,
      y2 = 50 + Math.sin(rad) * 50;
    const defs = `<linearGradient id="fx-grad" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${p.color}"/><stop offset="100%" stop-color="${p.color2}"/></linearGradient>`;
    return { defs, body: subjectAbs(p, "url(#fx-grad)", "none", 0, p.opacity) };
  },
  transparency(p) {
    return { defs: "", body: subjectAbs(p, p.color, "none", 0, p.opacity) };
  },
  texture(p) {
    const mid = "fx-tex-mask";
    const defs = `<filter id="fx-tex-noise" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="${0.3 * Math.max(
      0.1,
      p.scale
    )}" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.6 0.6 0.6 0 0"/></filter><mask id="${mid}">${subjectFlat(
      p,
      "#fff",
      350,
      250
    )}</mask>`;
    const body = `${subjectAbs(p, p.color, "none", 0, p.opacity)}<g mask="url(#${mid})"><rect x="0" y="0" width="${ARTBOARD_W}" height="${ARTBOARD_H}" filter="url(#fx-tex-noise)" opacity="${
      p.intensity / 100
    }"/></g>`;
    return { defs, body };
  },
  overlay(p) {
    const body = subjectAbs(p, p.color, "none", 0, 1) + subjectAbs(p, p.color2, "none", 0, p.opacity);
    return { defs: "", body };
  },
};

export function renderEffectsMarkup(p: FxParams): string {
  const fn = RENDERERS[p.effect] || RENDERERS.transparency;
  const { defs, body } = fn(p);
  return `<defs>${defs}</defs>${body}`;
}

export function categoryForEffect(effect: FxEffect): FxCategory {
  for (const cat of Object.keys(FX_CATALOG) as FxCategory[]) {
    if (FX_CATALOG[cat].some((e) => e.key === effect)) return cat;
  }
  return "depth";
}
