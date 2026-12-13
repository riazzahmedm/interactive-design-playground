"use client";

import { useMemo, useState } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import Slider from "@/components/ui/Slider";
import ColorPicker from "@/components/ui/ColorPicker";
import Select from "@/components/ui/Select";
import { useDesignStore } from "@/core/store";
import { generateId, IDENTITY_MATRIX } from "@/core/identity";
import type { RawNode } from "@/core/types";
import {
  DEFAULT_FX_PARAMS,
  renderEffectsMarkup,
  categoryForEffect,
  FX_CATALOG,
  FX_PARAMS,
  ARTBOARD_W,
  ARTBOARD_H,
  type FxParams,
  type FxCategory,
  type FxEffect,
  type FxParam,
} from "@/engines/effects/engine";

const SHAPE_OPTIONS = [
  { value: "circle", label: "Circle" },
  { value: "square", label: "Square" },
  { value: "triangle", label: "Triangle" },
  { value: "polygon", label: "Polygon" },
  { value: "star", label: "Star" },
  { value: "ring", label: "Ring" },
];

const FONT_OPTIONS = [
  { value: "'Inter',sans-serif", label: "Inter" },
  { value: "'Arial',sans-serif", label: "Arial" },
  { value: "'Georgia',serif", label: "Georgia" },
  { value: "'Courier New',monospace", label: "Courier New" },
  { value: "'Impact',sans-serif", label: "Impact" },
];

