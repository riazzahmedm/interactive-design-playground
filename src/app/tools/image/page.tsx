"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import Slider from "@/components/ui/Slider";
import ColorPicker from "@/components/ui/ColorPicker";
import { useDesignStore } from "@/core/store";
import { generateId } from "@/core/identity";
import {
  renderImagePreview,
  loadImageFile,
  DEFAULT_IMAGE_PARAMS,
  IMAGE_W,
  IMAGE_H,
  type ImageParams,
  type ImageTechnique,
  type MosaicCell,
} from "@/engines/image/engine";

type Tab = "simplify" | "adjust" | "controls";

const TECHNIQUES: { value: ImageTechnique; label: string }[] = [
  { value: "none", label: "Original" },
  { value: "grayscale", label: "Grayscale" },
  { value: "posterize", label: "Posterize" },
  { value: "threshold", label: "Silhouette" },
  { value: "edges", label: "Edge Contour" },
  { value: "mosaic", label: "Mosaic (Vector)" },
  { value: "duotone", label: "Duotone" },
];

interface Source {
  img: HTMLImageElement;
  name: string;
}

// Kept outside the component so the upload and its settings are still there
// after visiting the Workspace and coming back.
let lastSource: Source | null = null;
let lastParams: ImageParams = DEFAULT_IMAGE_PARAMS;

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function Heading({ children }: { children: string }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-3 border-t border-surface-border">
      {children}
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs text-text-primary cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-accent" />
      {label}
    </label>
  );
}

