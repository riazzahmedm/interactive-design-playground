import { seededRandom } from "@/core/identity";

// ─── Params ──────────────────────────────────────────────────────────
// One flat params object mirrors every control in the published app's
// Typography page (Transform tab + Effects tab + Grid Type tab + the
// right-hand Text panel), so the UI can bind directly to it.

export type XformType =
  | "none"
  | "arc"
  | "circle"
  | "wave"
  | "spiral"
  | "rotate-chars"
  | "stretch"
  | "distort"
  | "repeat"
  | "layered"
  | "path";

export type EffectType =
  | "none"
  | "outline"
  | "shadow"
  | "extrude"
  | "gradient"
  | "neon"
  | "glitch"
  | "geometric"
  | "double-stroke";

export type RepeatLayout = "vertical" | "radial" | "scale" | "grid";
export type PathShape = "sine" | "zigzag" | "steps" | "loop";
export type GeoEffectShape = "circle-mask" | "diamond" | "hex" | "underline-geo";

export interface TypographyParams {
  // Text panel
  text: string;
  font: string;
  weight: number;
  size: number;
  letterSpacing: number;
  lineHeight: number;
  align: "start" | "middle" | "end";
  posX: number;
  posY: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;

  // Transform tab
  xform: XformType;
  arcRadius: number;
  arcStartAngle: number;
  circleRadius: number;
  circleOffset: number;
  waveAmplitude: number;
  waveFrequency: number;
  spiralStartRadius: number;
  spiralGrowth: number;
  rotatePerChar: number;
  rotateAlternate: boolean;
  stretchScaleX: number;
  stretchScaleY: number;
  stretchSkewX: number;
  distortAmount: number;
  distortSeed: number;
  repeatCount: number;
  repeatLayout: RepeatLayout;
  repeatSpacing: number;
  layeredCount: number;
  layeredOffsetX: number;
  layeredOffsetY: number;
  layeredBackColor: string;
  pathShape: PathShape;
  pathAmplitude: number;
  pathWavelength: number;

  // Effects tab
  effect: EffectType;
  outlineStrokeWidth: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowColor: string;
  shadowOpacity: number;
  extrudeDepth: number;
  extrudeDirection: "br" | "bl" | "down" | "right";
  extrudeColor: string;
  gradientStart: string;
  gradientEnd: string;
  gradientAngle: number;
  neonGlowSize: number;
  neonGlowColor: string;
  glitchOffset: number;
  glitchColor1: string;
  glitchColor2: string;
  geoEffectShape: GeoEffectShape;
  geoEffectSize: number;
  geoEffectColor: string;
  doubleStrokeInner: number;
  doubleStrokeOuter: number;
  doubleStrokeColor: string;

  // Grid Type tab
  gridType: "square" | "pixel" | "modular" | "circular" | "geometric";
  gridTypeSize: number; // cells per side
  gridCellSize: number; // px
  gridStrokeWidth: number;
  gridFillColor: string;
  gridLineColor: string;
}

export const DEFAULT_TYPOGRAPHY_PARAMS: TypographyParams = {
  text: "Design",
  font: "Inter",
  weight: 700,
  size: 72,
  letterSpacing: 0,
  lineHeight: 1.2,
  align: "middle",
  posX: 350,
  posY: 250,
  fill: "#ffffff",
  stroke: "#345c46",
  strokeWidth: 0,
  opacity: 1,

  xform: "none",
  arcRadius: 180,
  arcStartAngle: -90,
  circleRadius: 160,
  circleOffset: 0,
  waveAmplitude: 40,
  waveFrequency: 2,
  spiralStartRadius: 30,
  spiralGrowth: 8,
  rotatePerChar: 15,
  rotateAlternate: false,
  stretchScaleX: 1,
  stretchScaleY: 1,
  stretchSkewX: 0,
  distortAmount: 20,
  distortSeed: 42,
  repeatCount: 5,
  repeatLayout: "vertical",
  repeatSpacing: 60,
  layeredCount: 5,
  layeredOffsetX: 3,
  layeredOffsetY: 3,
  layeredBackColor: "#312e81",
  pathShape: "sine",
  pathAmplitude: 60,
  pathWavelength: 200,

  effect: "none",
  outlineStrokeWidth: 3,
  shadowOffsetX: 4,
  shadowOffsetY: 4,
  shadowColor: "#312e81",
  shadowOpacity: 0.6,
  extrudeDepth: 8,
  extrudeDirection: "br",
  extrudeColor: "#312e81",
  gradientStart: "#345c46",
  gradientEnd: "#ec4899",
  gradientAngle: 0,
  neonGlowSize: 6,
  neonGlowColor: "#345c46",
  glitchOffset: 4,
  glitchColor1: "#ff0000",
  glitchColor2: "#00ffff",
  geoEffectShape: "circle-mask",
  geoEffectSize: 1,
  geoEffectColor: "#345c46",
  doubleStrokeInner: 2,
  doubleStrokeOuter: 5,
  doubleStrokeColor: "#312e81",

  gridType: "square",
  gridTypeSize: 8,
  gridCellSize: 30,
  gridStrokeWidth: 1,
  gridFillColor: "#345c46",
  gridLineColor: "#2a2a2a",
};

