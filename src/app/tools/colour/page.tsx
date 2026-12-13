"use client";

import { useEffect, useMemo, useState } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import Slider from "@/components/ui/Slider";
import Select from "@/components/ui/Select";
import ColorPicker from "@/components/ui/ColorPicker";
import { useDesignStore } from "@/core/store";
import { generateId } from "@/core/identity";
import type { RawNode } from "@/core/types";
import {
  hex2rgb,
  rgb2hex,
  rgb2hsl,
  hsl2hex,
  generateHarmony,
  gradientCSS,
  gradientSVGDef,
  loadSavedPalettes,
  persistSavedPalettes,
  DEFAULT_COLOUR_PARAMS,
  type HarmonyType,
  type GradientType,
  type GradientStop,
  type SavedPalette,
  type ColourSwatch,
} from "@/engines/colour/engine";

// Rounded to avoid floating-point hydration mismatches between server/client.
function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

type Tab = "gradient" | "combos" | "saved";

const HARMONY_OPTIONS: { label: string; value: HarmonyType }[] = [
  { label: "Complementary", value: "complementary" },
  { label: "Analogous", value: "analogous" },
  { label: "Triadic", value: "triadic" },
  { label: "Split Complementary", value: "split" },
  { label: "Tetradic", value: "tetradic" },
  { label: "Monochromatic", value: "mono" },
];

// ── Applying colour to the selected workspace element ──
// The Workspace page (and its live SVG) may not be mounted at all when this
// runs — this tool is a separate route, and Next.js unmounts a page's DOM
// entirely on navigation away from it. So this can't query a live
// `[data-id]` element the way the original single-page app did (where every
// "page" stayed in the DOM, just hidden). Instead, operate on the node's own
// data in the store: for a raw-markup node, parse its markup in a detached
// (unattached-to-any-document) DOM, patch it there, and serialize back to a
// string; for a structured node, patch its own fill/stroke field directly.
function parseMarkupFragment(markup: string): Element {
  const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`, "image/svg+xml");
  return doc.documentElement;
}

function serializeChildren(root: Element): string {
  return Array.from(root.children)
    .map((el) => new XMLSerializer().serializeToString(el))
    .join("");
}

function applyAttrToSelected(attr: "fill" | "stroke", value: string): boolean {
  const { selectedIds, nodes, updateNode, pushHistory } = useDesignStore.getState();
  const id = selectedIds[0];
  const node = id ? nodes[id] : undefined;
  if (!node) return false;

  if (node.type === "raw") {
    const root = parseMarkupFragment(node.markup);
    const targets = root.querySelectorAll(`[${attr}]`);
    if (targets.length === 0) return false;
    targets.forEach((el) => {
      if (el.getAttribute(attr) !== "none") el.setAttribute(attr, value);
    });
    pushHistory(attr === "fill" ? "Apply Fill" : "Apply Stroke");
    updateNode(id!, { markup: serializeChildren(root) } as Partial<RawNode>);
    return true;
  }

  // Structured node: patch its own fill/stroke field directly.
  pushHistory(attr === "fill" ? "Apply Fill" : "Apply Stroke");
  if (attr === "fill") {
    if (node.fill?.color === "none") return false;
    updateNode(id!, { fill: { ...(node.fill ?? {}), color: value } });
  } else {
    if (node.stroke?.color === "none") return false;
    updateNode(id!, { stroke: { width: 1, ...(node.stroke ?? {}), color: value } });
  }
  return true;
}

function applyGradientToSelected(type: GradientType, angle: number, stops: GradientStop[]): boolean {
  const { selectedIds, nodes, updateNode, pushHistory } = useDesignStore.getState();
  const id = selectedIds[0];
  const node = id ? nodes[id] : undefined;
  if (!node) return false;

  const defId = "wsgrad" + generateId().replace(/[^a-zA-Z0-9]/g, "");
  const defStr = gradientSVGDef(defId, type, angle, stops);

  if (node.type === "raw") {
    const root = parseMarkupFragment(node.markup);
    const targets = root.querySelectorAll("[fill]");
    if (targets.length === 0) return false;
    const defsEl = parseMarkupFragment(`<defs>${defStr}</defs>`).firstElementChild!;
    root.insertBefore(defsEl, root.firstChild);
    targets.forEach((el) => {
      if (el.getAttribute("fill") !== "none") el.setAttribute("fill", `url(#${defId})`);
    });
    pushHistory("Apply Gradient Fill");
    updateNode(id!, { markup: serializeChildren(root) } as Partial<RawNode>);
    return true;
  }

  // Structured node: gradients need a <defs> entry in the live canvas SVG,
  // which this route can't reach, so fall back to applying the gradient's
  // first stop colour as a flat fill instead of silently doing nothing.
  if (node.fill?.color === "none") return false;
  pushHistory("Apply Gradient Fill");
  const first = [...stops].sort((a, b) => a.pos - b.pos)[0];
  updateNode(id!, { fill: { ...(node.fill ?? {}), color: first?.color ?? "#000000" } });
  return true;
}

