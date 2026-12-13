"use client";

import { useRef, useState } from "react";
import SVGCanvas from "@/components/canvas/SVGCanvas";
import ColorPicker from "@/components/ui/ColorPicker";
import Slider from "@/components/ui/Slider";
import Select from "@/components/ui/Select";
import { useDesignStore } from "@/core/store";
import { downloadSVG, downloadPNG } from "@/engines/export/engine";
import { generateId, composeTransform, decomposeTransform } from "@/core/identity";
import type { SceneNode, TextNode, GuideNode } from "@/core/types";

function nodeLabel(n: SceneNode): string {
  if (n.type === "text") return n.content.slice(0, 18) || "Text";
  if (n.type === "shape") return n.shapeType.charAt(0).toUpperCase() + n.shapeType.slice(1);
  return n.name || n.type;
}

const FONT_OPTIONS = ["Inter", "Georgia", "Courier New", "Times New Roman", "Arial", "Verdana"].map((f) => ({
  value: f,
  label: f,
}));
const WEIGHT_OPTIONS = [
  { value: "400", label: "Regular" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
  { value: "900", label: "Black" },
];

const SIZE_PRESETS: { label: string; w: number; h: number }[] = [
  { label: "4:3", w: 800, h: 600 },
  { label: "16:9", w: 1920, h: 1080 },
  { label: "1:1", w: 1080, h: 1080 },
  { label: "9:16", w: 1080, h: 1920 },
  { label: "A4", w: 1240, h: 1754 },
];

/** Deep-clones nodes with brand new ids, offsetting their position so a duplicate/paste is visibly distinct. */
function cloneWithOffset(nodes: SceneNode[], dx: number, dy: number): SceneNode[] {
  const groups = new Map<string, string>();
  return nodes.map((n) => {
    const clone = JSON.parse(JSON.stringify(n)) as SceneNode;
    clone.id = generateId();
    if (clone.groupId) {
      if (!groups.has(clone.groupId)) groups.set(clone.groupId, generateId());
      clone.groupId = groups.get(clone.groupId);
    }
    clone.transform = [...clone.transform];
    clone.transform[4] += dx;
    clone.transform[5] += dy;
    return clone;
  });
}

/** True on-canvas bounding box for a node, in SVG viewBox units — computed from the
 *  live rendered DOM via getScreenCTM so it's correct regardless of the node's own
 *  rotation/scale (SVG's own getBBox() ignores an element's own transform). */
function canvasBBox(svgEl: SVGSVGElement, id: string): { x: number; y: number; width: number; height: number } | null {
  const el = svgEl.querySelector(`[data-id="${id}"]`) as SVGGraphicsElement | null;
  if (!el) return null;
  const ctm = svgEl.getScreenCTM();
  if (!ctm) return null;
  const inv = ctm.inverse();
  const box = el.getBoundingClientRect();
  const p1 = new DOMPoint(box.left, box.top).matrixTransform(inv);
  const p2 = new DOMPoint(box.right, box.bottom).matrixTransform(inv);
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.abs(p2.x - p1.x),
    height: Math.abs(p2.y - p1.y),
  };
}

const ZOOM_BUTTON =
  "w-7 h-7 flex items-center justify-center rounded text-sm text-text-secondary hover:bg-surface-overlay hover:text-text-primary transition-colors";