const ARTBOARD_W = 700;
const ARTBOARD_H = 500;

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

interface CharPos {
  x: number;
  y: number;
  rot?: number;
}

/** A single <text> element as a raw-markup string fragment. */
function mkText(
  p: TypographyParams,
  x: number,
  y: number,
  line: string,
  effectFill: string,
  effectStroke: string,
  extra = ""
): string {
  return `<text x="${x}" y="${y}" font-family="${p.font}" font-size="${p.size}" font-weight="${p.weight}" letter-spacing="${p.letterSpacing}" ${effectFill} ${effectStroke} opacity="${p.opacity}" text-anchor="${p.align}" dominant-baseline="middle" ${extra}>${esc(line)}</text>`;
}

function placeChars(
  p: TypographyParams,
  chars: string[],
  positions: CharPos[],
  effectFill: string,
  effectStroke: string
): string {
  let h = "";
  for (let i = 0; i < chars.length && i < positions.length; i++) {
    const pos = positions[i];
    const rotAttr =
      pos.rot !== undefined ? ` transform="rotate(${pos.rot},${pos.x},${pos.y})"` : "";
    h += `<text x="${pos.x}" y="${pos.y}" font-family="${p.font}" font-size="${p.size}" font-weight="${p.weight}" letter-spacing="${p.letterSpacing}" ${effectFill} ${effectStroke} opacity="${p.opacity}" text-anchor="middle" dominant-baseline="middle"${rotAttr}>${esc(chars[i])}</text>`;
  }
  return h;
}

/** Replays a block of <text ...>...</text> markup with attribute overrides — the
 *  string-level stand-in for the original's cloneNode()-based post-effects. */
function remapTexts(
  html: string,
  mutate: (attrs: Record<string, string>, content: string) => Record<string, string> | null
): string {
  const re = /<text\s+([^>]*?)\s*>([\s\S]*?)<\/text>/g;
  let out = "";
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const [, attrStr, content] = m;
    const attrs: Record<string, string> = {};
    const attrRe = /([\w-]+)="([^"]*)"/g;
    let am: RegExpExecArray | null;
    while ((am = attrRe.exec(attrStr))) attrs[am[1]] = am[2];
    const next = mutate({ ...attrs }, content);
    if (next) {
      const attrText = Object.entries(next)
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
      out += `<text ${attrText}>${content}</text>`;
    }
  }
  return out;
}

/** Main generator — everything except Grid Type mode. Returns inner SVG markup
 * (defs + body) for a 700x500 artboard, matching the published app 1:1. */