export default function EffectsPage() {
  const [params, setParams] = useState<FxParams>(DEFAULT_FX_PARAMS);
  const [category, setCategory] = useState<FxCategory>(categoryForEffect(DEFAULT_FX_PARAMS.effect));
  const { addNode } = useDesignStore();

  const patch = (p: Partial<FxParams>) => setParams((prev) => ({ ...prev, ...p }));

  const markup = useMemo(() => renderEffectsMarkup(params), [params]);
  const visibleParams = useMemo<Set<FxParam>>(() => new Set(FX_PARAMS[params.effect] || []), [params.effect]);

  const setCategoryAndEffect = (cat: FxCategory) => {
    setCategory(cat);
    const list = FX_CATALOG[cat];
    if (!list.find((e) => e.key === params.effect)) {
      patch({ effect: list[0].key });
    }
  };

  const handleSendToWorkspace = () => {
    const node: RawNode = {
      id: generateId(),
      type: "raw",
      name: "Effects",
      transform: IDENTITY_MATRIX,
      opacity: 1,
      locked: false,
      visible: true,
      markup,
      width: ARTBOARD_W,
      height: ARTBOARD_H,
    };
    addNode(node);
  };

  const handleExportSVG = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ARTBOARD_W} ${ARTBOARD_H}" width="${ARTBOARD_W}" height="${ARTBOARD_H}"><rect width="${ARTBOARD_W}" height="${ARTBOARD_H}" fill="#0a0a0a"/>${markup}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "effects.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPNG = async () => {
    const svgEl = document.querySelector(".fx-artboard svg") as SVGSVGElement | null;
    if (!svgEl) return;
    const data = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([data], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const c = document.createElement("canvas");
      c.width = ARTBOARD_W * scale;
      c.height = ARTBOARD_H * scale;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => {
        if (b) {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(b);
          a.download = "effects.png";
          a.click();
        }
        URL.revokeObjectURL(url);
      }, "image/png");
    };
    img.src = url;
  };

  const controls = (
    <div className="space-y-4">
      <Select
        label="Effect Category"
        value={category}
        options={[
          { value: "depth", label: "A. Depth Effects" },
          { value: "distortion", label: "B. Distortion Effects" },
          { value: "pattern", label: "C. Pattern Effects" },
          { value: "outline", label: "D. Outline Effects" },
          { value: "surface", label: "E. Surface Effects" },
        ]}
        onChange={(v) => setCategoryAndEffect(v as FxCategory)}
      />

      <div className="flex flex-wrap gap-1.5">
        {FX_CATALOG[category].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => patch({ effect: key as FxEffect })}
            className={`px-2 py-1 text-[11px] rounded transition-colors ${
              params.effect === key ? "bg-accent text-on-accent" : "bg-surface-overlay text-text-secondary hover:text-text-primary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="pt-3 border-t border-surface-border space-y-4">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Parameters</h4>

        {visibleParams.has("intensity") && (
          <Slider label="Intensity" min={1} max={100} value={params.intensity} onChange={(v) => patch({ intensity: v })} />
        )}
        {visibleParams.has("scale") && (
          <Slider label="Scale" min={0.1} max={5} step={0.1} value={params.scale} onChange={(v) => patch({ scale: v })} unit="×" />
        )}
        {visibleParams.has("angle") && (
          <Slider label="Angle / Direction" min={0} max={360} value={params.angle} onChange={(v) => patch({ angle: v })} unit="°" />
        )}
        {visibleParams.has("spacing") && (
          <Slider label="Spacing" min={0} max={150} value={params.spacing} onChange={(v) => patch({ spacing: v })} unit="px" />
        )}
        {visibleParams.has("thickness") && (
          <Slider label="Thickness" min={0} max={20} step={0.5} value={params.thickness} onChange={(v) => patch({ thickness: v })} unit="px" />
        )}
        {visibleParams.has("colour") && <ColorPicker label="Colour" value={params.color} onChange={(v) => patch({ color: v })} />}
        {visibleParams.has("colour2") && <ColorPicker label="Secondary Colour" value={params.color2} onChange={(v) => patch({ color2: v })} />}
        {visibleParams.has("opacity") && (
          <Slider label="Opacity" min={0} max={1} step={0.05} value={params.opacity} onChange={(v) => patch({ opacity: v })} />
        )}
      </div>
    </div>
  );

  const subjectPanel = (
    <div className="space-y-4">
      <Select
        label="Apply Effect To"
        value={params.subjectType}
        options={[
          { value: "text", label: "Text" },
          { value: "shape", label: "Shape" },
        ]}
        onChange={(v) => patch({ subjectType: v as FxParams["subjectType"] })}
      />

      {params.subjectType === "text" && (
        <>
          <div className="space-y-1">
            <label className="text-xs text-text-secondary">Text</label>
            <input
              type="text"
              value={params.text}
              onChange={(e) => patch({ text: e.target.value })}
              className="w-full px-2 py-1.5 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary"
            />
          </div>
          <Select label="Font" value={params.font} options={FONT_OPTIONS} onChange={(v) => patch({ font: v })} />
          <Slider label="Font Size" min={30} max={220} value={params.fontSize} onChange={(v) => patch({ fontSize: v })} unit="px" />
        </>
      )}

      {params.subjectType === "shape" && (
        <>
          <Select label="Shape" value={params.shapeType} options={SHAPE_OPTIONS} onChange={(v) => patch({ shapeType: v as FxParams["shapeType"] })} />
          <Slider label="Size" min={40} max={300} value={params.shapeSize} onChange={(v) => patch({ shapeSize: v })} unit="px" />
        </>
      )}
    </div>
  );

  return (
    <ToolLayout title="Visual Effects" controls={controls} properties={subjectPanel} onSendToWorkspace={handleSendToWorkspace}>
      <div className="flex flex-col h-full">
        <div className="flex-1 min-h-0 fx-artboard">
          <ArtboardFrame label="Artboard — Effects" width={ARTBOARD_W} height={ARTBOARD_H}>
            <svg
              viewBox={`0 0 ${ARTBOARD_W} ${ARTBOARD_H}`}
              width={ARTBOARD_W}
              height={ARTBOARD_H}
              style={{ background: "#0a0a0a", display: "block" }}
              dangerouslySetInnerHTML={{ __html: markup }}
            />
          </ArtboardFrame>
        </div>
        <div className="shrink-0 flex flex-wrap gap-2 px-3 py-2 border-t border-surface-border bg-surface-raised">
          <button onClick={handleExportSVG} className="px-3 py-1.5 text-xs rounded-md bg-accent/20 text-accent hover:bg-accent/30 transition-colors">
            Export SVG
          </button>
          <button onClick={handleExportPNG} className="px-3 py-1.5 text-xs rounded-md bg-accent/20 text-accent hover:bg-accent/30 transition-colors">
            Export PNG
          </button>
        </div>
      </div>
    </ToolLayout>
  );
}