export default function WorkspacePage() {
  const {
    nodes,
    order,
    selectedIds,
    canvas,
    selectMultiple,
    deselectAll,
    selectAll,
    undo,
    redo,
    addNode,
    addNodes,
    removeNode,
    removeNodes,
    updateNode,
    reorderNode,
    setCanvas,
    clearAll,
  } = useDesignStore();

  const [leftTab, setLeftTab] = useState<"canvas" | "arrange">("canvas");
  const [rightTab, setRightTab] = useState<"properties" | "text">("properties");
  const [sizeW, setSizeW] = useState(canvas.width);
  const [sizeH, setSizeH] = useState(canvas.height);
  const [panel, setPanel] = useState<"left" | "right">("left");
  const clipboard = useRef<SceneNode[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);

  const visibleOrder = order.filter((id) => nodes[id]?.type !== "guide");
  const orderedNodes = order.map((id) => nodes[id]).filter(Boolean);
  const selected = selectedIds.length === 1 ? nodes[selectedIds[0]] : null;
  const selectedVisible = selectedIds.filter((id) => nodes[id]?.type !== "guide");

  const handleExportSVG = () => {
    downloadSVG(orderedNodes, canvas, "design-playground.svg");
  };

  const handleExportPNG = async () => {
    const svgEl = document.querySelector(".workspace-canvas svg") as SVGSVGElement | null;
    if (svgEl) await downloadPNG(svgEl, canvas, 2, "design-playground.png");
  };

  const handleDeleteSelected = () => {
    if (selectedIds.length > 0) removeNodes(selectedIds);
  };

  const handleNodeMove = (id: string, dx: number, dy: number) => {
    const n = nodes[id];
    if (!n) return;
    const t = [...n.transform] as typeof n.transform;
    if (canvas.snapToGrid) {
      const nx = t[4] + dx, ny = t[5] + dy;
      t[4] = Math.round(nx / canvas.gridSize) * canvas.gridSize;
      t[5] = Math.round(ny / canvas.gridSize) * canvas.gridSize;
    } else {
      t[4] += dx;
      t[5] += dy;
    }
    updateNode(id, { transform: t });
  };

  const handleDuplicate = () => {
    if (selectedVisible.length === 0) return;
    const clones = cloneWithOffset(selectedVisible.map((id) => nodes[id]), 20, 20);
    addNodes(clones);
    selectMultiple(clones.map((c) => c.id));
  };

  const handleCopy = () => {
    if (selectedVisible.length === 0) return;
    clipboard.current = selectedVisible.map((id) => nodes[id]);
  };

  const handlePaste = () => {
    if (clipboard.current.length === 0) return;
    const clones = cloneWithOffset(clipboard.current, 20, 20);
    addNodes(clones);
    selectMultiple(clones.map((c) => c.id));
  };

  const handleSelectAll = () => selectMultiple(visibleOrder);

  const handleOrder = (dir: "front" | "back" | "fwd" | "bwd") => {
    for (const id of selectedVisible) {
      if (dir === "front") reorderNode(id, order.length - 1);
      else if (dir === "back") reorderNode(id, 0);
      else if (dir === "fwd") reorderNode(id, Math.min(order.length - 1, order.indexOf(id) + 1));
      else reorderNode(id, Math.max(0, order.indexOf(id) - 1));
    }
  };

  // What Align and Distribute move: each group counts as a single item.
  const units = Array.from(
    selectedVisible.reduce((map, id) => {
      const key = nodes[id].groupId ?? id;
      return map.set(key, [...(map.get(key) ?? []), id]);
    }, new Map<string, string[]>()).values()
  );

  const unitBoxes = () => {
    const svgEl = document.querySelector(".workspace-canvas svg") as SVGSVGElement | null;
    if (!svgEl) return [];
    return units.flatMap((ids) => {
      const boxes = ids.map((id) => canvasBBox(svgEl, id)).filter((b): b is NonNullable<typeof b> => !!b);
      if (!boxes.length) return [];
      const x = Math.min(...boxes.map((b) => b.x));
      const y = Math.min(...boxes.map((b) => b.y));
      const width = Math.max(...boxes.map((b) => b.x + b.width)) - x;
      const height = Math.max(...boxes.map((b) => b.y + b.height)) - y;
      return [{ ids, box: { x, y, width, height } }];
    });
  };

  const moveUnit = (ids: string[], dx: number, dy: number) => {
    for (const id of ids) {
      const t = [...nodes[id].transform] as SceneNode["transform"];
      t[4] += dx;
      t[5] += dy;
      updateNode(id, { transform: t });
    }
  };

  const handleAlign = (kind: "left" | "centerH" | "right" | "top" | "middleV" | "bottom") => {
    const boxes = unitBoxes();
    if (boxes.length < 2) return;
    const minX = Math.min(...boxes.map((b) => b.box.x));
    const maxRight = Math.max(...boxes.map((b) => b.box.x + b.box.width));
    const minY = Math.min(...boxes.map((b) => b.box.y));
    const maxBottom = Math.max(...boxes.map((b) => b.box.y + b.box.height));
    for (const { ids, box } of boxes) {
      let dx = 0, dy = 0;
      if (kind === "left") dx = minX - box.x;
      else if (kind === "right") dx = maxRight - (box.x + box.width);
      else if (kind === "centerH") dx = (minX + maxRight) / 2 - (box.x + box.width / 2);
      else if (kind === "top") dy = minY - box.y;
      else if (kind === "bottom") dy = maxBottom - (box.y + box.height);
      else dy = (minY + maxBottom) / 2 - (box.y + box.height / 2);
      moveUnit(ids, dx, dy);
    }
  };

  // Spaces the centres evenly; the two outermost items stay where they are.
  const handleDistribute = (axis: "h" | "v") => {
    const boxes = unitBoxes();
    if (boxes.length < 3) return;
    const centre = ({ box }: (typeof boxes)[number]) =>
      axis === "h" ? box.x + box.width / 2 : box.y + box.height / 2;
    const sorted = [...boxes].sort((a, b) => centre(a) - centre(b));
    const first = centre(sorted[0]);
    const step = (centre(sorted[sorted.length - 1]) - first) / (sorted.length - 1);
    sorted.slice(1, -1).forEach((unit, i) => {
      const delta = first + step * (i + 1) - centre(unit);
      moveUnit(unit.ids, axis === "h" ? delta : 0, axis === "v" ? delta : 0);
    });
  };

  const handleGroup = () => {
    const groupId = generateId();
    selectedVisible.forEach((id) => updateNode(id, { groupId }));
  };

  // Deselects too, otherwise the items stay highlighted and still drag together.
  const handleUngroup = () => {
    selectedVisible.forEach((id) => updateNode(id, { groupId: undefined }));
    deselectAll();
  };

  // Picking any member of a group picks the whole group.
  const pick = (id: string, additive: boolean) => {
    const groupId = nodes[id]?.groupId;
    const members = groupId ? order.filter((x) => nodes[x]?.groupId === groupId) : [id];
    if (!additive) return selectMultiple(members);
    const allSelected = members.every((x) => selectedIds.includes(x));
    const others = selectedIds.filter((x) => !members.includes(x));
    selectMultiple(allSelected ? others : [...others, ...members]);
  };

  const groupNumbers = Array.from(new Set(orderedNodes.map((n) => n.groupId).filter(Boolean)));

  const stepZoom = (delta: number) => setCanvas({ zoom: Math.max(0.25, Math.min(4, canvas.zoom + delta)) });

  const handleApplySize = () => setCanvas({ width: sizeW, height: sizeH });
  const handlePreset = (w: number, h: number) => {
    setSizeW(w);
    setSizeH(h);
    setCanvas({ width: w, height: h });
  };

  const handleAddGuide = (orientation: "horizontal" | "vertical", position: number) => {
    const guide: GuideNode = {
      id: generateId(),
      name: "Guide",
      type: "guide",
      transform: [1, 0, 0, 1, 0, 0],
      opacity: 1,
      locked: false,
      visible: true,
      orientation,
      position,
    };
    addNode(guide);
  };
  const handleClearGuides = () => {
    const guideIds = order.filter((id) => nodes[id]?.type === "guide");
    if (guideIds.length) removeNodes(guideIds);
  };

  // ── Transform sliders (Properties tab) ──────────────────────────
  const xf = selected ? decomposeTransform(selected.transform) : null;
  const patchTransform = (p: Partial<{ x: number; y: number; angleDeg: number; sx: number; sy: number }>) => {
    if (!selected || !xf) return;
    const next = { ...xf, ...p };
    updateNode(selected.id, { transform: composeTransform(next.x, next.y, next.angleDeg, next.sx, next.sy) });
  };

  const selectedText = selected?.type === "text" ? (selected as TextNode) : null;

  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center lg:justify-between gap-2 px-3 lg:px-4 py-2 border-b border-surface-border bg-surface-raised shrink-0 overflow-x-auto whitespace-nowrap lg:overflow-hidden">
        <div className="flex items-center gap-2 shrink-0 lg:shrink lg:min-w-0 lg:overflow-x-auto">
          <button onClick={undo} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors" title="Undo">
            ↩ Undo
          </button>
          <button onClick={redo} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors" title="Redo">
            ↪ Redo
          </button>
          <div className="w-px h-5 bg-surface-border mx-1" />
          <button onClick={handleDuplicate} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors">
            ⧉ Duplicate
          </button>
          <button onClick={handleCopy} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors">
            Copy
          </button>
          <button onClick={handlePaste} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors">
            Paste
          </button>
          <div className="w-px h-5 bg-surface-border mx-1" />
          <button
            onClick={() => setMultiSelect((v) => !v)}
            aria-pressed={multiSelect}
            title="Select several items by clicking each one (or hold Shift)"
            className={`px-2.5 py-1.5 text-xs rounded-md transition-colors ${
              multiSelect ? "bg-accent text-on-accent" : "bg-surface-overlay hover:bg-surface-border"
            }`}
          >
            Multi-select
          </button>
          <button onClick={handleGroup} disabled={units.length < 2} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors disabled:opacity-40">
            Group
          </button>
          <button onClick={handleUngroup} disabled={!selectedVisible.some((id) => nodes[id]?.groupId)} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors disabled:opacity-40">
            Ungroup
          </button>
          <button onClick={handleSelectAll} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors">
            Select All
          </button>
          <button
            onClick={handleDeleteSelected}
            disabled={selectedIds.length === 0}
            className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-danger/15 transition-colors disabled:opacity-40"
          >
            🗑 Delete
          </button>
          <button onClick={clearAll} className="px-2.5 py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border transition-colors">
            Clear All
          </button>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-text-secondary">
            {visibleOrder.length} element{visibleOrder.length !== 1 ? "s" : ""}
            {selectedIds.length > 0 && ` · ${selectedIds.length} selected`}
          </span>
          <div className="w-px h-5 bg-surface-border mx-1" />
          <button onClick={handleExportSVG} className="px-2.5 py-1.5 text-xs rounded-md bg-accent/20 text-accent hover:bg-accent/30 transition-colors">
            Export SVG
          </button>
          <button onClick={handleExportPNG} className="px-2.5 py-1.5 text-xs rounded-md bg-accent/20 text-accent hover:bg-accent/30 transition-colors">
            Export PNG
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Panel switcher for narrow screens */}
        <div className="order-2 lg:hidden flex shrink-0 bg-surface-raised border-y border-surface-border">
          {([["left", "Canvas & Layers"], ["right", "Properties"]] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setPanel(id)}
              className={`flex-1 py-2.5 text-xs font-medium border-b-2 ${
                panel === id ? "text-text-primary border-accent" : "text-text-secondary border-transparent"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Left panel: Canvas / Arrange + Layers */}
        <aside
          className={`order-3 lg:order-1 flex-1 lg:flex-none min-h-0 w-full lg:w-64 bg-surface-raised lg:border-r border-surface-border overflow-y-auto lg:overflow-hidden lg:shrink-0 flex-col ${
            panel === "left" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex border-b border-surface-border shrink-0">
            {(["canvas", "arrange"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setLeftTab(t)}
                className={`flex-1 px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  leftTab === t ? "text-text-primary border-b-2 border-accent" : "text-text-secondary"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="shrink-0 lg:shrink lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
          {leftTab === "canvas" && (
            <div className="p-3 space-y-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">Dimensions</div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-text-secondary">Width</label>
                  <input type="number" value={sizeW} onChange={(e) => setSizeW(Number(e.target.value))} className="w-full px-2 py-1 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-text-secondary">Height</label>
                  <input type="number" value={sizeH} onChange={(e) => setSizeH(Number(e.target.value))} className="w-full px-2 py-1 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary" />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SIZE_PRESETS.map((p) => (
                  <button key={p.label} onClick={() => handlePreset(p.w, p.h)} className="px-2 py-1 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">
                    {p.label}
                  </button>
                ))}
              </div>
              <button onClick={handleApplySize} className="w-full py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border text-text-primary transition-colors">
                Apply Size
              </button>

              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">Background</div>
              <div className="flex items-center gap-2">
                <input id="bgTransparent" type="checkbox" checked={canvas.backgroundTransparent} onChange={(e) => setCanvas({ backgroundTransparent: e.target.checked })} className="accent-accent" />
                <label htmlFor="bgTransparent" className="text-xs text-text-primary">Transparent background</label>
              </div>
              {!canvas.backgroundTransparent && (
                <ColorPicker label="Background" value={canvas.backgroundColor} onChange={(v) => setCanvas({ backgroundColor: v })} />
              )}

              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">Grid &amp; Guides</div>
              <div className="flex items-center gap-2">
                <input id="showGrid" type="checkbox" checked={canvas.showGrid} onChange={(e) => setCanvas({ showGrid: e.target.checked })} className="accent-accent" />
                <label htmlFor="showGrid" className="text-xs text-text-primary">Show grid</label>
              </div>
              <Slider label="Grid Size" min={5} max={100} value={canvas.gridSize} onChange={(v) => setCanvas({ gridSize: v })} unit="px" />
              <div className="flex items-center gap-2">
                <input id="snapGrid" type="checkbox" checked={canvas.snapToGrid} onChange={(e) => setCanvas({ snapToGrid: e.target.checked })} className="accent-accent" />
                <label htmlFor="snapGrid" className="text-xs text-text-primary">Snap to grid</label>
              </div>
              <div className="flex items-center gap-2">
                <input id="snapObj" type="checkbox" checked={canvas.snapToObjects} onChange={(e) => setCanvas({ snapToObjects: e.target.checked })} className="accent-accent" />
                <label htmlFor="snapObj" className="text-xs text-text-primary">Snap to objects</label>
              </div>
              <p className="text-[10px] text-text-secondary leading-relaxed">
                Click a ruler along the top or left edge of the canvas to drop a guide line there. Double-click a guide to remove it.
              </p>
              <button onClick={handleClearGuides} className="w-full py-1.5 text-xs rounded-md bg-surface-overlay hover:bg-surface-border text-text-primary transition-colors">
                Clear Guides
              </button>
            </div>
          )}

          {leftTab === "arrange" && (
            <div className="p-3 space-y-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">Order</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button onClick={() => handleOrder("front")} className="px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">Bring to Front</button>
                <button onClick={() => handleOrder("back")} className="px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">Send to Back</button>
                <button onClick={() => handleOrder("fwd")} className="px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">Forward</button>
                <button onClick={() => handleOrder("bwd")} className="px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">Backward</button>
              </div>

              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">Align Selection</div>
              <div className="grid grid-cols-3 gap-1.5">
                <button onClick={() => handleAlign("left")} disabled={units.length < 2} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">⊢ Left</button>
                <button onClick={() => handleAlign("centerH")} disabled={units.length < 2} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">↔ Center</button>
                <button onClick={() => handleAlign("right")} disabled={units.length < 2} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">⊣ Right</button>
                <button onClick={() => handleAlign("top")} disabled={units.length < 2} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">⊤ Top</button>
                <button onClick={() => handleAlign("middleV")} disabled={units.length < 2} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">↕ Middle</button>
                <button onClick={() => handleAlign("bottom")} disabled={units.length < 2} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">⊥ Bottom</button>
              </div>

              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">Distribute</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button onClick={() => handleDistribute("h")} disabled={units.length < 3} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">Horizontal</button>
                <button onClick={() => handleDistribute("v")} disabled={units.length < 3} className="disabled:opacity-40 px-2 py-1.5 text-[11px] rounded border border-surface-border bg-surface-overlay text-text-secondary hover:bg-surface-border">Vertical</button>
              </div>
              <p className="text-[10px] text-text-secondary leading-relaxed">
                Shift-click items (or turn on Multi-select) to pick several. Align needs 2+; Distribute needs 3+.
              </p>
            </div>
          )}

          </div>

          <div className="shrink-0 lg:h-[38%] lg:min-h-[150px] lg:flex lg:flex-col">
          <div className="shrink-0 border-t border-surface-border px-4 py-3">
            <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Layers</h3>
          </div>
          <div className="p-2 space-y-1 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
            {visibleOrder.length === 0 && (
              <p className="text-xs text-text-secondary px-2 py-2">
                Nothing here yet — use any tool and &quot;Send to Workspace&quot;.
              </p>
            )}
            {[...visibleOrder].reverse().map((id) => {
              const n = nodes[id];
              if (!n) return null;
              const active = selectedIds.includes(id);
              return (
                <div
                  key={id}
                  onClick={(e) => pick(id, multiSelect || e.shiftKey || e.ctrlKey || e.metaKey)}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                    active ? "bg-accent/20 text-text-primary" : "text-text-secondary hover:bg-surface-overlay"
                  }`}
                >
                  <span className="truncate">
                    {nodeLabel(n)}
                    {n.groupId && <span className="ml-1.5 text-[10px] text-accent-hover">group {groupNumbers.indexOf(n.groupId) + 1}</span>}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeNode(id);
                    }}
                    className="text-text-secondary hover:text-danger ml-2 shrink-0"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
          </div>
        </aside>

        {/* Canvas */}
        <main className="order-1 lg:order-2 h-[50%] lg:h-auto shrink-0 lg:shrink lg:flex-1 min-w-0 min-h-0 workspace-canvas bg-surface overflow-hidden relative">
          {orderedNodes.length === 0 ? (
            <div className="w-full h-full flex items-center justify-center text-text-secondary">
              <div className="text-center px-6">
                <p className="text-lg mb-2">Workspace is empty</p>
                <p className="text-sm">
                  Use the tools to create elements, then &quot;Send to Workspace&quot; to add them here.
                </p>
              </div>
            </div>
          ) : (
            <SVGCanvas
              fitToContainer
              nodes={orderedNodes}
              canvas={canvas}
              selectedIds={selectedIds}
              onSelect={pick}
              multiSelect={multiSelect}
              onDeselect={deselectAll}
              onPanZoom={(patch) => setCanvas(patch)}
              onNodeMove={handleNodeMove}
              onAddGuide={handleAddGuide}
              onRemoveGuide={removeNode}
            />
          )}
          {orderedNodes.length > 0 && (
            <div className="absolute bottom-1.5 right-1.5 lg:bottom-4 lg:right-4 flex items-center gap-0.5 bg-surface-raised border border-surface-border rounded-lg p-1 shadow-lg z-30">
              <button onClick={() => stepZoom(-0.1)} aria-label="Zoom out" className={ZOOM_BUTTON}>
                −
              </button>
              <span className="min-w-9 text-center text-[11px] font-mono font-semibold text-text-secondary select-none">
                {Math.round(canvas.zoom * 100)}%
              </span>
              <button onClick={() => stepZoom(0.1)} aria-label="Zoom in" className={ZOOM_BUTTON}>
                +
              </button>
              <div className="w-px h-4 bg-surface-border mx-0.5" />
              <button onClick={() => setCanvas({ zoom: 1, panX: 0, panY: 0 })} className={`${ZOOM_BUTTON} !w-auto px-2 !text-[11px]`}>
                Fit
              </button>
            </div>
          )}
        </main>

        {/* Properties panel */}
        <aside
          className={`order-3 flex-1 lg:flex-none min-h-0 w-full lg:w-72 bg-surface-raised lg:border-l border-surface-border overflow-y-auto lg:shrink-0 ${
            panel === "right" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex border-b border-surface-border shrink-0">
            <button
              onClick={() => setRightTab("properties")}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
                rightTab === "properties" ? "text-text-primary border-b-2 border-accent" : "text-text-secondary"
              }`}
            >
              Properties
            </button>
            {selectedText && (
              <button
                onClick={() => setRightTab("text")}
                className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
                  rightTab === "text" ? "text-text-primary border-b-2 border-accent" : "text-text-secondary"
                }`}
              >
                Text
              </button>
            )}
          </div>

          {rightTab === "properties" || !selectedText ? (
            <div className="p-4 space-y-4">
              {!selected ? (
                <p className="text-xs text-text-secondary">
                  {selectedIds.length > 1 ? "Multiple elements selected." : "Select an element to edit it."}
                </p>
              ) : (
                <>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">Transform</div>
                  {xf && (
                    <>
                      <Slider label="X" min={-1000} max={1000} value={Math.round(xf.x)} onChange={(v) => patchTransform({ x: v })} />
                      <Slider label="Y" min={-1000} max={1000} value={Math.round(xf.y)} onChange={(v) => patchTransform({ y: v })} />
                      <Slider label="Rotation" min={-180} max={180} value={Math.round(xf.angleDeg)} onChange={(v) => patchTransform({ angleDeg: v })} unit="°" />
                      <Slider label="Scale X" min={5} max={400} value={Math.round(xf.sx * 100)} onChange={(v) => patchTransform({ sx: v / 100 })} unit="%" />
                      <Slider label="Scale Y" min={5} max={400} value={Math.round(xf.sy * 100)} onChange={(v) => patchTransform({ sy: v / 100 })} unit="%" />
                    </>
                  )}
                  <Slider
                    label="Opacity"
                    min={0}
                    max={1}
                    step={0.01}
                    value={selected.opacity}
                    onChange={(v) => updateNode(selected.id, { opacity: v })}
                  />
                  <div className="flex items-center gap-2 pt-2 border-t border-surface-border">
                    <input
                      id="locked"
                      type="checkbox"
                      checked={selected.locked}
                      onChange={(e) => updateNode(selected.id, { locked: e.target.checked })}
                      className="accent-accent"
                    />
                    <label htmlFor="locked" className="text-xs text-text-primary">Locked</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="visible"
                      type="checkbox"
                      checked={selected.visible}
                      onChange={(e) => updateNode(selected.id, { visible: e.target.checked })}
                      className="accent-accent"
                    />
                    <label htmlFor="visible" className="text-xs text-text-primary">Visible</label>
                  </div>

                  {(selected.fill || selected.stroke) && (
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">Appearance</div>
                  )}
                  {selected.fill && (
                    <ColorPicker
                      label="Fill"
                      value={selected.fill.color}
                      onChange={(v) => updateNode(selected.id, { fill: { ...selected.fill!, color: v } })}
                    />
                  )}
                  {selected.stroke && (
                    <>
                      <ColorPicker
                        label="Stroke"
                        value={selected.stroke.color}
                        onChange={(v) => updateNode(selected.id, { stroke: { ...selected.stroke!, color: v } })}
                      />
                      <Slider
                        label="Stroke Width"
                        min={0}
                        max={30}
                        step={0.5}
                        value={selected.stroke.width}
                        onChange={(v) => updateNode(selected.id, { stroke: { ...selected.stroke!, width: v } })}
                      />
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="p-4 space-y-4">
              <div className="space-y-1">
                <label className="text-xs text-text-secondary">Text Content</label>
                <textarea
                  rows={2}
                  value={selectedText.content}
                  onChange={(e) => updateNode(selectedText.id, { content: e.target.value })}
                  className="w-full px-2 py-1.5 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary resize-none"
                />
              </div>
              <Select
                label="Font Family"
                value={selectedText.fontFamily}
                options={FONT_OPTIONS}
                onChange={(v) => updateNode(selectedText.id, { fontFamily: v })}
              />
              <Slider label="Size" min={8} max={240} value={selectedText.fontSize} onChange={(v) => updateNode(selectedText.id, { fontSize: v })} />
              <Select
                label="Weight"
                value={String(selectedText.fontWeight)}
                options={WEIGHT_OPTIONS}
                onChange={(v) => updateNode(selectedText.id, { fontWeight: Number(v) })}
              />
              <Slider label="Letter Spacing" min={-10} max={40} value={selectedText.letterSpacing} onChange={(v) => updateNode(selectedText.id, { letterSpacing: v })} />
              {selectedText.fill && (
                <ColorPicker label="Colour" value={selectedText.fill.color} onChange={(v) => updateNode(selectedText.id, { fill: { ...selectedText.fill!, color: v } })} />
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