export default function ImagePage() {
  const [params, setParams] = useState<ImageParams>(lastParams);
  const [source, setSource] = useState<Source | null>(lastSource);
  const [tab, setTab] = useState<Tab>("simplify");
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cells = useRef<MosaicCell[]>([]);

  const patch = (p: Partial<ImageParams>) => setParams((prev) => ({ ...prev, ...p }));

  useEffect(() => {
    lastSource = source;
    lastParams = params;
    const c = canvasRef.current;
    if (!c) return;
    if (source) cells.current = renderImagePreview(c, source.img, params);
    else c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
  }, [source, params]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const supported = /^image\/(png|jpeg)$/.test(file.type);
    setFileError(!supported);
    if (!supported) return;
    setSource({ img: await loadImageFile(file), name: file.name });
  };

  const removeImage = () => {
    setSource(null);
    cells.current = [];
    if (fileRef.current) fileRef.current.value = "";
  };

  const dropHandlers = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      handleFile(e.dataTransfer.files[0]);
    },
  };

  const handleSendToWorkspace = () => {
    const c = canvasRef.current;
    if (!c || !source) return;
    const { canvas, addNode, addNodes } = useDesignStore.getState();
    const x = (canvas.width - IMAGE_W) / 2;
    const y = (canvas.height - IMAGE_H) / 2;

    // Mosaic goes over as true vector rectangles, one per cell.
    if (params.technique === "mosaic") {
      const groupId = generateId();
      addNodes(
        cells.current.map((cell) => ({
          id: generateId(),
          name: "Mosaic Cell",
          groupId,
          type: "shape" as const,
          shapeType: "rect" as const,
          transform: [1, 0, 0, 1, x + cell.x, y + cell.y] as [number, number, number, number, number, number],
          opacity: (cell.alpha * params.opacity) / 100,
          locked: false,
          visible: true,
          width: cell.w,
          height: cell.h,
          fill: { color: cell.color },
        }))
      );
      return;
    }

    addNode({
      id: generateId(),
      name: "Image",
      type: "image",
      transform: [1, 0, 0, 1, x, y],
      opacity: 1,
      locked: false,
      visible: true,
      src: c.toDataURL("image/png"),
      width: IMAGE_W,
      height: IMAGE_H,
      naturalWidth: source.img.naturalWidth,
      naturalHeight: source.img.naturalHeight,
    });
  };

  const exportPNG = () => {
    canvasRef.current?.toBlob((blob) => blob && download(blob, "image-playground.png"), "image/png");
  };

  const exportSVG = () => {
    const c = canvasRef.current;
    if (!c) return;
    let body: string;
    if (params.technique === "mosaic") {
      const opacity = params.opacity / 100;
      body = cells.current
        .map(
          (cell) =>
            `<rect x="${cell.x}" y="${cell.y}" width="${cell.w}" height="${cell.h}" fill="${cell.color}" fill-opacity="${(cell.alpha * opacity).toFixed(2)}"/>`
        )
        .join("");
      if (!params.backgroundTransparent) {
        body = `<rect width="${IMAGE_W}" height="${IMAGE_H}" fill="${params.backgroundColor}"/>${body}`;
      }
    } else {
      body = `<image href="${c.toDataURL("image/png")}" width="${IMAGE_W}" height="${IMAGE_H}"/>`;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${IMAGE_W} ${IMAGE_H}" width="${IMAGE_W}" height="${IMAGE_H}">${body}</svg>`;
    download(new Blob([svg], { type: "image/svg+xml" }), "image-playground.svg");
  };

  const t = params.technique;

  const controls = (
    <div className="space-y-4">
      <div className="flex lg:flex-col gap-1">
        {(["simplify", "adjust", "controls"] as const).map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 text-left px-3 py-2 rounded-lg text-[11px] font-semibold uppercase tracking-wider transition-colors ${
              tab === key ? "bg-accent-soft text-accent" : "text-text-secondary hover:bg-surface-overlay"
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {tab === "simplify" && (
        <>
          <Heading>Visual Interpretation</Heading>
          <div className="grid grid-cols-2 gap-1.5">
            {TECHNIQUES.map((o) => (
              <button
                key={o.value}
                onClick={() => patch({ technique: o.value })}
                className={`px-1 py-2 text-[11px] rounded-md border transition-colors ${
                  t === o.value
                    ? "border-accent bg-accent-soft text-text-primary font-semibold"
                    : "border-surface-border bg-surface-overlay text-text-secondary hover:border-accent hover:text-text-primary"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>

          {t === "posterize" && (
            <Slider label="Colour Levels" min={2} max={8} value={params.posterizeLevels} onChange={(v) => patch({ posterizeLevels: v })} />
          )}
          {t === "threshold" && (
            <>
              <Slider label="Threshold" min={0} max={255} value={params.threshold} onChange={(v) => patch({ threshold: v })} />
              <ColorPicker label="Shape Colour" value={params.thresholdFg} onChange={(v) => patch({ thresholdFg: v })} />
              <ColorPicker label="Ground Colour" value={params.thresholdBg} onChange={(v) => patch({ thresholdBg: v })} />
            </>
          )}
          {t === "edges" && (
            <>
              <Slider label="Edge Sensitivity" min={10} max={200} value={params.edgeSensitivity} onChange={(v) => patch({ edgeSensitivity: v })} />
              <ColorPicker label="Line Colour" value={params.edgeFg} onChange={(v) => patch({ edgeFg: v })} />
              <ColorPicker label="Background" value={params.edgeBg} onChange={(v) => patch({ edgeBg: v })} />
            </>
          )}
          {t === "mosaic" && (
            <>
              <Slider label="Cell Size" min={6} max={48} value={params.mosaicSize} onChange={(v) => patch({ mosaicSize: v })} unit="px" />
              <p className="text-[10px] text-text-secondary leading-relaxed">
                Mosaic is the only technique exported as true editable vector rectangles — every cell becomes an
                independent SVG shape in the Workspace.
              </p>
            </>
          )}
          {t === "duotone" && (
            <>
              <ColorPicker label="Shadows" value={params.duotoneDark} onChange={(v) => patch({ duotoneDark: v })} />
              <ColorPicker label="Highlights" value={params.duotoneLight} onChange={(v) => patch({ duotoneLight: v })} />
            </>
          )}

          <Heading>Outline Overlay</Heading>
          <Check label="Add contour outline" checked={params.outlineOn} onChange={(v) => patch({ outlineOn: v })} />
          <ColorPicker label="Outline Colour" value={params.outlineColor} onChange={(v) => patch({ outlineColor: v })} />
          <Slider label="Outline Weight" min={1} max={6} value={params.outlineWidth} onChange={(v) => patch({ outlineWidth: v })} unit="px" />
        </>
      )}

      {tab === "adjust" && (
        <>
          <Heading>Position &amp; Scale</Heading>
          <Slider label="Scale" min={20} max={250} value={params.scale} onChange={(v) => patch({ scale: v })} unit="%" />
          <Slider label="Rotate" min={-180} max={180} value={params.rotate} onChange={(v) => patch({ rotate: v })} unit="°" />
          <Slider label="Position X" min={-250} max={250} value={params.posX} onChange={(v) => patch({ posX: v })} />
          <Slider label="Position Y" min={-200} max={200} value={params.posY} onChange={(v) => patch({ posY: v })} />
          <Slider label="Opacity" min={0} max={100} value={params.opacity} onChange={(v) => patch({ opacity: v })} unit="%" />

          <Heading>Crop (%)</Heading>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Slider label="Top" min={0} max={45} value={params.cropTop} onChange={(v) => patch({ cropTop: v })} />
            <Slider label="Bottom" min={0} max={45} value={params.cropBottom} onChange={(v) => patch({ cropBottom: v })} />
            <Slider label="Left" min={0} max={45} value={params.cropLeft} onChange={(v) => patch({ cropLeft: v })} />
            <Slider label="Right" min={0} max={45} value={params.cropRight} onChange={(v) => patch({ cropRight: v })} />
          </div>

          <Heading>Background</Heading>
          <Check label="Transparent background" checked={params.backgroundTransparent} onChange={(v) => patch({ backgroundTransparent: v })} />
          <ColorPicker label="Background Colour" value={params.backgroundColor} onChange={(v) => patch({ backgroundColor: v })} />
        </>
      )}

      {tab === "controls" && (
        <>
          <Heading>Colour &amp; Contrast</Heading>
          <Slider label="Brightness" min={-100} max={100} value={params.brightness} onChange={(v) => patch({ brightness: v })} />
          <Slider label="Contrast" min={-100} max={100} value={params.contrast} onChange={(v) => patch({ contrast: v })} />
          <Slider label="Saturation" min={0} max={200} value={params.saturation} onChange={(v) => patch({ saturation: v })} unit="%" />
          <Check label="Invert colours" checked={params.invert} onChange={(v) => patch({ invert: v })} />
        </>
      )}
    </div>
  );

  const inputPanel = (
    <div className="space-y-3">
      <Heading>Upload Image</Heading>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        {...dropHandlers}
        className={`w-full rounded-xl border-2 border-dashed px-3 py-6 text-center transition-colors hover:border-accent ${
          dragging ? "border-accent bg-accent/10" : "border-surface-border"
        }`}
      >
        <div className="text-2xl text-accent mb-1">⤓</div>
        <p className="text-xs text-text-secondary leading-relaxed">
          <b className="text-text-primary">Click to upload</b> or drag &amp; drop
          <br />
          PNG or JPG
        </p>
      </button>
      {fileError && <p className="text-[11px] text-red-400">That file type isn&apos;t supported. Use a PNG or JPG.</p>}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg"
        onChange={(e) => handleFile(e.target.files?.[0])}
        className="hidden"
      />
      {source && (
        <>
          <div className="flex justify-between gap-2 text-[11px] text-text-secondary">
            <span className="shrink-0">
              {source.img.naturalWidth} × {source.img.naturalHeight}
            </span>
            <span className="truncate">{source.name}</span>
          </div>
          <button onClick={removeImage} className="w-full py-2 text-xs rounded-md bg-surface-overlay hover:bg-surface-border">
            Remove Image
          </button>
        </>
      )}
      {!source && (
        <p className="text-[11px] text-text-primary">Upload an image to turn on Send to Workspace.</p>
      )}
      <p className="text-[11px] text-text-secondary leading-relaxed">
        Upload a photo or graphic, then explore simplified vector-style interpretations of it — not just filters, but
        genuinely different visual readings of the same source.
      </p>
    </div>
  );

  const exportButtons = source ? (
    <>
      {[["PNG", exportPNG] as const, ["SVG", exportSVG] as const].map(([label, onClick]) => (
        <button
          key={label}
          onClick={onClick}
          className="px-3 py-2 text-xs font-medium rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border"
        >
          {label}
        </button>
      ))}
    </>
  ) : null;

  return (
    <ToolLayout
      title="Image Playground"
      controls={controls}
      properties={inputPanel}
      propertiesTitle="Input"
      // On narrow screens only one panel shows, so start on the upload box.
      defaultPanel={source ? "controls" : "properties"}
      actions={exportButtons}
      onSendToWorkspace={handleSendToWorkspace}
      sendDisabled={!source}
    >
      <div className="w-full h-full" {...dropHandlers}>
        <ArtboardFrame label="Artboard — Image" width={IMAGE_W} height={IMAGE_H} enableWheelZoom>
          <canvas ref={canvasRef} width={IMAGE_W} height={IMAGE_H} className="block w-full h-full" />
          {!source && (
            <div className="absolute inset-0 flex items-center justify-center text-center text-text-secondary">
              <div>
                <p className="text-base mb-1">Upload an image to begin</p>
                <p className="text-[13px]">Drop a PNG or JPG anywhere on this canvas</p>
              </div>
            </div>
          )}
        </ArtboardFrame>
      </div>
    </ToolLayout>
  );
}