export function renderTypographyMarkup(p: TypographyParams): string {
  const lines = p.text.split("\n");
  let defs = "";
  let html = "";

  let effectFill = `fill="${p.fill}"`;
  let effectStroke =
    p.strokeWidth > 0 ? `stroke="${p.stroke}" stroke-width="${p.strokeWidth}"` : 'stroke="none"';

  if (p.effect === "gradient") {
    const rad = (p.gradientAngle * Math.PI) / 180;
    const x1 = 50 - 50 * Math.cos(rad),
      y1 = 50 - 50 * Math.sin(rad),
      x2 = 50 + 50 * Math.cos(rad),
      y2 = 50 + 50 * Math.sin(rad);
    defs += `<defs><linearGradient id="tg" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"><stop offset="0%" stop-color="${p.gradientStart}"/><stop offset="100%" stop-color="${p.gradientEnd}"/></linearGradient></defs>`;
    effectFill = 'fill="url(#tg)"';
  } else if (p.effect === "outline") {
    effectFill = 'fill="none"';
    effectStroke = `stroke="${p.fill}" stroke-width="${p.outlineStrokeWidth}"`;
  } else if (p.effect === "double-stroke") {
    effectStroke = `stroke="${p.doubleStrokeColor}" stroke-width="${p.doubleStrokeOuter}"`;
  }

  if (p.xform === "none") {
    lines.forEach((line, i) => {
      const y = p.posY - ((lines.length - 1) * p.size * p.lineHeight) / 2 + i * p.size * p.lineHeight;
      const x = p.align === "middle" ? p.posX : p.align === "end" ? p.posX + 150 : p.posX - 150;
      html += mkText(p, x, y, line, effectFill, effectStroke);
    });
  } else if (p.xform === "arc") {
    const r = p.arcRadius,
      startA = p.arcStartAngle;
    const chars = lines.join(" ").split("");
    const charAngle = ((p.size * 0.8) / r) * (180 / Math.PI);
    const totalAngle = chars.length * charAngle;
    const positions = chars.map((_, i) => {
      const a = ((startA - totalAngle / 2 + i * charAngle) * Math.PI) / 180;
      return { x: p.posX + r * Math.cos(a), y: p.posY + r * Math.sin(a), rot: (a * 180) / Math.PI + 90 };
    });
    html += placeChars(p, chars, positions, effectFill, effectStroke);
  } else if (p.xform === "circle") {
    const r = p.circleRadius,
      off = p.circleOffset;
    const chars = lines.join(" ").split("");
    const step = 360 / chars.length;
    const positions = chars.map((_, i) => {
      const a = ((off + i * step - 90) * Math.PI) / 180;
      return { x: p.posX + r * Math.cos(a), y: p.posY + r * Math.sin(a), rot: off + i * step };
    });
    html += placeChars(p, chars, positions, effectFill, effectStroke);
  } else if (p.xform === "wave") {
    const amp = p.waveAmplitude,
      freq = p.waveFrequency;
    const chars = lines.join(" ").split("");
    const totalW = chars.length * p.size * 0.6;
    const positions = chars.map((_, i) => {
      const t = i / chars.length;
      return { x: p.posX - totalW / 2 + i * p.size * 0.6, y: p.posY + amp * Math.sin(t * Math.PI * 2 * freq) };
    });
    html += placeChars(p, chars, positions, effectFill, effectStroke);
  } else if (p.xform === "spiral") {
    const startR = p.spiralStartRadius,
      growth = p.spiralGrowth;
    const chars = lines.join(" ").split("");
    const positions = chars.map((_, i) => {
      const a = i * 0.4;
      const r = startR + i * growth;
      return { x: p.posX + r * Math.cos(a), y: p.posY + r * Math.sin(a), rot: (a * 180) / Math.PI + 90 };
    });
    html += placeChars(p, chars, positions, effectFill, effectStroke);
  } else if (p.xform === "rotate-chars") {
    const rpc = p.rotatePerChar,
      alt = p.rotateAlternate;
    const chars = lines.join(" ").split("");
    const totalW = chars.length * p.size * 0.6;
    const positions = chars.map((_, i) => {
      const rot = alt ? (i % 2 === 0 ? rpc : -rpc) : rpc * i;
      return { x: p.posX - totalW / 2 + i * p.size * 0.6, y: p.posY, rot };
    });
    html += placeChars(p, chars, positions, effectFill, effectStroke);
  } else if (p.xform === "stretch") {
    const { stretchScaleX: sx, stretchScaleY: sy, stretchSkewX: skx } = p;
    lines.forEach((line, i) => {
      const y = p.posY - ((lines.length - 1) * p.size * p.lineHeight) / 2 + i * p.size * p.lineHeight;
      html += `<g transform="translate(${p.posX},${y}) scale(${sx},${sy}) skewX(${skx}) translate(${-p.posX},${-y})">${mkText(
        p,
        p.posX,
        y,
        line,
        effectFill,
        effectStroke
      )}</g>`;
    });
  } else if (p.xform === "distort") {
    const dist = p.distortAmount;
    const rng = seededRandom(p.distortSeed);
    const chars = lines.join(" ").split("");
    const totalW = chars.length * p.size * 0.6;
    const positions = chars.map((_, i) => ({
      x: p.posX - totalW / 2 + i * p.size * 0.6 + (rng() - 0.5) * dist,
      y: p.posY + (rng() - 0.5) * dist,
      rot: (rng() - 0.5) * dist * 0.8,
    }));
    html += placeChars(p, chars, positions, effectFill, effectStroke);
  } else if (p.xform === "repeat") {
    const cnt = p.repeatCount,
      lay = p.repeatLayout,
      sp = p.repeatSpacing;
    for (let n = 0; n < cnt; n++) {
      let tx = p.posX,
        ty = p.posY,
        rot = 0,
        sc = 1,
        alpha = p.opacity;
      if (lay === "vertical") {
        ty = p.posY - ((cnt - 1) * sp) / 2 + n * sp;
        alpha = p.opacity * (1 - n * 0.06);
      } else if (lay === "radial") {
        const a = (n / cnt) * Math.PI * 2 - Math.PI / 2;
        tx = p.posX + sp * Math.cos(a);
        ty = p.posY + sp * Math.sin(a);
        rot = (a * 180) / Math.PI + 90;
      } else if (lay === "scale") {
        sc = 1 - n * 0.12;
        alpha = p.opacity * (1 - n * 0.08);
      } else if (lay === "grid") {
        const cols = Math.ceil(Math.sqrt(cnt));
        tx = p.posX - ((cols - 1) * sp) / 2 + (n % cols) * sp;
        ty = p.posY - (Math.floor((cnt - 1) / cols) * sp) / 2 + Math.floor(n / cols) * sp;
      }
      lines.forEach((line, i) => {
        const ly = ty + i * p.size * p.lineHeight;
        html += `<g transform="translate(${tx},${ly}) rotate(${rot}) scale(${sc})" opacity="${alpha}"><text x="0" y="0" font-family="${p.font}" font-size="${p.size}" font-weight="${p.weight}" letter-spacing="${p.letterSpacing}" ${effectFill} ${effectStroke} text-anchor="middle" dominant-baseline="middle">${esc(
          line
        )}</text></g>`;
      });
    }
  } else if (p.xform === "layered") {
    const cnt = p.layeredCount,
      ox = p.layeredOffsetX,
      oy = p.layeredOffsetY,
      bc = p.layeredBackColor;
    for (let n = cnt - 1; n >= 0; n--) {
      const isBack = n > 0;
      const lx = p.posX + n * ox,
        lyBase = p.posY + n * oy;
      const layFill = isBack ? `fill="${bc}"` : effectFill;
      const layOp = isBack ? p.opacity * (0.3 + 0.7 * (1 - n / cnt)) : p.opacity;
      lines.forEach((line, i) => {
        const ly = lyBase - ((lines.length - 1) * p.size * p.lineHeight) / 2 + i * p.size * p.lineHeight;
        html += `<text x="${lx}" y="${ly}" font-family="${p.font}" font-size="${p.size}" font-weight="${p.weight}" letter-spacing="${p.letterSpacing}" ${layFill} ${effectStroke} opacity="${layOp}" text-anchor="${p.align}" dominant-baseline="middle">${esc(
          line
        )}</text>`;
      });
    }
  } else if (p.xform === "path") {
    const { pathShape: shape, pathAmplitude: amp, pathWavelength: wl } = p;
    let pathD = "";
    const W = 600,
      steps = 100;
    for (let i = 0; i <= steps; i++) {
      const x = 50 + (i / steps) * W,
        t = i / steps;
      let y = p.posY;
      if (shape === "sine") y = p.posY + amp * Math.sin(t * Math.PI * 2 * (W / wl));
      else if (shape === "zigzag") y = p.posY + amp * (2 * Math.abs((2 * ((t * W) / wl % 1)) - 1) - 1);
      else if (shape === "steps") y = p.posY + amp * (Math.floor(((t * W) / wl) * 4) % 2 === 0 ? -1 : 1) * 0.5;
      else if (shape === "loop") y = p.posY + amp * Math.sin(t * Math.PI * 4) * Math.cos(t * Math.PI * 2);
      pathD += `${i === 0 ? "M" : "L"} ${x},${y} `;
    }
    defs += `<defs><path id="tp" d="${pathD}" fill="none"/></defs>`;
    html += `<text font-family="${p.font}" font-size="${p.size}" font-weight="${p.weight}" letter-spacing="${p.letterSpacing}" ${effectFill} ${effectStroke} opacity="${p.opacity}"><textPath href="#tp">${esc(
      lines.join(" ")
    )}</textPath></text>`;
    html += `<path d="${pathD}" fill="none" stroke="rgba(122,22,255,.15)" stroke-width="1" stroke-dasharray="4,4"/>`;
  }

  // Post-processing effects (string-level analogue of cloneNode-and-offset)
  if (p.effect === "shadow" && p.xform !== "path") {
    const { shadowOffsetX: shx, shadowOffsetY: shy, shadowColor: shc, shadowOpacity: shop } = p;
    const shadow = remapTexts(html, (attrs) => {
      attrs.fill = shc;
      attrs.stroke = "none";
      attrs.opacity = String(shop);
      attrs.x = String(parseFloat(attrs.x || "0") + shx);
      attrs.y = String(parseFloat(attrs.y || "0") + shy);
      return attrs;
    });
    html = shadow + html;
  } else if (p.effect === "extrude" && p.xform !== "path") {
    const depth = p.extrudeDepth,
      dir = p.extrudeDirection,
      exc = p.extrudeColor;
    let dx = 1,
      dy = 1;
    if (dir === "bl") {
      dx = -1;
      dy = 1;
    } else if (dir === "down") {
      dx = 0;
      dy = 1;
    } else if (dir === "right") {
      dx = 1;
      dy = 0;
    }
    let extrude = "";
    for (let d = depth; d >= 1; d--) {
      extrude += remapTexts(html, (attrs) => {
        attrs.fill = exc;
        attrs.stroke = "none";
        attrs.opacity = "0.7";
        attrs.x = String(parseFloat(attrs.x || "0") + d * dx);
        attrs.y = String(parseFloat(attrs.y || "0") + d * dy);
        return attrs;
      });
    }
    html = extrude + html;
  } else if (p.effect === "neon") {
    const gs = p.neonGlowSize,
      gc = p.neonGlowColor;
    let glow = "";
    for (let g = 3; g >= 1; g--) {
      glow += remapTexts(html, (attrs) => {
        attrs.fill = "none";
        attrs.stroke = gc;
        attrs["stroke-width"] = String(gs * g * 0.6);
        attrs.opacity = String(0.15 / g);
        return attrs;
      });
    }
    html = glow + html;
  } else if (p.effect === "glitch") {
    const go = p.glitchOffset,
      gc1 = p.glitchColor1,
      gc2 = p.glitchColor2;
    let glitch = "";
    glitch += remapTexts(html, (attrs) => {
      const a = { ...attrs };
      a.fill = gc1;
      a.stroke = "none";
      a.opacity = "0.7";
      a.x = String(parseFloat(a.x || "0") - go);
      return a;
    });
    glitch += remapTexts(html, (attrs) => {
      const a = { ...attrs };
      a.fill = gc2;
      a.stroke = "none";
      a.opacity = "0.7";
      a.x = String(parseFloat(a.x || "0") + go);
      return a;
    });
    html = glitch + html;
  } else if (p.effect === "geometric") {
    const gs = p.geoEffectShape,
      gsz = p.geoEffectSize,
      gc = p.geoEffectColor;
    const r = p.size * gsz;
    let geoHtml = "";
    if (gs === "circle-mask") geoHtml = `<circle cx="${p.posX}" cy="${p.posY}" r="${r}" fill="none" stroke="${gc}" stroke-width="2"/>`;
    else if (gs === "diamond") {
      const pts = `${p.posX},${p.posY - r} ${p.posX + r},${p.posY} ${p.posX},${p.posY + r} ${p.posX - r},${p.posY}`;
      geoHtml = `<polygon points="${pts}" fill="none" stroke="${gc}" stroke-width="2"/>`;
    } else if (gs === "hex") {
      let pts = "";
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts += `${p.posX + r * Math.cos(a)},${p.posY + r * Math.sin(a)} `;
      }
      geoHtml = `<polygon points="${pts}" fill="none" stroke="${gc}" stroke-width="2"/>`;
    } else if (gs === "underline-geo") {
      geoHtml = `<line x1="${p.posX - r}" y1="${p.posY + p.size * 0.5}" x2="${p.posX + r}" y2="${p.posY + p.size * 0.5}" stroke="${gc}" stroke-width="3"/><circle cx="${p.posX - r}" cy="${p.posY + p.size * 0.5}" r="4" fill="${gc}"/><circle cx="${p.posX + r}" cy="${p.posY + p.size * 0.5}" r="4" fill="${gc}"/>`;
    }
    html = geoHtml + html;
  } else if (p.effect === "double-stroke") {
    const inner = p.doubleStrokeInner;
    const innerHtml = remapTexts(html, (attrs) => {
      attrs.stroke = p.fill;
      attrs["stroke-width"] = String(inner);
      return attrs;
    });
    html = html + innerHtml;
  }

  return defs + html;
}

