"use client";

import { useMemo, useRef, useState } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import Slider from "@/components/ui/Slider";
import ColorPicker from "@/components/ui/ColorPicker";
import Select from "@/components/ui/Select";
import { FONT_GROUPS } from "@/core/fonts";
import { useDesignStore } from "@/core/store";
import { generateId, IDENTITY_MATRIX } from "@/core/identity";
import type { RawNode } from "@/core/types";
import {
  DEFAULT_TYPOGRAPHY_PARAMS,
  renderTypographyMarkup,
  renderGridTypographyMarkup,
  makeGridCells,
  gridClear,
  gridInvert,
  gridMirrorH,
  gridMirrorV,
  gridPresetLetter,
  ARTBOARD_WIDTH,
  ARTBOARD_HEIGHT,
  type TypographyParams,
} from "@/engines/typography/engine";

type Tab = "transform" | "effects" | "gridtype";

const XFORM_OPTIONS = [
  { value: "none", label: "None (Standard)" },
  { value: "arc", label: "Curved / Arc Text" },
  { value: "circle", label: "Circular Text" },
  { value: "wave", label: "Wave Text" },
  { value: "spiral", label: "Spiral Text" },
  { value: "rotate-chars", label: "Rotated Characters" },
  { value: "stretch", label: "Stretched Typography" },
  { value: "distort", label: "Distorted Typography" },
  { value: "repeat", label: "Repeated Pattern" },
  { value: "layered", label: "Layered Typography" },
  { value: "path", label: "Text Along Path" },
];

const EFFECT_OPTIONS = [
  { value: "none", label: "None" },
  { value: "outline", label: "Outline Text" },
  { value: "shadow", label: "Shadow Effect" },
  { value: "extrude", label: "Extruded / 3D Text" },
  { value: "gradient", label: "Gradient Fill" },
  { value: "neon", label: "Neon Glow" },
  { value: "glitch", label: "Glitch / Offset" },
  { value: "geometric", label: "Geometric Treatment" },
  { value: "double-stroke", label: "Double Stroke" },
];

const GRID_TYPE_OPTIONS = [
  { value: "square", label: "Square Grid" },
  { value: "pixel", label: "Pixel Grid" },
  { value: "modular", label: "Modular Grid" },
  { value: "circular", label: "Circular Grid" },
  { value: "geometric", label: "Geometric Grid" },
];