export default function ColourPage() {
  const [tab, setTab] = useState<Tab>("gradient");
  const [clrCurrent, setClrCurrent] = useState("#345c46");

  const [gradType, setGradType] = useState<GradientType>("linear");
  const [gradAngle, setGradAngle] = useState(90);
  const [gradStops, setGradStops] = useState<GradientStop[]>([
    { color: "#345c46", pos: 0 },
    { color: "#ec4899", pos: 100 },
  ]);

  const [harmony, setHarmony] = useState<HarmonyType>(DEFAULT_COLOUR_PARAMS.harmony);
  const [hue, setHue] = useState(DEFAULT_COLOUR_PARAMS.hue);
  const [sat, setSat] = useState(DEFAULT_COLOUR_PARAMS.sat);
  const [lit, setLit] = useState(DEFAULT_COLOUR_PARAMS.lit);
  const [count, setCount] = useState(DEFAULT_COLOUR_PARAMS.count);

  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>([]);
  const [applyTick, setApplyTick] = useState(0);

  const selectedIds = useDesignStore((s) => s.selectedIds);
  const nodes = useDesignStore((s) => s.nodes);
  const deselectAll = useDesignStore((s) => s.deselectAll);

  useEffect(() => {
    setSavedPalettes(loadSavedPalettes());
  }, []);

  const rgb = useMemo(() => hex2rgb(clrCurrent), [clrCurrent]);
  const hsl = useMemo(() => rgb2hsl(rgb.r, rgb.g, rgb.b), [rgb]);

  const swatches = useMemo<ColourSwatch[]>(() => generateHarmony(harmony, hue, sat, lit, count), [harmony, hue, sat, lit, count]);

  const setCustomHex = (hex: string) => {
    if (!/^#[0-9a-fA-F]{3,6}$/.test(hex)) return;
    const { r, g, b } = hex2rgb(hex);
    setClrCurrent(rgb2hex(r, g, b));
  };

  const setFromRGB = (next: Partial<{ r: number; g: number; b: number }>) => {
    const r = next.r ?? rgb.r,
      g = next.g ?? rgb.g,
      b = next.b ?? rgb.b;
    setClrCurrent(rgb2hex(r, g, b));
  };

  const setFromHSL = (next: Partial<{ h: number; s: number; l: number }>) => {
    const h = next.h ?? hsl.h,
      s = next.s ?? hsl.s,
      l = next.l ?? hsl.l;
    setClrCurrent(hsl2hex(h, s, l));
  };

  const gradCSS = useMemo(() => gradientCSS(gradType, gradAngle, gradStops), [gradType, gradAngle, gradStops]);

  const selectedId = selectedIds[0];
  const selectedNode = selectedId ? nodes[selectedId] : undefined;

  const gradUpdateStop = (i: number, field: "color" | "pos", val: string) => {
    setGradStops((prev) => {
      const copy = [...prev];
      if (!copy[i]) return prev;
      if (field === "color") {
        if (!/^#[0-9a-fA-F]{3,6}$/.test(val)) return prev;
        copy[i] = { ...copy[i], color: val };
      } else {
        copy[i] = { ...copy[i], pos: Math.max(0, Math.min(100, parseFloat(val) || 0)) };
      }
      return copy;
    });
  };
  const gradAddStop = () => setGradStops((prev) => [...prev, { color: "#ffffff", pos: 50 }].sort((a, b) => a.pos - b.pos));
  const gradRemoveStop = (i: number) => setGradStops((prev) => (prev.length > 2 ? prev.filter((_, idx) => idx !== i) : prev));

  const saveCurrentColor = () => {
    const next = [{ name: "Colour", colors: [clrCurrent] }, ...savedPalettes];
    setSavedPalettes(next);
    persistSavedPalettes(next);
  };
  const savePalette = () => {
    if (!swatches.length) return;
    const label = HARMONY_OPTIONS.find((o) => o.value === harmony)?.label || "Palette";
    const next = [{ name: label, colors: swatches.map((s) => s.hex) }, ...savedPalettes];
    setSavedPalettes(next);
    persistSavedPalettes(next);
  };
  const deleteSaved = (i: number) => {
    const next = savedPalettes.filter((_, idx) => idx !== i);
    setSavedPalettes(next);
    persistSavedPalettes(next);
  };

  const doApplyFill = () => {
    if (applyAttrToSelected("fill", clrCurrent)) setApplyTick((t) => t + 1);
  };
  const doApplyStroke = () => {
    if (applyAttrToSelected("stroke", clrCurrent)) setApplyTick((t) => t + 1);
  };
  const doApplyGradient = () => {
    if (applyGradientToSelected(gradType, gradAngle, gradStops)) setApplyTick((t) => t + 1);
  };

  const sideNav = (
    <div className="flex gap-1 p-1 bg-surface-overlay rounded-lg mb-4">
      {(["gradient", "combos", "saved"] as Tab[]).map((t) => (
        <button
          key={t}
          onClick={() => setTab(t)}
          className={`flex-1 py-1.5 text-xs rounded-md transition-colors capitalize ${
            tab === t ? "bg-accent text-on-accent" : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );

  const gradientPanel = (
    <div className="space-y-4">
      <Select
        label="Gradient Type"
        value={gradType}
        options={[
          { value: "linear", label: "Linear" },
          { value: "radial", label: "Radial" },
        ]}
        onChange={(v) => setGradType(v as GradientType)}
      />
      {gradType === "linear" && <Slider label="Angle" min={0} max={360} value={gradAngle} onChange={setGradAngle} unit="°" />}

      <div className="pt-2 border-t border-surface-border">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Colour Stops</h4>
        <div className="space-y-2">
          {gradStops.map((s, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <input
                type="color"
                value={s.color}
                onChange={(e) => gradUpdateStop(i, "color", e.target.value)}
                className="w-6 h-6 rounded border border-surface-border cursor-pointer bg-transparent"
              />
              <input
                type="text"
                value={s.color}
                onChange={(e) => gradUpdateStop(i, "color", e.target.value)}
                className="w-16 px-1.5 py-1 text-[11px] font-mono bg-surface-overlay border border-surface-border rounded text-text-primary"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={s.pos}
                onChange={(e) => gradUpdateStop(i, "pos", e.target.value)}
                className="w-12 px-1.5 py-1 text-[11px] bg-surface-overlay border border-surface-border rounded text-text-primary"
              />
              <span className="text-[10px] text-text-secondary">%</span>
              {gradStops.length > 2 && (
                <button onClick={() => gradRemoveStop(i)} className="text-text-secondary hover:text-text-primary text-xs px-1">
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
        <button onClick={gradAddStop} className="mt-2 px-2 py-1 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">
          + Add Stop
        </button>
      </div>

      <div className="pt-2 border-t border-surface-border">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Apply To Workspace</h4>
        <button onClick={doApplyGradient} className="w-full px-2 py-1.5 text-[11px] rounded bg-accent/20 text-accent hover:bg-accent/30">
          Apply Gradient Fill
        </button>
      </div>
    </div>
  );

  const combosPanel = (
    <div className="space-y-4">
      <Select label="Harmony" value={harmony} options={HARMONY_OPTIONS} onChange={(v) => setHarmony(v as HarmonyType)} />
      <Slider label="Base Hue" min={0} max={360} value={hue} onChange={setHue} unit="°" />
      <Slider label="Saturation" min={0} max={100} value={sat} onChange={setSat} unit="%" />
      <Slider label="Lightness" min={0} max={100} value={lit} onChange={setLit} unit="%" />
      {(harmony === "analogous" || harmony === "mono") && <Slider label="Count" min={3} max={12} value={count} onChange={setCount} />}

      <button onClick={savePalette} className="w-full px-2 py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">
        💾 Save Palette
      </button>

      <div className="pt-2 border-t border-surface-border">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">Palette</h4>
        <div className="space-y-1.5">
          {swatches.map((s, i) => (
            <div
              key={i}
              onClick={() => setClrCurrent(s.hex)}
              className="flex items-center gap-2 p-1.5 rounded cursor-pointer hover:bg-surface-overlay"
            >
              <div className="w-6 h-6 rounded border border-surface-border shrink-0" style={{ background: s.hex }} />
              <div className="text-left">
                <div className="text-xs font-mono">{s.hex}</div>
                <div className="text-[10px] text-text-secondary">
                  H:{Math.round(s.h)} S:{Math.round(s.s)} L:{Math.round(s.l)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const savedPanel = (
    <div className="space-y-3">
      {savedPalettes.length === 0 && <p className="text-[11px] text-text-secondary">No saved colours or palettes yet.</p>}
      {savedPalettes.map((p, i) => (
        <div key={i} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-primary">{p.name}</span>
            <button onClick={() => deleteSaved(i)} className="text-text-secondary hover:text-text-primary text-xs">
              ✕
            </button>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {p.colors.map((hex, j) => (
              <div
                key={j}
                title={hex}
                onClick={() => setClrCurrent(hex)}
                className="w-6 h-6 rounded border border-surface-border cursor-pointer"
                style={{ background: hex }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const controls = (
    <div>
      {sideNav}
      {tab === "gradient" && gradientPanel}
      {tab === "combos" && combosPanel}
      {tab === "saved" && savedPanel}
    </div>
  );

  const pickerPanel = (
    <div className="space-y-4">
      <ColorPicker label="Custom Colour" value={clrCurrent} onChange={setCustomHex} />

      <div className="pt-2 border-t border-surface-border space-y-3">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">RGB</h4>
        <Slider label="R" min={0} max={255} value={Math.round(rgb.r)} onChange={(v) => setFromRGB({ r: v })} />
        <Slider label="G" min={0} max={255} value={Math.round(rgb.g)} onChange={(v) => setFromRGB({ g: v })} />
        <Slider label="B" min={0} max={255} value={Math.round(rgb.b)} onChange={(v) => setFromRGB({ b: v })} />
      </div>

      <div className="pt-2 border-t border-surface-border space-y-3">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">HSL</h4>
        <Slider label="H" min={0} max={360} value={Math.round(hsl.h)} onChange={(v) => setFromHSL({ h: v })} unit="°" />
        <Slider label="S" min={0} max={100} value={Math.round(hsl.s)} onChange={(v) => setFromHSL({ s: v })} unit="%" />
        <Slider label="L" min={0} max={100} value={Math.round(hsl.l)} onChange={(v) => setFromHSL({ l: v })} unit="%" />
      </div>

      <button onClick={saveCurrentColor} className="w-full px-2 py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">
        💾 Save Colour
      </button>

      <div className="pt-2 border-t border-surface-border space-y-2">
        <h4 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">Apply To Workspace</h4>
        <p className="text-[11px] text-text-secondary" key={applyTick}>
          {selectedNode ? `Element selected (${selectedNode.name || "workspace"})` : "No element selected — select one in Workspace first"}
        </p>
        <div className="grid grid-cols-1 gap-1.5">
          <button onClick={doApplyFill} className="px-2 py-1.5 text-[11px] rounded bg-accent/20 text-accent hover:bg-accent/30">
            Apply as Fill
          </button>
          <button onClick={doApplyStroke} className="px-2 py-1.5 text-[11px] rounded bg-accent/20 text-accent hover:bg-accent/30">
            Apply as Outline
          </button>
          <button onClick={deselectAll} className="px-2 py-1.5 text-[11px] rounded bg-surface-overlay hover:bg-surface-border">
            Clear Selection
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <ToolLayout title="Colour Palette Tools" controls={controls} properties={pickerPanel}>
      <ArtboardFrame label="Colour" width={800} height={600} enableWheelZoom>
        <div className="w-full h-full flex flex-col items-center justify-center gap-5">
          <div className="flex items-center gap-5">
            <div
              className="w-[140px] h-[90px] rounded-xl border border-white/10"
              style={{ background: clrCurrent, boxShadow: "0 4px 16px rgba(0,0,0,.4)" }}
            />
            <div>
              <div className="font-mono text-lg font-bold text-text-primary">{clrCurrent.toUpperCase()}</div>
              <div className="font-mono text-[11px] text-text-secondary mt-1">
                RGB {Math.round(rgb.r)}, {Math.round(rgb.g)}, {Math.round(rgb.b)}
              </div>
              <div className="font-mono text-[11px] text-text-secondary">
                HSL {Math.round(hsl.h)}°, {Math.round(hsl.s)}%, {Math.round(hsl.l)}%
              </div>
            </div>
          </div>

          <div className="w-[420px] h-[70px] rounded-xl border border-white/10" style={{ background: gradCSS }} />

          <div className="flex gap-3">
            {swatches.map((s, i) => (
              <div key={i} className="cursor-pointer" onClick={() => setClrCurrent(s.hex)}>
                <div className="w-14 h-14 rounded-lg border border-white/10" style={{ background: s.hex }} />
                <div className="text-center mt-1 text-[10px] font-mono text-text-secondary">{s.hex}</div>
              </div>
            ))}
          </div>

          <svg width={180} height={180} viewBox="0 0 200 200">
            {Array.from({ length: 360 }, (_, i) => (
              <line
                key={i}
                x1={100}
                y1={100}
                x2={r2(100 + 85 * Math.cos((i * Math.PI) / 180))}
                y2={r2(100 + 85 * Math.sin((i * Math.PI) / 180))}
                stroke={`hsl(${i}, ${sat}%, ${lit}%)`}
                strokeWidth={3}
              />
            ))}
            {swatches.map((s, i) => {
              const a = (s.h * Math.PI) / 180;
              return (
                <circle
                  key={i}
                  cx={r2(100 + 75 * Math.cos(a))}
                  cy={r2(100 + 75 * Math.sin(a))}
                  r={6}
                  fill={s.hex}
                  stroke="#fff"
                  strokeWidth={2}
                />
              );
            })}
          </svg>
        </div>
      </ArtboardFrame>
    </ToolLayout>
  );
}
