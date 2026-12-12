// Image Playground engine — pure canvas-pixel processing functions.
// Everything here takes an already-loaded HTMLImageElement/ImageData and a
// params object, and returns a new ImageData / draws to a destination
// canvas. No DOM lookups, no global state — safe to call from a React
// component's effect or event handler.

export interface ImageParams {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  posterizeLevels: number; // 2..16, 0 = off
  threshold: number; // 0 = off, else 1..255
  edgeDetect: boolean;
  mosaicSize: number; // 0 = off, else px
  rotate: number; // degrees
  scale: number; // %
  posX: number;
  posY: number;
  opacity: number; // 0..1
  outlineOn: boolean;
  outlineWidth: number;
  outlineColor: string;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  backgroundTransparent: boolean;
  backgroundColor: string;
}

export const DEFAULT_IMAGE_PARAMS: ImageParams = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  posterizeLevels: 0,
  threshold: 0,
  edgeDetect: false,
  mosaicSize: 0,
  rotate: 0,
  scale: 100,
  posX: 0,
  posY: 0,
  opacity: 1,
  outlineOn: false,
  outlineWidth: 2,
  outlineColor: "#ffffff",
  cropTop: 0,
  cropRight: 0,
  cropBottom: 0,
  cropLeft: 0,
  backgroundTransparent: true,
  backgroundColor: "#f4f6f2",
};

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/** Applies brightness/contrast/saturation/posterize/threshold in one pixel pass. */
function applyPixelAdjustments(data: Uint8ClampedArray, p: ImageParams) {
  const brightness = p.brightness * 2.55;
  const contrastFactor = (259 * (p.contrast + 255)) / (255 * (259 - p.contrast));
  const satFactor = 1 + p.saturation / 100;
  const posterizeStep = p.posterizeLevels > 1 ? 255 / (p.posterizeLevels - 1) : 0;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i], g = data[i + 1], b = data[i + 2];

    // brightness
    r += brightness; g += brightness; b += brightness;
    // contrast
    r = contrastFactor * (r - 128) + 128;
    g = contrastFactor * (g - 128) + 128;
    b = contrastFactor * (b - 128) + 128;
    // saturation (simple luminance-based)
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    r = gray + (r - gray) * satFactor;
    g = gray + (g - gray) * satFactor;
    b = gray + (b - gray) * satFactor;

    if (posterizeStep > 0) {
      r = Math.round(r / posterizeStep) * posterizeStep;
      g = Math.round(g / posterizeStep) * posterizeStep;
      b = Math.round(b / posterizeStep) * posterizeStep;
    }

    if (p.threshold > 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const v = lum >= p.threshold ? 255 : 0;
      r = g = b = v;
    }

    data[i] = clamp(r, 0, 255);
    data[i + 1] = clamp(g, 0, 255);
    data[i + 2] = clamp(b, 0, 255);
  }
}

/** Sobel-ish edge detect, operating on a copy of the source pixels. */
function applyEdgeDetect(src: ImageData): ImageData {
  const { width, height, data } = src;
  const out = new ImageData(width, height);
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const gx = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
  const gy = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let sx = 0, sy = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++, k++) {
          const v = gray[(y + dy) * width + (x + dx)];
          sx += v * gx[k];
          sy += v * gy[k];
        }
      }
      const mag = clamp(Math.sqrt(sx * sx + sy * sy), 0, 255);
      const idx = (y * width + x) * 4;
      out.data[idx] = out.data[idx + 1] = out.data[idx + 2] = mag;
      out.data[idx + 3] = 255;
    }
  }
  return out;
}

function applyMosaic(ctx: CanvasRenderingContext2D, width: number, height: number, size: number) {
  if (size <= 1) return;
  const small = document.createElement("canvas");
  const sw = Math.max(1, Math.round(width / size));
  const sh = Math.max(1, Math.round(height / size));
  small.width = sw;
  small.height = sh;
  const sctx = small.getContext("2d")!;
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(ctx.canvas, 0, 0, width, height, 0, 0, sw, sh);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(small, 0, 0, sw, sh, 0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
}

/**
 * Renders the source image onto `canvas` with every adjustment applied.
 * `canvas` should already be sized to the desired output dimensions.
 */
export function renderImagePreview(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  p: ImageParams
) {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!p.backgroundTransparent) {
    ctx.save();
    ctx.fillStyle = p.backgroundColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // crop (expressed as % trimmed from each side of the *source* image)
  const cw = img.naturalWidth * (1 - p.cropLeft / 100 - p.cropRight / 100);
  const ch = img.naturalHeight * (1 - p.cropTop / 100 - p.cropBottom / 100);
  const sx = img.naturalWidth * (p.cropLeft / 100);
  const sy = img.naturalHeight * (p.cropTop / 100);

  ctx.save();
  ctx.globalAlpha = p.opacity;
  ctx.translate(w / 2 + p.posX, h / 2 + p.posY);
  ctx.rotate((p.rotate * Math.PI) / 180);
  const scale = p.scale / 100;
  const drawW = cw * scale, drawH = ch * scale;
  ctx.drawImage(img, sx, sy, cw, ch, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (p.mosaicSize > 1) applyMosaic(ctx, w, h, p.mosaicSize);

  const needsPixelPass =
    p.brightness !== 0 ||
    p.contrast !== 0 ||
    p.saturation !== 0 ||
    p.posterizeLevels > 1 ||
    p.threshold > 0;

  if (needsPixelPass || p.edgeDetect) {
    let imageData = ctx.getImageData(0, 0, w, h);
    if (needsPixelPass) applyPixelAdjustments(imageData.data, p);
    if (p.edgeDetect) imageData = applyEdgeDetect(imageData);
    ctx.putImageData(imageData, 0, 0);
  }

  if (p.outlineOn) {
    ctx.save();
    ctx.strokeStyle = p.outlineColor;
    ctx.lineWidth = p.outlineWidth;
    ctx.strokeRect(p.outlineWidth / 2, p.outlineWidth / 2, w - p.outlineWidth, h - p.outlineWidth);
    ctx.restore();
  }
}

/**
 * Reads back one representative colour per mosaic cell from an already-
 * mosaic'd canvas (each cell is already a uniform block of colour after
 * `applyMosaic` ran, so sampling its center pixel is exact). Used so
 * "Send to Workspace" can hand the Mosaic technique over as true, independent
 * vector rectangles — one per cell — instead of a single flattened raster,
 * matching the original app's own documented behaviour for this technique.
 */
export function extractMosaicCells(
  canvas: HTMLCanvasElement,
  size: number
): { x: number; y: number; w: number; h: number; color: string }[] {
  const ctx = canvas.getContext("2d")!;
  const w = canvas.width, h = canvas.height;
  const cells: { x: number; y: number; w: number; h: number; color: string }[] = [];
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      const cw = Math.min(size, w - x);
      const ch = Math.min(size, h - y);
      const cx = Math.min(w - 1, x + Math.floor(cw / 2));
      const cy = Math.min(h - 1, y + Math.floor(ch / 2));
      const px = ctx.getImageData(cx, cy, 1, 1).data;
      const r = px[0], g = px[1], b = px[2], a = px[3];
      if (a < 10) continue; // skip fully-transparent cells
      const hex =
        "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
      cells.push({ x, y, w: cw, h: ch, color: hex });
    }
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
