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
  ARTBOARD_W,
  ARTBOARD_H,
  DEFAULT_GEO_GRID,
  type GeoGridConfig,
  type GeoGridType,
  type GeoObject,
  type GeoShapeObject,
  type GeoShapeType,
  renderGeoSVG,
  geoSnapPoint,
  makeShape,
  alignShape,
  mirrorShape,
  duplicateShape,
  booleanCombine,
  genInterlocking,
  genRepeated,
  genOverlapping,
  genRadial,
  genSymmetrical,
  genModular,
  genPolygonCombo,
  genAbstract,
  genOrganic,
} from "@/engines/geometric/engine";

type Tab = "structures" | "grid" | "controls";

const SHAPE_BUTTONS: { type: GeoShapeType; label: string }[] = [
  { type: "circle", label: "● Circle" },
  { type: "square", label: "■ Square" },
  { type: "rect", label: "▭ Rectangle" },
  { type: "triangle", label: "▲ Triangle" },
  { type: "polygon", label: "⬡ Polygon" },
  { type: "ellipse", label: "⬭ Ellipse" },
  { type: "line", label: "／ Line" },
  { type: "arc", label: "◜ Arc" },
  { type: "ring", label: "◎ Ring" },
  { type: "star", label: "★ Star" },
];

const STRUCTURE_BUTTONS: { label: string; fn: () => GeoObject[] }[] = [
  { label: "Interlocking Shapes", fn: genInterlocking },
  { label: "Repeated Geometric Pattern", fn: genRepeated },
  { label: "Overlapping Forms", fn: genOverlapping },
  { label: "Radial Structure", fn: genRadial },
  { label: "Symmetrical Composition", fn: genSymmetrical },
  { label: "Modular Shapes", fn: genModular },
  { label: "Polygon Combination", fn: genPolygonCombo },
  { label: "Abstract Construction", fn: genAbstract },
  { label: "Organic Geometric Form", fn: genOrganic },
];

const GRID_TYPE_OPTIONS: { value: GeoGridType; label: string }[] = [
  { value: "square", label: "Square" },
  { value: "isometric", label: "Isometric" },
  { value: "circular", label: "Circular" },
  { value: "radial", label: "Radial" },
  { value: "modular", label: "Modular" },
  { value: "triangle", label: "Triangle" },
  { value: "custom", label: "Custom (Columns/Rows)" },
];

