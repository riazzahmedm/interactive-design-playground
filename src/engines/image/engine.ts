// Image Playground engine, ported from the original single-file app.
// Pure canvas-pixel processing: no DOM lookups and no global state.

export const IMAGE_W = 700;
export const IMAGE_H = 500;

export type ImageTechnique =
  | "none"
  | "grayscale"
  | "posterize"
  | "threshold"
  | "edges"
  | "mosaic"
  | "duotone";

export interface ImageParams {
  technique: ImageTechnique;
  // per-technique options
  posterizeLevels: number; // 2..8
  threshold: number; // 0..255
  thresholdFg: string;
  thresholdBg: string;
  edgeSensitivity: number; // 10..200
  edgeFg: string;
  edgeBg: string;
  mosaicSize: number; // 6..48 px
  duotoneDark: string;
  duotoneLight: string;
  // contour outline
  outlineOn: boolean;
  outlineWidth: number;
  outlineColor: string;
  // position and scale
  scale: number; // %
  rotate: number; // degrees
  posX: number;
  posY: number;
  opacity: number; // 0..100
  cropTop: number; // %
  cropBottom: number;
  cropLeft: number;
  cropRight: number;
  backgroundTransparent: boolean;
  backgroundColor: string;
  // colour and contrast
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // 0..200 %
  invert: boolean;
}

export const DEFAULT_IMAGE_PARAMS: ImageParams = {
  technique: "none",
  posterizeLevels: 4,
  threshold: 128,
  thresholdFg: "#09090b",
  thresholdBg: "#f4f6f2",
  edgeSensitivity: 60,
  edgeFg: "#09090b",
  edgeBg: "#f4f6f2",
  mosaicSize: 18,
  duotoneDark: "#1a3b2b",
  duotoneLight: "#e6eae2",
  outlineOn: false,
  outlineWidth: 2,
  outlineColor: "#09090b",
  scale: 100,
  rotate: 0,
  posX: 0,
  posY: 0,
  opacity: 100,
  cropTop: 0,
  cropBottom: 0,
  cropLeft: 0,
  cropRight: 0,
  backgroundTransparent: true,
  backgroundColor: "#f4f6f2",
  brightness: 0,
  contrast: 0,
  saturation: 100,
  invert: false,
};

export interface MosaicCell {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string; // hex
  alpha: number; // 0..1
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16) || 0;
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

const toHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

const luminance = (data: Uint8ClampedArray, i: number) =>
  0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

function applyPixelOps(data: Uint8ClampedArray, p: ImageParams) {
  const sat = p.saturation / 100;
  const cf = (259 * (p.contrast + 255)) / (255 * (259 - p.contrast));
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] + p.brightness;
    let g = data[i + 1] + p.brightness;
    let b = data[i + 2] + p.brightness;
    r = cf * (r - 128) + 128;
    g = cf * (g - 128) + 128;
    b = cf * (b - 128) + 128;
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * sat;
    g = gray + (g - gray) * sat;
    b = gray + (b - gray) * sat;
    if (p.invert) {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }
    data[i] = r; // Uint8ClampedArray clamps to 0..255
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

function sobelMask(data: Uint8ClampedArray, w: number, h: number, threshold: number) {
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) gray[p] = luminance(data, i);
  const mask = new Uint8Array(w * h);
  const gx = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
  const gy = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let sx = 0, sy = 0, k = 0;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++, k++) {
          const v = gray[(y + j) * w + (x + i)];
          sx += v * gx[k];
          sy += v * gy[k];
        }
      }
      mask[y * w + x] = Math.sqrt(sx * sx + sy * sy) > threshold ? 1 : 0;
    }
  }
  return mask;
}

function setRgb(data: Uint8ClampedArray, i: number, c: { r: number; g: number; b: number }) {
  data[i] = c.r;
  data[i + 1] = c.g;
  data[i + 2] = c.b;
}

