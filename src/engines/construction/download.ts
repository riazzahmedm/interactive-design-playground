/** Browser-only helpers for saving generated SVG text as a file or a PNG. */

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvgText(svg: string, filename: string) {
  save(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), filename);
}

/** Rasterises standalone SVG text to PNG at `width` px wide (height follows `aspect` = h / w), on `background` if given. */
export async function downloadSvgAsPng(svg: string, width: number, aspect: number, filename: string, background?: string) {
  const height = Math.round(width * aspect);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not render the SVG to an image."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, width, height); }
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (blob) save(blob, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