export default function TypographyPage() {
  const [tab, setTab] = useState<Tab>("transform");
  const [params, setParams] = useState<TypographyParams>(DEFAULT_TYPOGRAPHY_PARAMS);
  const [gridCells, setGridCells] = useState<number[]>(() => makeGridCells(DEFAULT_TYPOGRAPHY_PARAMS.gridTypeSize));
  const draggingRef = useRef(false);
  const paintValRef = useRef(1);
  const { addNode } = useDesignStore();

  const patch = (p: Partial<TypographyParams>) => setParams((prev) => ({ ...prev, ...p }));

  const resizeGrid = (size: number) => {
    patch({ gridTypeSize: size });
    setGridCells((prev) => makeGridCells(size, prev.length === size * size ? prev : undefined));
  };

  const markup = useMemo(
    () => (tab === "gridtype" ? renderGridTypographyMarkup(params, gridCells) : renderTypographyMarkup(params)),
    [tab, params, gridCells]
  );

  const handleSendToWorkspace = () => {
    const node: RawNode = {
      id: generateId(),
      type: "raw",
      name: "Typography",
      transform: IDENTITY_MATRIX,
      opacity: 1,
      locked: false,
      visible: true,
      markup,
      width: ARTBOARD_WIDTH,
      height: ARTBOARD_HEIGHT,
    };
    addNode(node);
  };

  const handleExportSVG = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ARTBOARD_WIDTH} ${ARTBOARD_HEIGHT}" width="${ARTBOARD_WIDTH}" height="${ARTBOARD_HEIGHT}"><rect width="${ARTBOARD_WIDTH}" height="${ARTBOARD_HEIGHT}" fill="#0a0a0a"/>${markup}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "typography.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPNG = async () => {
    const svgEl = document.querySelector(".typo-artboard svg") as SVGSVGElement | null;
    if (!svgEl) return;
    const data = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([data], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const c = document.createElement("canvas");
      c.width = ARTBOARD_WIDTH * scale;
      c.height = ARTBOARD_HEIGHT * scale;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => {
        if (b) {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(b);
          a.download = "typography.png";
          a.click();
        }
        URL.revokeObjectURL(url);
      }, "image/png");
    };
    img.src = url;
  };

  const sideNav = (
    <div className="flex gap-1 p-1 bg-surface-overlay rounded-lg mb-4">
      {(["transform", "effects", "gridtype"] as Tab[]).map((t) => (
        <button
          key={t}
          onClick={() => setTab(t)}
          className={`flex-1 py-1.5 text-xs rounded-md transition-colors capitalize ${
            tab === t ? "bg-accent text-on-accent" : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {t === "gridtype" ? "Grid Type" : t}
        </button>
      ))}
    </div>
  );

  const transformPanel = (
    <div className="space-y-4">
      <Select
        label="Transformation"
        value={params.xform}
        options={XFORM_OPTIONS}
        onChange={(v) => patch({ xform: v as TypographyParams["xform"] })}
      />

      {params.xform === "arc" && (
        <>
          <Slider label="Radius" min={50} max={400} value={params.arcRadius} onChange={(v) => patch({ arcRadius: v })} />
          <Slider label="Start Angle" min={-180} max={180} step={5} value={params.arcStartAngle} onChange={(v) => patch({ arcStartAngle: v })} unit="°" />
        </>
      )}
      {params.xform === "circle" && (
        <>
          <Slider label="Radius" min={40} max={300} value={params.circleRadius} onChange={(v) => patch({ circleRadius: v })} />
          <Slider label="Start Offset" min={0} max={360} step={5} value={params.circleOffset} onChange={(v) => patch({ circleOffset: v })} unit="°" />
        </>
      )}
      {params.xform === "wave" && (
        <>
          <Slider label="Amplitude" min={5} max={120} value={params.waveAmplitude} onChange={(v) => patch({ waveAmplitude: v })} />
          <Slider label="Frequency" min={0.5} max={8} step={0.5} value={params.waveFrequency} onChange={(v) => patch({ waveFrequency: v })} />
        </>
      )}
      {params.xform === "spiral" && (
        <>
          <Slider label="Start Radius" min={10} max={100} value={params.spiralStartRadius} onChange={(v) => patch({ spiralStartRadius: v })} />
          <Slider label="Growth" min={1} max={20} step={0.5} value={params.spiralGrowth} onChange={(v) => patch({ spiralGrowth: v })} />
        </>
      )}
      {params.xform === "rotate-chars" && (
        <>
          <Slider label="Rotation Per Char" min={-45} max={45} value={params.rotatePerChar} onChange={(v) => patch({ rotatePerChar: v })} unit="°" />
          <div className="flex items-center gap-2">
            <input type="checkbox" id="rchar-alt" checked={params.rotateAlternate} onChange={(e) => patch({ rotateAlternate: e.target.checked })} className="accent-accent" />
            <label htmlFor="rchar-alt" className="text-xs text-text-primary">Alternate direction</label>
          </div>
        </>
      )}
      {params.xform === "stretch" && (
        <>
          <Slider label="Scale X" min={0.2} max={4} step={0.1} value={params.stretchScaleX} onChange={(v) => patch({ stretchScaleX: v })} />
          <Slider label="Scale Y" min={0.2} max={4} step={0.1} value={params.stretchScaleY} onChange={(v) => patch({ stretchScaleY: v })} />
          <Slider label="Skew X" min={-45} max={45} value={params.stretchSkewX} onChange={(v) => patch({ stretchSkewX: v })} unit="°" />
        </>
      )}
      {params.xform === "distort" && (
        <>
          <Slider label="Distortion" min={1} max={80} value={params.distortAmount} onChange={(v) => patch({ distortAmount: v })} />
          <Slider label="Seed" min={1} max={9999} value={params.distortSeed} onChange={(v) => patch({ distortSeed: v })} />
        </>
      )}
      {params.xform === "repeat" && (
        <>
          <Slider label="Repeat Count" min={2} max={20} value={params.repeatCount} onChange={(v) => patch({ repeatCount: v })} />
          <Select
            label="Layout"
            value={params.repeatLayout}
            options={[
              { value: "vertical", label: "Vertical Stack" },
              { value: "radial", label: "Radial Fan" },
              { value: "scale", label: "Scale Cascade" },
              { value: "grid", label: "Grid Tile" },
            ]}
            onChange={(v) => patch({ repeatLayout: v as TypographyParams["repeatLayout"] })}
          />
          <Slider label="Spacing" min={10} max={200} value={params.repeatSpacing} onChange={(v) => patch({ repeatSpacing: v })} />
        </>
      )}
      {params.xform === "layered" && (
        <>
          <Slider label="Layers" min={2} max={12} value={params.layeredCount} onChange={(v) => patch({ layeredCount: v })} />
          <Slider label="Offset X" min={-10} max={10} step={0.5} value={params.layeredOffsetX} onChange={(v) => patch({ layeredOffsetX: v })} />
          <Slider label="Offset Y" min={-10} max={10} step={0.5} value={params.layeredOffsetY} onChange={(v) => patch({ layeredOffsetY: v })} />
          <ColorPicker label="Back Color" value={params.layeredBackColor} onChange={(v) => patch({ layeredBackColor: v })} />
        </>
      )}
      {params.xform === "path" && (
        <>
          <Select
            label="Path Shape"
            value={params.pathShape}
            options={[
              { value: "sine", label: "Sine Wave" },
              { value: "zigzag", label: "Zigzag" },
              { value: "steps", label: "Steps" },
              { value: "loop", label: "Loop" },
            ]}
            onChange={(v) => patch({ pathShape: v as TypographyParams["pathShape"] })}
          />
          <Slider label="Amplitude" min={10} max={150} value={params.pathAmplitude} onChange={(v) => patch({ pathAmplitude: v })} />
          <Slider label="Wavelength" min={50} max={500} value={params.pathWavelength} onChange={(v) => patch({ pathWavelength: v })} />
        </>
      )}
    </div>
  );

  const effectsPanel = (
    <div className="space-y-4">
      <Select
        label="Effect"
        value={params.effect}
        options={EFFECT_OPTIONS}
        onChange={(v) => patch({ effect: v as TypographyParams["effect"] })}
      />

      {params.effect === "outline" && (
        <Slider label="Stroke Width" min={1} max={10} step={0.5} value={params.outlineStrokeWidth} onChange={(v) => patch({ outlineStrokeWidth: v })} />
      )}
      {params.effect === "shadow" && (
        <>
          <Slider label="Offset X" min={-20} max={20} value={params.shadowOffsetX} onChange={(v) => patch({ shadowOffsetX: v })} />
          <Slider label="Offset Y" min={-20} max={20} value={params.shadowOffsetY} onChange={(v) => patch({ shadowOffsetY: v })} />
          <ColorPicker label="Shadow Color" value={params.shadowColor} onChange={(v) => patch({ shadowColor: v })} />
          <Slider label="Shadow Opacity" min={0} max={1} step={0.05} value={params.shadowOpacity} onChange={(v) => patch({ shadowOpacity: v })} />
        </>
      )}
      {params.effect === "extrude" && (
        <>
          <Slider label="Depth" min={1} max={20} value={params.extrudeDepth} onChange={(v) => patch({ extrudeDepth: v })} />
          <Select
            label="Direction"
            value={params.extrudeDirection}
            options={[
              { value: "br", label: "Bottom-Right" },
              { value: "bl", label: "Bottom-Left" },
              { value: "down", label: "Down" },
              { value: "right", label: "Right" },
            ]}
            onChange={(v) => patch({ extrudeDirection: v as TypographyParams["extrudeDirection"] })}
          />
          <ColorPicker label="Extrude Color" value={params.extrudeColor} onChange={(v) => patch({ extrudeColor: v })} />
        </>
      )}
      {params.effect === "gradient" && (
        <>
          <ColorPicker label="Gradient Start" value={params.gradientStart} onChange={(v) => patch({ gradientStart: v })} />
          <ColorPicker label="Gradient End" value={params.gradientEnd} onChange={(v) => patch({ gradientEnd: v })} />
          <Slider label="Angle" min={0} max={360} step={5} value={params.gradientAngle} onChange={(v) => patch({ gradientAngle: v })} unit="°" />
        </>
      )}
      {params.effect === "neon" && (
        <>
          <Slider label="Glow Size" min={2} max={20} value={params.neonGlowSize} onChange={(v) => patch({ neonGlowSize: v })} />
          <ColorPicker label="Glow Color" value={params.neonGlowColor} onChange={(v) => patch({ neonGlowColor: v })} />
        </>
      )}
      {params.effect === "glitch" && (
        <>
          <Slider label="Offset" min={1} max={15} value={params.glitchOffset} onChange={(v) => patch({ glitchOffset: v })} />
          <ColorPicker label="Color 1" value={params.glitchColor1} onChange={(v) => patch({ glitchColor1: v })} />
          <ColorPicker label="Color 2" value={params.glitchColor2} onChange={(v) => patch({ glitchColor2: v })} />
        </>
      )}
      {params.effect === "geometric" && (
        <>
          <Select
            label="Shape"
            value={params.geoEffectShape}
            options={[
              { value: "circle-mask", label: "Circle Mask" },
              { value: "diamond", label: "Diamond Frame" },
              { value: "hex", label: "Hexagon Frame" },
              { value: "underline-geo", label: "Geometric Underline" },
            ]}
            onChange={(v) => patch({ geoEffectShape: v as TypographyParams["geoEffectShape"] })}
          />
          <Slider label="Shape Size" min={0.5} max={3} step={0.1} value={params.geoEffectSize} onChange={(v) => patch({ geoEffectSize: v })} />
          <ColorPicker label="Shape Color" value={params.geoEffectColor} onChange={(v) => patch({ geoEffectColor: v })} />
        </>
      )}
      {params.effect === "double-stroke" && (
        <>
          <Slider label="Inner Stroke" min={1} max={8} step={0.5} value={params.doubleStrokeInner} onChange={(v) => patch({ doubleStrokeInner: v })} />
          <Slider label="Outer Stroke" min={2} max={15} step={0.5} value={params.doubleStrokeOuter} onChange={(v) => patch({ doubleStrokeOuter: v })} />
          <ColorPicker label="Outer Color" value={params.doubleStrokeColor} onChange={(v) => patch({ doubleStrokeColor: v })} />
        </>
      )}
    </div>
  );

  const gridTypePanel = (
    <div className="space-y-4">
      <Select
        label="Grid Type"
        value={params.gridType}
        options={GRID_TYPE_OPTIONS}
        onChange={(v) => patch({ gridType: v as TypographyParams["gridType"] })}
      />
      <Slider label="Grid Size" min={4} max={16} value={params.gridTypeSize} onChange={resizeGrid} />
      <Slider label="Cell Size" min={10} max={60} value={params.gridCellSize} onChange={(v) => patch({ gridCellSize: v })} />
      <Slider label="Stroke" min={0.5} max={6} step={0.5} value={params.gridStrokeWidth} onChange={(v) => patch({ gridStrokeWidth: v })} />
      <ColorPicker label="Fill Color" value={params.gridFillColor} onChange={(v) => patch({ gridFillColor: v })} />
      <ColorPicker label="Grid Color" value={params.gridLineColor} onChange={(v) => patch({ gridLineColor: v })} />

      <div className="pt-3 border-t border-surface-border">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Draw on grid</h4>
        <p className="text-[11px] text-text-secondary mb-2">
          Click cells to draw. Drag to paint. Construct letters, symbols or typographic forms.
        </p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          <button onClick={() => setGridCells(gridClear(params.gridTypeSize))} className="px-2 py-1 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Clear</button>
          <button onClick={() => setGridCells((c) => gridInvert(c))} className="px-2 py-1 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Invert</button>
          {(["A", "B", "E", "H"] as const).map((ch) => (
            <button key={ch} onClick={() => setGridCells(gridPresetLetter(ch, params.gridTypeSize))} className="px-2 py-1 text-[11px] rounded bg-surface-overlay hover:bg-surface-border w-7">{ch}</button>
          ))}
          <button onClick={() => setGridCells((c) => gridMirrorH(c, params.gridTypeSize))} className="px-2 py-1 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Mirror H</button>
          <button onClick={() => setGridCells((c) => gridMirrorV(c, params.gridTypeSize))} className="px-2 py-1 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Mirror V</button>
        </div>
        <div
          className="grid gap-0.5 select-none"
          style={{ gridTemplateColumns: `repeat(${params.gridTypeSize}, 18px)` }}
          onMouseLeave={() => (draggingRef.current = false)}
        >
          {gridCells.map((on, i) => (
            <div
              key={i}
              onMouseDown={() => {
                draggingRef.current = true;
                const next = on ? 0 : 1;
                paintValRef.current = next;
                setGridCells((cells) => {
                  const copy = [...cells];
                  copy[i] = next;
                  return copy;
                });
              }}
              onMouseEnter={() => {
                if (!draggingRef.current) return;
                setGridCells((cells) => {
                  const copy = [...cells];
                  copy[i] = paintValRef.current;
                  return copy;
                });
              }}
              onMouseUp={() => (draggingRef.current = false)}
              className={`w-[18px] h-[18px] rounded-sm border cursor-pointer ${
                on ? "bg-accent border-accent" : "bg-surface-overlay border-surface-border hover:border-text-secondary"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );

  const controls = (
    <div>
      {sideNav}
      {tab === "transform" && transformPanel}
      {tab === "effects" && effectsPanel}
      {tab === "gridtype" && gridTypePanel}
    </div>
  );

  const textPanel = (
    <div className="space-y-4">
      <div className="space-y-1">
        <label className="text-xs text-text-secondary">Text</label>
        <textarea
          value={params.text}
          onChange={(e) => patch({ text: e.target.value })}
          rows={2}
          className="w-full px-2 py-1.5 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary resize-none"
        />
      </div>
      <Select label="Font Family" value={params.font} groups={FONT_GROUPS} onChange={(v) => patch({ font: v })} />
      <Select
        label="Weight"
        value={String(params.weight)}
        options={[
          { value: "100", label: "Thin" },
          { value: "300", label: "Light" },
          { value: "400", label: "Regular" },
          { value: "600", label: "Semi-bold" },
          { value: "700", label: "Bold" },
          { value: "900", label: "Black" },
        ]}
        onChange={(v) => patch({ weight: Number(v) })}
      />
      <Slider label="Size" min={8} max={200} value={params.size} onChange={(v) => patch({ size: v })} unit="px" />
      <Slider label="Letter Spacing" min={-10} max={50} step={0.5} value={params.letterSpacing} onChange={(v) => patch({ letterSpacing: v })} />
      <Slider label="Line Spacing" min={0.5} max={3} step={0.1} value={params.lineHeight} onChange={(v) => patch({ lineHeight: v })} />
      <Select
        label="Alignment"
        value={params.align}
        options={[
          { value: "start", label: "Left" },
          { value: "middle", label: "Center" },
          { value: "end", label: "Right" },
        ]}
        onChange={(v) => patch({ align: v as TypographyParams["align"] })}
      />
      <Slider label="Position X" min={0} max={700} value={params.posX} onChange={(v) => patch({ posX: v })} />
      <Slider label="Position Y" min={0} max={500} value={params.posY} onChange={(v) => patch({ posY: v })} />
      <div className="pt-2 border-t border-surface-border">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">Colors</h4>
        <div className="space-y-3">
          <ColorPicker label="Fill" value={params.fill} onChange={(v) => patch({ fill: v })} />
          <ColorPicker label="Stroke" value={params.stroke} onChange={(v) => patch({ stroke: v })} />
          <Slider label="Stroke Width" min={0} max={10} step={0.5} value={params.strokeWidth} onChange={(v) => patch({ strokeWidth: v })} />
          <Slider label="Opacity" min={0} max={1} step={0.01} value={params.opacity} onChange={(v) => patch({ opacity: v })} />
        </div>
      </div>
    </div>
  );

  return (
    <ToolLayout
      title="Typography Playground"
      controls={controls}
      properties={textPanel}
      onSendToWorkspace={handleSendToWorkspace}
    >
      <div className="flex flex-col h-full">
        <div className="flex-1 min-h-0 typo-artboard">
          <ArtboardFrame label="Artboard — Typography" width={ARTBOARD_WIDTH} height={ARTBOARD_HEIGHT}>
            <svg
              viewBox={`0 0 ${ARTBOARD_WIDTH} ${ARTBOARD_HEIGHT}`}
              width={ARTBOARD_WIDTH}
              height={ARTBOARD_HEIGHT}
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