function applyTechnique(data: Uint8ClampedArray, w: number, h: number, p: ImageParams) {
  if (p.technique === "grayscale") {
    for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = luminance(data, i);
  } else if (p.technique === "posterize") {
    const step = 255 / (p.posterizeLevels - 1);
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(Math.round(data[i + c] / step) * step);
    }
  } else if (p.technique === "threshold") {
    const fg = hexToRgb(p.thresholdFg), bg = hexToRgb(p.thresholdBg);
    for (let i = 0; i < data.length; i += 4) setRgb(data, i, luminance(data, i) < p.threshold ? fg : bg);
  } else if (p.technique === "duotone") {
    const dk = hexToRgb(p.duotoneDark), lt = hexToRgb(p.duotoneLight);
    for (let i = 0; i < data.length; i += 4) {
      const l = luminance(data, i) / 255;
      data[i] = dk.r + (lt.r - dk.r) * l;
      data[i + 1] = dk.g + (lt.g - dk.g) * l;
      data[i + 2] = dk.b + (lt.b - dk.b) * l;
    }
  } else if (p.technique === "edges") {
    const fg = hexToRgb(p.edgeFg), bg = hexToRgb(p.edgeBg);
    const mask = sobelMask(data, w, h, p.edgeSensitivity);
    for (let px = 0; px < mask.length; px++) setRgb(data, px * 4, mask[px] ? fg : bg);
  }
}

/**
 * Renders the image onto `canvas`. Returns the mosaic cells when the technique
 * is "mosaic" (an empty list otherwise), so they can be exported as vectors.
 */
export function renderImagePreview(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  p: ImageParams
): MosaicCell[] {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const W = canvas.width, H = canvas.height;
  const cells: MosaicCell[] = [];
  const fillBackground = () => {
    if (p.backgroundTransparent) return;
    ctx.fillStyle = p.backgroundColor;
    ctx.fillRect(0, 0, W, H);
  };

  ctx.clearRect(0, 0, W, H);
  fillBackground();

  const nw = img.naturalWidth, nh = img.naturalHeight;
  const sx = nw * (p.cropLeft / 100);
  const sy = nh * (p.cropTop / 100);
  const sw = Math.max(1, nw * (1 - (p.cropLeft + p.cropRight) / 100));
  const sh = Math.max(1, nh * (1 - (p.cropTop + p.cropBottom) / 100));

  // Fit the cropped image inside a 560 x 380 box, then apply the user's scale.
  const baseW = 560, baseH = 380, ar = sw / sh;
  let drawW = baseW, drawH = baseH;
  if (ar > baseW / baseH) drawH = baseW / ar;
  else drawW = baseH * ar;
  drawW *= p.scale / 100;
  drawH *= p.scale / 100;

  ctx.save();
  ctx.translate(W / 2 + p.posX, H / 2 + p.posY);
  ctx.rotate((p.rotate * Math.PI) / 180);
  ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const imageData = ctx.getImageData(0, 0, W, H);
  applyPixelOps(imageData.data, p);

  if (p.technique !== "mosaic") {
    applyTechnique(imageData.data, W, H, p);
    ctx.putImageData(imageData, 0, 0);
  } else {
    ctx.clearRect(0, 0, W, H);
    fillBackground();
    const d = imageData.data, size = p.mosaicSize;
    for (let y = 0; y < H; y += size) {
      for (let x = 0; x < W; x += size) {
        const cw = Math.min(size, W - x), ch = Math.min(size, H - y);
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let yy = y; yy < y + ch; yy++) {
          for (let xx = x; xx < x + cw; xx++) {
            const i = (yy * W + xx) * 4;
            r += d[i];
            g += d[i + 1];
            b += d[i + 2];
            a += d[i + 3];
            n++;
          }
        }
        r = Math.round(r / n);
        g = Math.round(g / n);
        b = Math.round(b / n);
        a = a / n / 255;
        if (a < 0.08) continue;
        ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
        ctx.fillRect(x, y, cw, ch);
        cells.push({ x, y, w: cw, h: ch, color: toHex(r, g, b), alpha: a });
      }
    }
  }

  if (p.outlineOn) {
    const mask = sobelMask(ctx.getImageData(0, 0, W, H).data, W, H, 60);
    ctx.fillStyle = p.outlineColor;
    const width = p.outlineWidth;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (mask[y * W + x]) ctx.fillRect(x - width / 2, y - width / 2, width, width);
      }
    }
  }

  if (p.opacity < 100) {
    const tmp = document.createElement("canvas");
    tmp.width = W;
    tmp.height = H;
    tmp.getContext("2d")!.drawImage(canvas, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = p.opacity / 100;
    ctx.drawImage(tmp, 0, 0);
    ctx.globalAlpha = 1;
  }

  return cells;
}

export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
