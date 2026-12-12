"use client";

import { useState, useMemo } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import Slider from "@/components/ui/Slider";
import ColorPicker from "@/components/ui/ColorPicker";
import Select from "@/components/ui/Select";
import SVGCanvas from "@/components/canvas/SVGCanvas";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import { useDesignStore } from "@/core/store";
import { generateId } from "@/core/identity";
import type { CanvasSettings } from "@/core/types";
import {
  generateGrid,
  DEFAULT_GRID_PARAMS,
  type GridParams,
  type GridType,
} from "@/engines/grid/engine";
import { downloadSVG } from "@/engines/export/engine";

const GRID_OPTIONS: { label: string; value: GridType }[] = [
  { label: "Square", value: "square" },
  { label: "Hexagonal", value: "hex" },
  { label: "Triangular", value: "triangular" },
  { label: "Isometric", value: "isometric" },
  { label: "Radial", value: "radial" },
];

// This tool's own artboard, so Workspace settings such as its background don't leak in.
const GRID_CANVAS: CanvasSettings = {
  width: 700,
  height: 500,
  backgroundColor: "#0a0a0a",
  backgroundTransparent: false,
  showGrid: true,
  gridSize: 20,
  showRulers: true,
  snapToGrid: false,
  snapToObjects: false,
  zoom: 1,
  panX: 0,
  panY: 0,
};

export default function GridPage() {
  const [params, setParams] = useState<GridParams>(DEFAULT_GRID_PARAMS);
  const { addNodes } = useDesignStore();

  const previewNodes = useMemo(() => generateGrid(params), [params]);

  const patch = (p: Partial<GridParams>) =>
    setParams((prev) => ({ ...prev, ...p }));

  const handleSendToWorkspace = () => {
    // Grouped, so the grid moves as one piece. Ungroup in the Workspace to edit single cells.
    const groupId = generateId();
    addNodes(generateGrid(params).map((node) => ({ ...node, groupId })));
  };

  const handleExportSVG = () => {
    downloadSVG(generateGrid(params), GRID_CANVAS, "grid.svg");
  };

  const isRadial = params.gridType === "radial";

  const controls = (
    <div className="space-y-5">
      <Select
        label="Grid Type"
        value={params.gridType}
        onChange={(v) => patch({ gridType: v as GridType })}
        options={GRID_OPTIONS}
      />

      {!isRadial && (
        <>
          <Slider
            label="Columns"
            min={1}
            max={20}
            step={1}
            value={params.columns}
            onChange={(v) => patch({ columns: v })}
          />
          <Slider
            label="Rows"
            min={1}
            max={20}
            step={1}
            value={params.rows}
            onChange={(v) => patch({ rows: v })}
          />
        </>
      )}

      <Slider
        label="Cell Size"
        min={10}
        max={120}
        value={params.cellSize}
        onChange={(v) => patch({ cellSize: v })}
        unit="px"
      />

      {!isRadial && (
        <Slider
          label="Gap"
          min={0}
          max={20}
          step={1}
          value={params.gap}
          onChange={(v) => patch({ gap: v })}
          unit="px"
        />
      )}

      {isRadial && (
        <>
          <Slider
            label="Rings"
            min={1}
            max={15}
            step={1}
            value={params.radialRings}
            onChange={(v) => patch({ radialRings: v })}
          />
          <Slider
            label="Segments"
            min={3}
            max={36}
            step={1}
            value={params.radialSegments}
            onChange={(v) => patch({ radialSegments: v })}
          />
        </>
      )}

      <ColorPicker
        label="Stroke Color"
        value={params.strokeColor}
        onChange={(v) => patch({ strokeColor: v })}
      />

      <Slider
        label="Stroke Width"
        min={0.5}
        max={5}
        step={0.5}
        value={params.strokeWidth}
        onChange={(v) => patch({ strokeWidth: v })}
        unit="px"
      />

      {!isRadial && (
        <>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="fillCells"
              checked={params.fillCells}
              onChange={(e) => patch({ fillCells: e.target.checked })}
              className="accent-accent"
            />
            <label htmlFor="fillCells" className="text-sm text-text-primary">
              Fill cells
            </label>
          </div>

          {params.fillCells && (
            <ColorPicker
              label="Fill Color"
              value={params.fillColor}
              onChange={(v) => patch({ fillColor: v })}
            />
          )}

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="altColors"
              checked={params.alternateColors}
              onChange={(e) =>
                patch({ alternateColors: e.target.checked })
              }
              className="accent-accent"
            />
            <label htmlFor="altColors" className="text-sm text-text-primary">
              Alternate colors
            </label>
          </div>

          {params.alternateColors && (
            <ColorPicker
              label="Alt Color"
              value={params.altColor}
              onChange={(v) => patch({ altColor: v })}
            />
          )}
        </>
      )}

      <Slider
        label="Opacity"
        min={0}
        max={1}
        step={0.01}
        value={params.opacity}
        onChange={(v) => patch({ opacity: v })}
      />
    </div>
  );

  return (
    <ToolLayout
      title="Grid Generator"
      controls={controls}
      onSendToWorkspace={handleSendToWorkspace}
      onExport={handleExportSVG}
    >
      <ArtboardFrame label="Artboard — Grid" width={700} height={500}>
        {/* Same settings as the exported file, independent of the Workspace. */}
        <SVGCanvas nodes={previewNodes} canvas={GRID_CANVAS} />
      </ArtboardFrame>
    </ToolLayout>
  );
}
