"use client";

import { useEffect, useRef, useState } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import Slider from "@/components/ui/Slider";
import ColorPicker from "@/components/ui/ColorPicker";
import { useDesignStore } from "@/core/store";
import { generateId, IDENTITY_MATRIX } from "@/core/identity";
import type { ImageNode, ShapeNode } from "@/core/types";
import {
  renderImagePreview,
  loadImageFile,
  extractMosaicCells,
  DEFAULT_IMAGE_PARAMS,
  type ImageParams,
} from "@/engines/image/engine";

export default function ImagePage() {
  const [params, setParams] = useState<ImageParams>(DEFAULT_IMAGE_PARAMS);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { addNode, addNodes, canvas } = useDesignStore();

  const patch = (p: Partial<ImageParams>) => setParams((prev) => ({ ...prev, ...p }));

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !img) return;
    c.width = canvas.width;
    c.height = canvas.height;
    renderImagePreview(c, img, params);
  }, [img, params, canvas.width, canvas.height]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const loaded = await loadImageFile(file);
    setImg(loaded);
  };

  const handleSendToWorkspace = () => {
    const c = canvasRef.current;
    if (!c || !img) return;

    // Mosaic is the one technique that goes over as true, independent vector
    // rectangles — one per cell — rather than a flattened raster, matching
    // the original app's own documented behaviour for this technique.
    if (params.mosaicSize > 1) {
      const cells = extractMosaicCells(c, params.mosaicSize);
      const shapes: ShapeNode[] = cells.map((cell) => ({
        id: generateId(),
        name: "Mosaic Cell",
        type: "shape",
        shapeType: "rect",
        transform: [1, 0, 0, 1, cell.x, cell.y],
        opacity: params.opacity,
        locked: false,
        visible: true,
        width: cell.w,
        height: cell.h,
        fill: { color: cell.color },
      }));
      addNodes(shapes);
      return;
    }

    const node: ImageNode = {
      id: generateId(),
      name: "Image",
      type: "image",
      transform: IDENTITY_MATRIX,
      opacity: 1,
      locked: false,
      visible: true,
      src: c.toDataURL("image/png"),
      width: c.width,
      height: c.height,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    };
    addNode(node);
  };

  const controls = (
    <div className="space-y-5">
      <div>
        <label className="text-xs text-text-secondary mb-1.5 block">Source image</label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="text-xs w-full file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-accent file:text-white file:text-xs file:font-medium file:cursor-pointer cursor-pointer"
        />
      </div>

      {img && (
        <>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
            Adjust
          </div>
          <Slider label="Brightness" min={-100} max={100} value={params.brightness} onChange={(v) => patch({ brightness: v })} />
          <Slider label="Contrast" min={-100} max={100} value={params.contrast} onChange={(v) => patch({ contrast: v })} />
          <Slider label="Saturation" min={-100} max={100} value={params.saturation} onChange={(v) => patch({ saturation: v })} />

          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
            Position &amp; Scale
          </div>
          <Slider label="Scale" min={10} max={300} value={params.scale} onChange={(v) => patch({ scale: v })} unit="%" />
          <Slider label="Rotate" min={-180} max={180} value={params.rotate} onChange={(v) => patch({ rotate: v })} unit="°" />
          <Slider label="Position X" min={-300} max={300} value={params.posX} onChange={(v) => patch({ posX: v })} />
          <Slider label="Position Y" min={-300} max={300} value={params.posY} onChange={(v) => patch({ posY: v })} />
          <Slider label="Opacity" min={0} max={100} value={Math.round(params.opacity * 100)} onChange={(v) => patch({ opacity: v / 100 })} unit="%" />

          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
            Crop
          </div>
          <Slider label="Top" min={0} max={45} value={params.cropTop} onChange={(v) => patch({ cropTop: v })} unit="%" />
          <Slider label="Right" min={0} max={45} value={params.cropRight} onChange={(v) => patch({ cropRight: v })} unit="%" />
          <Slider label="Bottom" min={0} max={45} value={params.cropBottom} onChange={(v) => patch({ cropBottom: v })} unit="%" />
          <Slider label="Left" min={0} max={45} value={params.cropLeft} onChange={(v) => patch({ cropLeft: v })} unit="%" />

          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
            Background
          </div>
          <div className="flex items-center gap-2">
            <input
              id="imgBgTransparent"
              type="checkbox"
              checked={params.backgroundTransparent}
              onChange={(e) => patch({ backgroundTransparent: e.target.checked })}
              className="accent-accent"
            />
            <label htmlFor="imgBgTransparent" className="text-xs text-text-primary">Transparent background</label>
          </div>
          {!params.backgroundTransparent && (
            <ColorPicker label="Background Colour" value={params.backgroundColor} onChange={(v) => patch({ backgroundColor: v })} />
          )}

          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
            Stylise
          </div>
          <Slider label="Posterize" min={0} max={16} value={params.posterizeLevels} onChange={(v) => patch({ posterizeLevels: v })} />
          <Slider label="Threshold" min={0} max={255} value={params.threshold} onChange={(v) => patch({ threshold: v })} />
          <Slider label="Mosaic" min={0} max={40} value={params.mosaicSize} onChange={(v) => patch({ mosaicSize: v })} unit="px" />
          {params.mosaicSize > 1 && (
            <p className="text-[10px] text-text-secondary leading-relaxed">
              Mosaic is the only technique sent to the Workspace as true editable vector
              rectangles — every cell becomes an independent shape.
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              id="edge"
              type="checkbox"
              checked={params.edgeDetect}
              onChange={(e) => patch({ edgeDetect: e.target.checked })}
              className="accent-accent"
            />
            <label htmlFor="edge" className="text-xs text-text-primary">Edge detect</label>
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
            Outline
          </div>
          <div className="flex items-center gap-2">
            <input
              id="outline"
              type="checkbox"
              checked={params.outlineOn}
              onChange={(e) => patch({ outlineOn: e.target.checked })}
              className="accent-accent"
            />
            <label htmlFor="outline" className="text-xs text-text-primary">Show outline</label>
          </div>
          {params.outlineOn && (
            <>
              <Slider label="Outline Width" min={1} max={20} value={params.outlineWidth} onChange={(v) => patch({ outlineWidth: v })} unit="px" />
              <ColorPicker label="Outline Colour" value={params.outlineColor} onChange={(v) => patch({ outlineColor: v })} />
            </>
          )}
        </>
      )}
    </div>
  );

  return (
    <ToolLayout
      title="Image Playground"
      controls={controls}
      onSendToWorkspace={img ? handleSendToWorkspace : undefined}
    >
      {img ? (
        <ArtboardFrame label="Artboard — Image" width={canvas.width} height={canvas.height} enableWheelZoom>
          <canvas ref={canvasRef} className="w-full h-full" />
        </ArtboardFrame>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-surface overflow-hidden">
          <div className="text-center text-text-secondary text-sm">
            <p className="mb-1">No image loaded</p>
            <p className="text-xs">Choose a source image from the left panel to begin.</p>
          </div>
        </div>
      )}
    </ToolLayout>
  );
}
