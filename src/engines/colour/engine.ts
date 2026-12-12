// ─── Colour conversions (ported 1:1 from the original app) ──────────

export function hex2rgb(hex: string): { r: number; g: number; b: number } {
  let h = (hex || "#000000").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) h = "000000";
  const n = parseInt(h, 16) || 0;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgb2hex(r: number, g: number, b: number): string {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0");
  return "#" + c(r) + c(g) + c(b);
}

export function rgb2hsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0,
    s = 0;
  const l = (max + min) / 2,
    d = max - min;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

export function hsl2hex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  l = Math.max(0, Math.min(100, l)) / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c).toString(16).padStart(2, "0");
  };
  return "#" + f(0) + f(8) + f(4);
}

// ─── Harmony palette generation ──────────────────────────────────────

export type HarmonyType = "complementary" | "analogous" | "triadic" | "split" | "tetradic" | "mono";

export interface ColourSwatch {
  hex: string;
  h: number;
  s: number;
  l: number;
}

export function generateHarmony(harmony: HarmonyType, hue: number, sat: number, lit: number, count: number): ColourSwatch[] {
  let hues: number[] = [];
  if (harmony === "complementary") hues = [hue, (hue + 180) % 360];
  else if (harmony === "analogous") {
    for (let i = 0; i < count; i++) hues.push((hue + (i - Math.floor(count / 2)) * 30 + 360) % 360);
  } else if (harmony === "triadic") hues = [hue, (hue + 120) % 360, (hue + 240) % 360];
  else if (harmony === "split") hues = [hue, (hue + 150) % 360, (hue + 210) % 360];
  else if (harmony === "tetradic") hues = [hue, (hue + 90) % 360, (hue + 180) % 360, (hue + 270) % 360];
  else {
    for (let i = 0; i < count; i++) hues.push(hue);
  }

  const swatches: ColourSwatch[] = [];
  if (harmony === "mono") {
    const step = 60 / Math.max(count - 1, 1);
    for (let i = 0; i < count; i++) {
      const l = 25 + i * step;
      swatches.push({ hex: hsl2hex(hue, sat, l), h: hue, s: sat, l });
    }
  } else {
    for (const h of hues) swatches.push({ hex: hsl2hex(h, sat, lit), h, s: sat, l: lit });
  }
  return swatches;
}

export interface GradientStop {
  color: string;
  pos: number;
}

export type GradientType = "linear" | "radial";

export function gradientCSS(type: GradientType, angle: number, stops: GradientStop[]): string {
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  const stopsCSS = sorted.map((s) => `${s.color} ${s.pos}%`).join(", ");
  return type === "linear" ? `linear-gradient(${angle}deg, ${stopsCSS})` : `radial-gradient(circle, ${stopsCSS})`;
}

export function gradientSVGDef(id: string, type: GradientType, angle: number, stops: GradientStop[]): string {
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  const stopsSVG = sorted.map((s) => `<stop offset="${s.pos}%" stop-color="${s.color}"/>`).join("");
  if (type === "linear") {
    const rad = (angle * Math.PI) / 180;
    const x1 = 50 - Math.cos(rad) * 50,
      y1 = 50 - Math.sin(rad) * 50,
      x2 = 50 + Math.cos(rad) * 50,
      y2 = 50 + Math.sin(rad) * 50;
    return `<linearGradient id="${id}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopsSVG}</linearGradient>`;
  }
  return `<radialGradient id="${id}">${stopsSVG}</radialGradient>`;
}

export interface SavedPalette {
  name: string;
  colors: string[];
}

const STORAGE_KEY = "dp-saved-palettes";

export function loadSavedPalettes(): SavedPalette[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export function persistSavedPalettes(palettes: SavedPalette[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(palettes));
  } catch {
    // ignore
  }
}

export const DEFAULT_COLOUR_PARAMS = {
  harmony: "complementary" as HarmonyType,
  hue: 240,
  sat: 70,
  lit: 55,
  count: 5,
};