/** Grid Type mode — a drawable pixel/modular/circular/geometric grid. */
export function renderGridTypographyMarkup(p: TypographyParams, gridCells: number[]): string {
  const sz = p.gridTypeSize,
    cs = p.gridCellSize,
    gsw = p.gridStrokeWidth;
  const fillC = p.gridFillColor,
    gridC = p.gridLineColor;
  const totalW = sz * cs,
    totalH = sz * cs;
  const ox = (ARTBOARD_W - totalW) / 2,
    oy = (ARTBOARD_H - totalH) / 2;
  let html = "";

  if (p.gridType === "square" || p.gridType === "pixel") {
    const isSolid = p.gridType === "pixel";
    for (let r = 0; r < sz; r++)
      for (let c = 0; c < sz; c++) {
        const x = ox + c * cs,
          y = oy + r * cs;
        const on = gridCells[r * sz + c];
        html += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" fill="${on ? fillC : "none"}" stroke="${gridC}" stroke-width="${gsw}"/>`;
        if (on && isSolid) html += `<rect x="${x + 1}" y="${y + 1}" width="${cs - 2}" height="${cs - 2}" fill="${fillC}" rx="1"/>`;
      }
  } else if (p.gridType === "modular") {
    const sub = 2;
    for (let r = 0; r < sz; r++)
      for (let c = 0; c < sz; c++) {
        const x = ox + c * cs,
          y = oy + r * cs;
        const on = gridCells[r * sz + c];
        html += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" fill="none" stroke="${gridC}" stroke-width="${gsw}"/>`;
        if (on) html += `<rect x="${x + 2}" y="${y + 2}" width="${cs - 4}" height="${cs - 4}" fill="${fillC}" rx="2"/>`;
        for (let i = 1; i < sub; i++) {
          html += `<line x1="${x + (i * cs) / sub}" y1="${y}" x2="${x + (i * cs) / sub}" y2="${y + cs}" stroke="${gridC}" stroke-width="${gsw * 0.3}" opacity="0.3"/>`;
          html += `<line x1="${x}" y1="${y + (i * cs) / sub}" x2="${x + cs}" y2="${y + (i * cs) / sub}" stroke="${gridC}" stroke-width="${gsw * 0.3}" opacity="0.3"/>`;
        }
      }
  } else if (p.gridType === "circular") {
    const cx = ARTBOARD_W / 2,
      cy = ARTBOARD_H / 2,
      maxR = Math.min(totalW, totalH) / 2;
    const rings = sz,
      segs = sz * 2;
    for (let r = 1; r <= rings; r++) {
      const rd = (r * maxR) / rings;
      html += `<circle cx="${cx}" cy="${cy}" r="${rd}" fill="none" stroke="${gridC}" stroke-width="${gsw}"/>`;
    }
    for (let s = 0; s < segs; s++) {
      const a = (Math.PI * 2 * s) / segs;
      html += `<line x1="${cx}" y1="${cy}" x2="${cx + maxR * Math.cos(a)}" y2="${cy + maxR * Math.sin(a)}" stroke="${gridC}" stroke-width="${gsw * 0.5}" opacity="0.4"/>`;
    }
    for (let r = 0; r < rings; r++)
      for (let s = 0; s < Math.min(segs, gridCells.length - r * segs); s++) {
        const idx = r * segs + s;
        if (idx >= gridCells.length || !gridCells[idx]) continue;
        const r1 = (r * maxR) / rings,
          r2 = ((r + 1) * maxR) / rings;
        const a1 = (Math.PI * 2 * s) / segs,
          a2 = (Math.PI * 2 * (s + 1)) / segs;
        const d = `M ${cx + r1 * Math.cos(a1)},${cy + r1 * Math.sin(a1)} A ${r1},${r1} 0 0,1 ${cx + r1 * Math.cos(a2)},${cy + r1 * Math.sin(a2)} L ${cx + r2 * Math.cos(a2)},${cy + r2 * Math.sin(a2)} A ${r2},${r2} 0 0,0 ${cx + r2 * Math.cos(a1)},${cy + r2 * Math.sin(a1)} Z`;
        html += `<path d="${d}" fill="${fillC}" opacity="0.8"/>`;
      }
  } else if (p.gridType === "geometric") {
    for (let r = 0; r < sz; r++)
      for (let c = 0; c < sz; c++) {
        const x = ox + c * cs,
          y = oy + r * cs;
        const on = gridCells[r * sz + c];
        html += `<rect x="${x}" y="${y}" width="${cs}" height="${cs}" fill="none" stroke="${gridC}" stroke-width="${gsw}"/>`;
        if (on) {
          const cx2 = x + cs / 2,
            cy2 = y + cs / 2;
          html += `<polygon points="${cx2},${y + 2} ${x + cs - 2},${cy2} ${cx2},${y + cs - 2} ${x + 2},${cy2}" fill="${fillC}"/>`;
        }
        html += `<line x1="${x}" y1="${y}" x2="${x + cs}" y2="${y + cs}" stroke="${gridC}" stroke-width="${gsw * 0.2}" opacity="0.2"/>`;
        html += `<line x1="${x + cs}" y1="${y}" x2="${x}" y2="${y + cs}" stroke="${gridC}" stroke-width="${gsw * 0.2}" opacity="0.2"/>`;
      }
  }

  return html;
}

