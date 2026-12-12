"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import Slider from "@/components/ui/Slider";
import ColorPicker from "@/components/ui/ColorPicker";
import Select from "@/components/ui/Select";
import { useDesignStore } from "@/core/store";
import { generateId } from "@/core/identity";
import {
  createTD3DScene,
  applyTD3DParams,
  applyTD3DMesh,
  buildTD3DGeometry,
  countTriangles,
  DEFAULT_TD3D_PARAMS,
  type TD3DParams,
  type TD3DScene,
  type TD3DMode,
  type TD3DQuickShape,
  type TD3DFontKey,
  type TD3DBgMode,
} from "@/engines/td3d/engine";

const QUICKSHAPE_OPTIONS: { label: string; value: TD3DQuickShape }[] = [
  { label: "Circle", value: "circle" },
  { label: "Square", value: "square" },
  { label: "Triangle", value: "triangle" },
  { label: "Hexagon", value: "hexagon" },
  { label: "Star", value: "star" },
  { label: "Ring", value: "ring" },
];

const FONT_OPTIONS: { label: string; value: TD3DFontKey }[] = [
  { label: "Helvetiker", value: "helvetiker" },
  { label: "Helvetiker Bold", value: "helvetiker_bold" },
  { label: "Optimer", value: "optimer" },
  { label: "Gentilis", value: "gentilis" },
];