export default function GeometricPage() {
  const [tab, setTab] = useState<Tab>("structures");
  const [objects, setObjects] = useState<GeoObject[]>([]);
  const [selIds, setSelIds] = useState<string[]>([]);
  const [grid, setGrid] = useState<GeoGridConfig>(DEFAULT_GEO_GRID);
  const [defFill, setDefFill] = useState("#345c46");
  const [defStroke, setDefStroke] = useState("#ffffff");
  const [defSW, setDefSW] = useState(1);
  const { addNode } = useDesignStore();

  const markup = useMemo(() => renderGeoSVG(objects, selIds, grid), [objects, selIds, grid]);
  // What leaves the tool: the shapes only, without the grid or selection boxes.
  const artwork = () => renderGeoSVG(objects, [], { ...grid, show: false });

  const select = (id: string, shift: boolean) => {
    setSelIds((prev) => {
      if (shift) {
        return prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id];
      }
      return [id];
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const id = target.closest("[data-id]")?.getAttribute("data-id");
    if (id) select(id, e.shiftKey);
    else setSelIds([]);
  };

  const addShape = (type: GeoShapeType) => {
    let cx = 350,
      cy = 250;
    if (grid.snap) {
      const s = geoSnapPoint(grid, cx, cy);
      cx = s.x;
      cy = s.y;
    }
    const obj = makeShape(type, cx, cy, defFill, defStroke, defSW);
    setObjects((prev) => [...prev, obj]);
    setSelIds([obj.id]);
  };

  const applyStructure = (fn: () => GeoObject[]) => {
    const next = fn();
    setObjects(next);
    setSelIds([]);
  };

  const updateSelected = (patch: Partial<GeoShapeObject>) => {
    if (selIds.length !== 1) return;
    setObjects((prev) => prev.map((o) => (o.id === selIds[0] && o.type !== "boolean" ? { ...o, ...patch } : o)));
  };

  const updateSelectedScale = (mag: number) => {
    if (selIds.length !== 1) return;
    setObjects((prev) =>
      prev.map((o) => {
        if (o.id !== selIds[0] || o.type === "boolean") return o;
        const sgX = Math.sign(o.scaleX || 1),
          sgY = Math.sign(o.scaleY || 1);
        return { ...o, scaleX: mag * sgX, scaleY: mag * sgY };
      })
    );
  };

  const deleteSelected = () => {
    setObjects((prev) => prev.filter((o) => !selIds.includes(o.id)));
    setSelIds([]);
  };

  const deleteLayer = (id: string) => {
    setObjects((prev) => prev.filter((o) => o.id !== id));
    setSelIds((prev) => prev.filter((i) => i !== id));
  };

  const duplicateSelected = () => {
    if (selIds.length !== 1) return;
    const obj = objects.find((o) => o.id === selIds[0]);
    if (!obj) return;
    const copy = duplicateShape(obj);
    setObjects((prev) => [...prev, copy]);
    setSelIds([copy.id]);
  };

  const mirrorSelected = (axis: "h" | "v") => {
    if (selIds.length !== 1) return;
    const obj = objects.find((o) => o.id === selIds[0]);
    if (!obj || obj.type === "boolean") return;
    const copy = mirrorShape(obj, axis);
    setObjects((prev) => [...prev, copy]);
    setSelIds([copy.id]);
  };

  const flipSelected = (axis: "h" | "v") => {
    if (selIds.length !== 1) return;
    updateSelected(
      axis === "h"
        ? { scaleX: -((objects.find((o) => o.id === selIds[0]) as GeoShapeObject)?.scaleX || 1) }
        : { scaleY: -((objects.find((o) => o.id === selIds[0]) as GeoShapeObject)?.scaleY || 1) }
    );
  };

  const alignSelected = (where: "left" | "centerh" | "right" | "top" | "middlev" | "bottom") => {
    if (selIds.length !== 1) return;
    const obj = objects.find((o) => o.id === selIds[0]);
    if (!obj || obj.type === "boolean") return;
    updateSelected(alignShape(obj, where));
  };

  const booleanOp = (op: "combine" | "subtract" | "intersect") => {
    if (selIds.length !== 2) return;
    const a = objects.find((o) => o.id === selIds[0]);
    const b = objects.find((o) => o.id === selIds[1]);
    if (!a || !b || a.type === "boolean" || b.type === "boolean") return;
    const combined = booleanCombine(a, b, op);
    setObjects((prev) => [...prev.filter((o) => o.id !== a.id && o.id !== b.id), combined]);
    setSelIds([combined.id]);
  };

  const handleSendToWorkspace = () => {
    const node: RawNode = {
      id: generateId(),
      type: "raw",
      name: "Geometric",
      transform: IDENTITY_MATRIX,
      opacity: 1,
      locked: false,
      visible: true,
      markup: artwork(),
      width: ARTBOARD_W,
      height: ARTBOARD_H,
    };
    addNode(node);
  };

  const handleExportSVG = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ARTBOARD_W} ${ARTBOARD_H}" width="${ARTBOARD_W}" height="${ARTBOARD_H}"><rect width="${ARTBOARD_W}" height="${ARTBOARD_H}" fill="#0a0a0a"/>${artwork()}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "geometric.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  const sideNav = (
    <div className="flex gap-1 p-1 bg-surface-overlay rounded-lg mb-4">
      {(["structures", "grid", "controls"] as Tab[]).map((t) => (
        <button
          key={t}
          onClick={() => setTab(t)}
          className={`flex-1 py-1.5 text-xs rounded-md transition-colors capitalize ${
            tab === t ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );

  const structuresPanel = (
    <div className="space-y-4">
      <div>
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1">Advanced Geometric Structures</h4>
        <p className="text-[11px] text-text-secondary mb-3">Generate multi-shape compositions beyond single primitives.</p>
        <div className="flex flex-col gap-1.5">
          {STRUCTURE_BUTTONS.map((b) => (
            <button
              key={b.label}
              onClick={() => applyStructure(b.fn)}
              className="w-full text-left px-2.5 py-2 text-xs rounded bg-surface-overlay hover:bg-surface-border transition-colors"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <button
        onClick={() => {
          setObjects([]);
          setSelIds([]);
        }}
        className="w-full py-2 text-xs rounded bg-surface-overlay hover:bg-surface-border transition-colors"
      >
        Clear Artboard
      </button>
    </div>
  );

  const gridPanel = (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <input type="checkbox" id="geo-grid-show" checked={grid.show} onChange={(e) => setGrid((g) => ({ ...g, show: e.target.checked }))} className="accent-accent" />
        <label htmlFor="geo-grid-show" className="text-xs text-text-primary">Show grid</label>
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="geo-grid-snap" checked={grid.snap} onChange={(e) => setGrid((g) => ({ ...g, snap: e.target.checked }))} className="accent-accent" />
        <label htmlFor="geo-grid-snap" className="text-xs text-text-primary">Snap new shapes to grid</label>
      </div>
      <Select label="Grid Type" value={grid.type} options={GRID_TYPE_OPTIONS} onChange={(v) => setGrid((g) => ({ ...g, type: v as GeoGridType }))} />
      {(["square", "isometric", "circular", "radial", "triangle"] as GeoGridType[]).includes(grid.type) && (
        <Slider label="Grid Size" min={10} max={120} value={grid.size} onChange={(v) => setGrid((g) => ({ ...g, size: v }))} unit="px" />
      )}
      {grid.type === "modular" && (
        <>
          <Slider label="Cell Width" min={10} max={150} value={grid.cellW} onChange={(v) => setGrid((g) => ({ ...g, cellW: v }))} unit="px" />
          <Slider label="Cell Height" min={10} max={150} value={grid.cellH} onChange={(v) => setGrid((g) => ({ ...g, cellH: v }))} unit="px" />
        </>
      )}
      {grid.type === "custom" && (
        <>
          <Slider label="Columns" min={2} max={24} value={grid.cols} onChange={(v) => setGrid((g) => ({ ...g, cols: v }))} />
          <Slider label="Rows" min={2} max={24} value={grid.rows} onChange={(v) => setGrid((g) => ({ ...g, rows: v }))} />
        </>
      )}
      {grid.type === "radial" && <Slider label="Segments" min={4} max={48} value={grid.segs} onChange={(v) => setGrid((g) => ({ ...g, segs: v }))} />}
      <p className="text-[11px] text-text-secondary leading-relaxed">
        Use the grid to construct and position shapes precisely — enable Snap, then add shapes or drag position values in Controls.
      </p>
    </div>
  );

  const selected = selIds.length === 1 ? objects.find((o) => o.id === selIds[0]) : null;

  const controlsPanel = (() => {
    if (selIds.length === 0) {
      return <p className="text-xs text-text-secondary">Select a shape on the artboard or in Layers to edit it.</p>;
    }
    if (selIds.length === 2) {
      return (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Boolean Operation (2 selected)</h4>
          <div className="grid grid-cols-3 gap-1.5">
            <button onClick={() => booleanOp("combine")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Combine</button>
            <button onClick={() => booleanOp("subtract")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Subtract</button>
            <button onClick={() => booleanOp("intersect")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Intersect</button>
          </div>
          <button onClick={deleteSelected} className="w-full py-2 text-xs rounded bg-surface-overlay hover:bg-red-900/30">Delete Selected</button>
        </div>
      );
    }
    if (selIds.length > 2) {
      return <p className="text-xs text-text-secondary">Select exactly 1 shape to edit, or exactly 2 to Combine / Subtract / Intersect.</p>;
    }
    if (!selected) return null;
    if (selected.type === "boolean") {
      return (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
            {`${selected.op.charAt(0).toUpperCase()}${selected.op.slice(1)}ed Shape`}
          </h4>
          <ColorPicker label="Fill" value={selected.fill} onChange={(v) => setObjects((prev) => prev.map((o) => (o.id === selected.id ? { ...o, fill: v } : o)))} />
          <Slider
            label="Opacity"
            min={0}
            max={1}
            step={0.05}
            value={selected.opacity}
            onChange={(v) => setObjects((prev) => prev.map((o) => (o.id === selected.id ? { ...o, opacity: v } : o)))}
          />
          <button onClick={deleteSelected} className="w-full py-2 text-xs rounded bg-surface-overlay hover:bg-red-900/30">Delete</button>
        </div>
      );
    }
    const obj = selected as GeoShapeObject;
    const showSides = obj.type === "polygon" || obj.type === "star";
    const showInner = obj.type === "star";
    const showCorner = obj.type === "rect" || obj.type === "square";
    const showArc = obj.type === "arc";
    const showRing = obj.type === "ring";
    return (
      <div className="space-y-3">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider capitalize">{obj.type}</h4>
        <Slider label="Width" min={4} max={400} value={obj.w} onChange={(v) => updateSelected({ w: v })} unit="px" />
        <Slider label="Height" min={4} max={400} value={obj.h} onChange={(v) => updateSelected({ h: v })} unit="px" />
        <Slider label="Rotation" min={0} max={360} value={obj.rot} onChange={(v) => updateSelected({ rot: v })} unit="°" />
        <Slider label="Scale" min={0.2} max={3} step={0.05} value={Math.abs(obj.scaleX)} onChange={updateSelectedScale} unit="×" />
        {showSides && <Slider label="Sides" min={3} max={20} value={obj.sides ?? 6} onChange={(v) => updateSelected({ sides: v })} />}
        {showInner && <Slider label="Inner Radius" min={2} max={150} value={obj.innerR ?? 35} onChange={(v) => updateSelected({ innerR: v })} unit="px" />}
        {showCorner && <Slider label="Corner Radius" min={0} max={80} value={obj.corner ?? 0} onChange={(v) => updateSelected({ corner: v })} unit="px" />}
        {showArc && <Slider label="Arc Span" min={10} max={360} value={obj.arcSpan ?? 270} onChange={(v) => updateSelected({ arcSpan: v })} unit="°" />}
        {showRing && (
          <Slider
            label="Ring Thickness"
            min={0.1}
            max={0.9}
            step={0.05}
            value={obj.ringR ?? 0.5}
            onChange={(v) => updateSelected({ ringR: v })}
          />
        )}
        <ColorPicker label="Fill" value={obj.fill} onChange={(v) => updateSelected({ fill: v })} />
        <ColorPicker label="Stroke" value={obj.stroke === "none" ? "#ffffff" : obj.stroke} onChange={(v) => updateSelected({ stroke: v })} />
        <Slider label="Stroke Thickness" min={0} max={12} step={0.5} value={obj.sw} onChange={(v) => updateSelected({ sw: v })} unit="px" />
        <Slider label="Opacity" min={0} max={1} step={0.05} value={obj.opacity} onChange={(v) => updateSelected({ opacity: v })} />

        <div className="pt-2 border-t border-surface-border">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Position</h4>
          <Slider label="X" min={0} max={ARTBOARD_W} value={obj.cx} onChange={(v) => updateSelected({ cx: v })} />
          <Slider label="Y" min={0} max={ARTBOARD_H} value={obj.cy} onChange={(v) => updateSelected({ cy: v })} />
        </div>

        <div className="pt-2 border-t border-surface-border">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Alignment</h4>
          <div className="grid grid-cols-3 gap-1.5">
            <button onClick={() => alignSelected("left")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">⇤ Left</button>
            <button onClick={() => alignSelected("centerh")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">↔ Center</button>
            <button onClick={() => alignSelected("right")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Right ⇥</button>
            <button onClick={() => alignSelected("top")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">⇡ Top</button>
            <button onClick={() => alignSelected("middlev")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">↕ Middle</button>
            <button onClick={() => alignSelected("bottom")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Bottom ⇣</button>
          </div>
        </div>

        <div className="pt-2 border-t border-surface-border">
          <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Transform</h4>
          <div className="grid grid-cols-3 gap-1.5 mb-1.5">
            <button onClick={duplicateSelected} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Duplicate</button>
            <button onClick={() => mirrorSelected("h")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Mirror H</button>
            <button onClick={() => mirrorSelected("v")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Mirror V</button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button onClick={() => flipSelected("h")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Flip H</button>
            <button onClick={() => flipSelected("v")} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">Flip V</button>
            <button onClick={deleteSelected} className="py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-red-900/30">Delete</button>
          </div>
        </div>
        <p className="text-[10px] text-text-secondary pt-1">Shift-click a second shape (canvas or layer) to Combine / Subtract / Intersect.</p>
      </div>
    );
  })();

  const layerList = (
    <div className="pt-3 border-t border-surface-border mt-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Layers</h4>
        <span className="text-xs text-text-secondary">{objects.length}</span>
      </div>
      <div className="max-h-40 overflow-y-auto space-y-0.5">
        {objects.length === 0 && <p className="text-[11px] text-text-secondary">No shapes yet — add one from the Shapes tab.</p>}
        {objects.map((o, i) => {
          const label = o.type === "boolean" ? `${o.op.charAt(0).toUpperCase()}${o.op.slice(1)}ed Shape` : o.type.charAt(0).toUpperCase() + o.type.slice(1);
          const sel = selIds.includes(o.id);
          return (
            <div
              key={o.id}
              onClick={(e) => select(o.id, e.shiftKey)}
              className={`flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer ${
                sel ? "bg-accent/20 text-text-primary" : "text-text-secondary hover:bg-surface-overlay"
              }`}
            >
              <span>{i + 1}. {label}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteLayer(o.id);
                }}
                className="hover:text-red-400"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  const controls = (
    <div>
      {sideNav}
      {tab === "structures" && structuresPanel}
      {tab === "grid" && gridPanel}
      {tab === "controls" && controlsPanel}
      {layerList}
    </div>
  );

  const shapesPanel = (
    <div className="space-y-4">
      <div>
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Basic Shapes</h4>
        <div className="grid grid-cols-2 gap-1.5">
          {SHAPE_BUTTONS.map((b) => (
            <button key={b.type} onClick={() => addShape(b.type)} className="py-2 text-xs rounded bg-surface-overlay hover:bg-surface-border transition-colors">
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <div className="pt-2 border-t border-surface-border space-y-3">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">New Shape Defaults</h4>
        <ColorPicker label="Fill" value={defFill} onChange={setDefFill} />
        <ColorPicker label="Stroke" value={defStroke} onChange={setDefStroke} />
        <Slider label="Stroke Width" min={0} max={10} step={0.5} value={defSW} onChange={setDefSW} unit="px" />
        <p className="text-[11px] text-text-secondary leading-relaxed">Click a shape to add it to the artboard, centered (snapped to grid if enabled).</p>
      </div>
    </div>
  );

  return (
    <ToolLayout title="Geometric Shape Generator" controls={controls} properties={shapesPanel} onSendToWorkspace={handleSendToWorkspace}>
      <div className="flex flex-col h-full">
        <div className="flex-1 min-h-0" onClick={handleCanvasClick}>
          <ArtboardFrame label="Artboard — Geometric" width={ARTBOARD_W} height={ARTBOARD_H}>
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
        </div>
      </div>
    </ToolLayout>
  );
}