// ─── Grid-cell helpers (clear / invert / mirror / letter presets) ────

export function makeGridCells(size: number, previous?: number[]): number[] {
  if (previous && previous.length === size * size) return previous;
  return new Array(size * size).fill(0);
}

export function gridClear(size: number): number[] {
  return new Array(size * size).fill(0);
}

export function gridInvert(cells: number[]): number[] {
  return cells.map((c) => (c ? 0 : 1));
}

export function gridMirrorH(cells: number[], size: number): number[] {
  const next = [...cells];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < Math.floor(size / 2); c++) {
      const mi = r * size + (size - 1 - c);
      next[mi] = cells[r * size + c];
    }
  return next;
}

export function gridMirrorV(cells: number[], size: number): number[] {
  const next = [...cells];
  for (let c = 0; c < size; c++)
    for (let r = 0; r < Math.floor(size / 2); r++) {
      const mi = (size - 1 - r) * size + c;
      next[mi] = cells[r * size + c];
    }
  return next;
}

const LETTER_PATTERNS: Record<string, number[][]> = {
  A: [
    [0, 1, 1, 1, 1, 1, 0, 0],
    [1, 0, 0, 0, 0, 0, 1, 0],
    [1, 0, 0, 0, 0, 0, 1, 0],
    [1, 1, 1, 1, 1, 1, 1, 0],
    [1, 0, 0, 0, 0, 0, 1, 0],
    [1, 0, 0, 0, 0, 0, 1, 0],
    [1, 0, 0, 0, 0, 0, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  B: [
    [1, 1, 1, 1, 1, 0, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 1, 1, 1, 1, 0, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  E: [
    [1, 1, 1, 1, 1, 1, 0, 0],
    [1, 0, 0, 0, 0, 0, 0, 0],
    [1, 0, 0, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 0, 0, 0],
    [1, 0, 0, 0, 0, 0, 0, 0],
    [1, 0, 0, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 1, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  H: [
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 0, 1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
};

export function gridPresetLetter(ch: "A" | "B" | "E" | "H", size: number): number[] {
  const cells = new Array(size * size).fill(0);
  const pattern = LETTER_PATTERNS[ch];
  if (pattern && size === 8) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) cells[r * 8 + c] = pattern[r][c];
  }
  return cells;
}

export const ARTBOARD_WIDTH = ARTBOARD_W;
export const ARTBOARD_HEIGHT = ARTBOARD_H;
