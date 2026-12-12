import type { SceneNode, CanvasSettings, ExportSettings } from "@/core/types";

/**
 * Build an SVG string from scene nodes.
 * This runs client-side — the browser serialises the live <svg> element
 * for pixel-perfect fidelity, so this helper is kept as a fallback / for
 * headless contexts.
 */
export function buildSVGString(
  nodes: SceneNode[],
  canvas: CanvasSettings
): string {
  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas.width} ${canvas.height}" width="${canvas.width}" height="${canvas.height}">`,
  ];

  if (!canvas.backgroundTransparent) {
    lines.push(
      `  <rect width="${canvas.width}" height="${canvas.height}" fill="${canvas.backgroundColor}" />`
    );
  }

  for (const node of nodes) {
    if (!node.visible) continue;
    const t = `matrix(${node.transform.join(",")})`;
    const fill = node.fill?.color ?? "none";
    const stroke = node.stroke?.color ?? "none";
    const sw = node.stroke?.width ?? 0;
    const op = node.opacity !== 1 ? ` opacity="${node.opacity}"` : "";

    switch (node.type) {
      case "path":
        lines.push(
          `  <path d="${node.d}" transform="${t}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${op} />`
        );
        break;
      case "shape":
        switch (node.shapeType) {
          case "rect":
            lines.push(
              `  <rect x="0" y="0" width="${node.width}" height="${node.height}" transform="${t}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${op} />`
            );
            break;
          case "ellipse":
            lines.push(
              `  <ellipse cx="${node.width / 2}" cy="${node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" transform="${t}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${op} />`
            );
            break;
          case "polygon":
          case "star": {
            const pts = node.points || 6;
            const cx = node.width / 2;
            const cy = node.height / 2;
            const r = Math.min(cx, cy);
            const inner =
              node.shapeType === "star" ? (node.innerRadius ?? r * 0.4) : r;
            const totalPts = node.shapeType === "star" ? pts * 2 : pts;
            const points: string[] = [];
            for (let i = 0; i < totalPts; i++) {
              const angle = (Math.PI * 2 * i) / totalPts - Math.PI / 2;
              const radius =
                node.shapeType === "star" ? (i % 2 === 0 ? r : inner) : r;
              points.push(
                `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`
              );
            }
            lines.push(
              `  <polygon points="${points.join(" ")}" transform="${t}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${op} />`
            );
            break;
          }
          case "line":
            lines.push(
              `  <line x1="0" y1="0" x2="${node.width}" y2="${node.height}" transform="${t}" stroke="${stroke || "#fff"}" stroke-width="${sw || 2}"${op} />`
            );
            break;
        }
        break;
      case "text":
        lines.push(
          `  <text transform="${t}" fill="${fill}" font-family="${node.fontFamily}" font-size="${node.fontSize}" font-weight="${node.fontWeight}"${op}>${escapeXml(node.content)}</text>`
        );
        break;
      case "image":
        lines.push(
          `  <image href="${node.src}" width="${node.width}" height="${node.height}" transform="${t}"${op} />`
        );
        break;
      case "raw":
        lines.push(`  <g transform="${t}"${op}>${node.markup}</g>`);
        break;
    }
  }

  lines.push("</svg>");
  return lines.join("\n");
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Trigger an SVG download in the browser.
 */
export function downloadSVG(
  nodes: SceneNode[],
  canvas: CanvasSettings,
  filename = "design.svg"
) {
  const svg = buildSVGString(nodes, canvas);
  const blob = new Blob([svg], { type: "image/svg+xml" });
  triggerDownload(blob, filename);
}

/**
 * Render nodes to a canvas and download as PNG.
 */
export async function downloadPNG(
  svgEl: SVGSVGElement,
  canvas: CanvasSettings,
  scale = 2,
  filename = "design.png"
) {
  // Export the artwork only: no grid, guides or selection outlines, and at true
  // size regardless of how the canvas is currently zoomed or panned.
  const copy = svgEl.cloneNode(true) as SVGSVGElement;
  copy.querySelectorAll("[data-ui]").forEach((el) => el.remove());
  copy.removeAttribute("style");
  copy.setAttribute("width", String(canvas.width));
  copy.setAttribute("height", String(canvas.height));
  const svgData = new XMLSerializer().serializeToString(copy);
  const svgBlob = new Blob([svgData], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.width = canvas.width * scale;
  img.height = canvas.height * scale;

  return new Promise<void>((resolve) => {
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = canvas.width * scale;
      c.height = canvas.height * scale;
      const ctx = c.getContext("2d")!;

      if (!canvas.backgroundTransparent) {
        ctx.fillStyle = canvas.backgroundColor;
        ctx.fillRect(0, 0, c.width, c.height);
      }

      ctx.drawImage(img, 0, 0, c.width, c.height);

      c.toBlob((blob) => {
        if (blob) {
          triggerDownload(blob, filename);
        }
        URL.revokeObjectURL(url);
        resolve();
      }, "image/png");
    };
    img.src = url;
  });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