export default function TD3DPage() {
  const [params, setParams] = useState<TD3DParams>(DEFAULT_TD3D_PARAMS);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<TD3DScene | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [triangles, setTriangles] = useState(0);
  const buildToken = useRef(0);

  const order = useDesignStore((s) => s.order);
  const nodes = useDesignStore((s) => s.nodes);
  const wsNodes = order.map((id) => ({ id, node: nodes[id] })).filter((n) => n.node);

  const patch = (p: Partial<TD3DParams>) => setParams((prev) => ({ ...prev, ...p }));

  // Create the scene once on mount.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    try {
      sceneRef.current = createTD3DScene(el, params);
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : String(err));
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Default the workspace-element picker to the first element once populated.
  useEffect(() => {
    if (params.mode === "workspace" && !params.wsNodeId && wsNodes[0]) {
      patch({ wsNodeId: wsNodes[0].id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.mode, wsNodes.length]);

  // Rebuild the mesh whenever the source (mode, text, font, size, picked
  // element, quick shape) or extrusion settings change. Async — text and
  // workspace sources need font loading / SVG parsing — so this guards
  // against a stale build landing after a newer one started.
  const rebuild = useCallback(async () => {
    const s = sceneRef.current;
    if (!s) return;
    const token = ++buildToken.current;
    const result = await buildTD3DGeometry(params, wsNodes);
    if (token !== buildToken.current) return; // a newer rebuild has started
    if (result.geometry) {
      applyTD3DMesh(s, result.geometry, params);
      setTriangles(countTriangles(result.geometry));
      setInfo(null);
    } else {
      setInfo(result.info);
      setTriangles(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    params.mode,
    params.text,
    params.fontKey,
    params.textSize,
    params.wsNodeId,
    params.quickShape,
    params.depth,
    params.bevelOn,
    params.bevelThickness,
    params.bevelSize,
    params.bevelSegments,
  ]);

  useEffect(() => {
    rebuild();
  }, [rebuild]);

  // Push non-geometry param changes (light, material, camera, background)
  // into the live scene without rebuilding the mesh.
  useEffect(() => {
    if (sceneRef.current && containerRef.current) {
      applyTD3DParams(sceneRef.current, containerRef.current, params);
    }
  }, [params]);

  const handleExportPNG = () => {
    const s = sceneRef.current;
    if (!s) return;
    s.renderer.render(s.scene, s.camera);
    s.renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "3d-preview.png";
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  // Places a snapshot of the current view on the artboard as an image,
  // scaled down if needed to fit and centred.
  const handleSendToWorkspace = () => {
    const s = sceneRef.current;
    if (!s) return;
    s.renderer.render(s.scene, s.camera);
    const source = s.renderer.domElement;
    const { canvas, addNode } = useDesignStore.getState();
    const fit = Math.min(1, canvas.width / source.clientWidth, canvas.height / source.clientHeight);
    const width = Math.round(source.clientWidth * fit);
    const height = Math.round(source.clientHeight * fit);

    addNode({
      id: generateId(),
      name: "3D Snapshot",
      type: "image",
      transform: [1, 0, 0, 1, (canvas.width - width) / 2, (canvas.height - height) / 2],
      opacity: 1,
      locked: false,
      visible: true,
      src: source.toDataURL("image/png"),
      width,
      height,
      naturalWidth: source.width,
      naturalHeight: source.height,
    });
  };

  const controls = (
    <div className="space-y-5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
        Extrusion
      </div>
      <Slider label="Depth" min={2} max={120} value={params.depth} onChange={(v) => patch({ depth: v })} />
      <div className="flex items-center gap-2">
        <input
          id="bevelOn"
          type="checkbox"
          checked={params.bevelOn}
          onChange={(e) => patch({ bevelOn: e.target.checked })}
          className="accent-accent"
        />
        <label htmlFor="bevelOn" className="text-xs text-text-primary">Basic bevel</label>
      </div>
      <Slider label="Bevel Thickness" min={0} max={10} step={0.5} value={params.bevelThickness} onChange={(v) => patch({ bevelThickness: v })} />
      <Slider label="Bevel Size" min={0} max={8} step={0.5} value={params.bevelSize} onChange={(v) => patch({ bevelSize: v })} />
      <Slider label="Bevel Segments" min={1} max={8} value={params.bevelSegments} onChange={(v) => patch({ bevelSegments: v })} />

      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
        Transform
      </div>
      <p className="text-[10px] text-text-secondary leading-relaxed">
        Drag inside the preview to orbit, scroll to zoom.
      </p>
      <Slider label="Field of View" min={20} max={100} value={params.fov} onChange={(v) => patch({ fov: v })} unit="°" />
      <div className="flex items-center gap-2">
        <input
          id="autoRotate"
          type="checkbox"
          checked={params.autoRotate}
          onChange={(e) => patch({ autoRotate: e.target.checked })}
          className="accent-accent"
        />
        <label htmlFor="autoRotate" className="text-xs text-text-primary">Auto-rotate</label>
      </div>

      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
        Lighting
      </div>
      <Slider label="Ambient" min={0} max={150} value={params.ambient} onChange={(v) => patch({ ambient: v })} unit="%" />
      <Slider label="Directional" min={0} max={200} value={params.dirIntensity} onChange={(v) => patch({ dirIntensity: v })} unit="%" />
      <ColorPicker label="Light Colour" value={params.lightColor} onChange={(v) => patch({ lightColor: v })} />
      <Slider label="Azimuth" min={0} max={360} value={params.lightAzimuth} onChange={(v) => patch({ lightAzimuth: v })} unit="°" />
      <Slider label="Elevation" min={5} max={90} value={params.lightElevation} onChange={(v) => patch({ lightElevation: v })} unit="°" />

      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
        Material
      </div>
      <ColorPicker label="Colour" value={params.matColor} onChange={(v) => patch({ matColor: v })} />
      <Slider label="Metalness" min={0} max={100} value={Math.round(params.metalness * 100)} onChange={(v) => patch({ metalness: v / 100 })} unit="%" />
      <Slider label="Roughness" min={0} max={100} value={Math.round(params.roughness * 100)} onChange={(v) => patch({ roughness: v / 100 })} unit="%" />
      <div className="flex items-center gap-2">
        <input
          id="flatShading"
          type="checkbox"
          checked={params.flatShading}
          onChange={(e) => patch({ flatShading: e.target.checked })}
          className="accent-accent"
        />
        <label htmlFor="flatShading" className="text-xs text-text-primary">Flat shading</label>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="wireframe"
          type="checkbox"
          checked={params.wireframe}
          onChange={(e) => patch({ wireframe: e.target.checked })}
          className="accent-accent"
        />
        <label htmlFor="wireframe" className="text-xs text-text-primary">Wireframe</label>
      </div>

      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary pt-2 border-t border-surface-border">
        Background
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {(["solid", "transparent"] as TD3DBgMode[]).map((m) => (
          <button
            key={m}
            onClick={() => patch({ bgMode: m })}
            className={`px-2 py-1.5 text-xs rounded border transition-colors ${
              params.bgMode === m
                ? "bg-accent text-white border-accent"
                : "bg-surface-overlay border-surface-border text-text-secondary hover:bg-surface-border"
            }`}
          >
            {m === "solid" ? "Solid colour" : "Studio (dark)"}
          </button>
        ))}
      </div>
      {params.bgMode === "solid" && (
        <ColorPicker label="Background" value={params.bgColor} onChange={(v) => patch({ bgColor: v })} />
      )}
      <p className="text-[10px] text-text-secondary leading-relaxed pt-2 border-t border-surface-border">
        A lightweight preview, not a full 3D modelling tool.
      </p>
    </div>
  );

  const properties = (
    <div className="space-y-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
        What to preview
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {(["text", "workspace", "quickshape"] as TD3DMode[]).map((m) => (
          <button
            key={m}
            onClick={() => patch({ mode: m })}
            className={`px-2 py-1.5 text-[11px] rounded border transition-colors capitalize ${
              params.mode === m
                ? "bg-accent text-white border-accent"
                : "bg-surface-overlay border-surface-border text-text-secondary hover:bg-surface-border"
            }`}
          >
            {m === "quickshape" ? "Quick Shape" : m}
          </button>
        ))}
      </div>

      {params.mode === "text" && (
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs text-text-secondary">Text</label>
            <textarea
              rows={2}
              maxLength={40}
              value={params.text}
              onChange={(e) => patch({ text: e.target.value })}
              className="w-full px-2 py-1.5 text-xs bg-surface-overlay border border-surface-border rounded text-text-primary resize-none"
            />
          </div>
          <Select
            label="Font"
            value={params.fontKey}
            options={FONT_OPTIONS}
            onChange={(v) => patch({ fontKey: v as TD3DFontKey })}
          />
          <Slider label="Size" min={30} max={160} value={params.textSize} onChange={(v) => patch({ textSize: v })} />
        </div>
      )}

      {params.mode === "workspace" && (
        <div className="space-y-3">
          <p className="text-[11.5px] text-text-secondary leading-relaxed">
            Pick any element you&apos;ve already built in the Workspace and preview it extruded in 3D.
          </p>
          <Select
            label="Workspace element"
            value={params.wsNodeId ?? ""}
            options={
              wsNodes.length
                ? wsNodes.map((n, i) => ({ value: n.id, label: `${i + 1}. ${n.node.name || n.node.type}` }))
                : [{ value: "", label: "(Workspace is empty)" }]
            }
            onChange={(v) => patch({ wsNodeId: v || null })}
          />
          <button
            onClick={() => rebuild()}
            className="w-full py-2 px-3 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded transition-colors"
          >
            Refresh &amp; Build
          </button>
        </div>
      )}

      {params.mode === "quickshape" && (
        <div className="space-y-3">
          <p className="text-[11.5px] text-text-secondary leading-relaxed">
            A quick primitive to preview lighting, material and extrusion settings without building anything first.
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {QUICKSHAPE_OPTIONS.map((o) => (
              <button
                key={o.value}
                onClick={() => patch({ quickShape: o.value })}
                className={`px-2 py-1.5 text-[11px] rounded border transition-colors ${
                  params.quickShape === o.value
                    ? "bg-accent text-white border-accent"
                    : "bg-surface-overlay border-surface-border text-text-secondary hover:bg-surface-border"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <ToolLayout
      title="3D Visualiser"
      controls={controls}
      properties={properties}
      onExport={handleExportPNG}
      onSendToWorkspace={triangles > 0 && !webglError ? handleSendToWorkspace : undefined}
    >
      <div className="w-full h-full relative" style={{ background: params.bgMode === "solid" ? params.bgColor : "#0a0a0a" }}>
        <div className="absolute top-3 left-3 z-10 flex gap-3 text-[11px] text-white/70 font-mono">
          <span>{info ? info : `${triangles} triangles`}</span>
        </div>
        {webglError ? (
          <div className="absolute inset-0 flex items-center justify-center text-center p-6">
            <div>
              <p className="text-sm text-text-primary mb-1">Couldn&apos;t start the 3D preview.</p>
              <p className="text-xs text-text-secondary">{webglError}</p>
            </div>
          </div>
        ) : null}
        <div ref={containerRef} className="w-full h-full" />
      </div>
    </ToolLayout>
  );
}
