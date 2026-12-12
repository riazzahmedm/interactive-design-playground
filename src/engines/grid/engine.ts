import type { ShapeNode, PathNode, SceneNode } from "@/core/types";
import { generateId, createTranslation, seededRandom } from "@/core/identity";

export type GridType = "square" | "hex" | "triangular" | "radial" | "isometric";

export interface GridParams {
  gridType: GridType;
  columns: number;
  rows: number;
  cellSize: number;
  gap: number;
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
  fillCells: boolean;
  alternateColors: boolean;
  altColor: string;
  radialRings: number;
  radialSegments: number;
  seed: number;
}

export const DEFAULT_GRID_PARAMS: GridParams = {
  gridType: "square",
  columns: 6,
  rows: 6,
  cellSize: 60,
  gap: 2,
  fillColor: "#1e1e3f",
  strokeColor: "#6366f1",
  strokeWidth: 1,
  opacity: 1,
  fillCells: true,
  alternateColors: false,
  altColor: "#312e81",
  radialRings: 5,
  radialSegments: 12,
  seed: 42,
};

function generateSquareGrid(params: GridParams): SceneNode[] {
  const nodes: SceneNode[] = [];
  const total = params.cellSize + params.gap;

  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.columns; c++) {
      const isAlt = params.alternateColors && (r + c) % 2 === 1;
      nodes.push({
        id: generateId(),
        name: `cell ${r},${c}`,
        type: "shape",
        transform: createTranslation(50 + c * total, 50 + r * total),
        fill: {
          color: params.fillCells
            ? isAlt
              ? params.altColor
              : params.fillColor
            : "none",
        },
        stroke: { color: params.strokeColor, width: params.strokeWidth },
        opacity: params.opacity,
        locked: false,
        visible: true,
        parentId: undefined,
        shapeType: "rect",
        width: params.cellSize,
        height: params.cellSize,
      } as ShapeNode);
    }
  }
  return nodes;
}

function generateHexGrid(params: GridParams): SceneNode[] {
  const nodes: SceneNode[] = [];
  const size = params.cellSize / 2;
  const w = size * Math.sqrt(3);
  const h = size * 2;

  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.columns; c++) {
      const offset = r % 2 === 1 ? w / 2 : 0;
      const x = 80 + c * (w + params.gap) + offset;
      const y = 80 + r * (h * 0.75 + params.gap);
      const isAlt = params.alternateColors && (r + c) % 2 === 1;

      const points: string[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        points.push(
          `${size * Math.cos(angle)},${size * Math.sin(angle)}`
        );
      }

      nodes.push({
        id: generateId(),
        name: `hex ${r},${c}`,
        type: "path",
        transform: createTranslation(x, y),
        fill: {
          color: params.fillCells
            ? isAlt
              ? params.altColor
              : params.fillColor
            : "none",
        },
        stroke: { color: params.strokeColor, width: params.strokeWidth },
        opacity: params.opacity,
        locked: false,
        visible: true,
        parentId: undefined,
        d: `M ${points.join(" L ")} Z`,
        closed: true,
      } as PathNode);
    }
  }
  return nodes;
}

function generateIsometricGrid(params: GridParams): SceneNode[] {
  const nodes: SceneNode[] = [];
  const s = params.cellSize;
  const hw = s * Math.cos(Math.PI / 6);
  const hh = s * Math.sin(Math.PI / 6);

  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.columns; c++) {
      const x = 300 + (c - r) * hw;
      const y = 50 + (c + r) * hh;
      const isAlt = params.alternateColors && (r + c) % 2 === 1;

      const d = `M 0,0 L ${hw},${hh} L 0,${hh * 2} L ${-hw},${hh} Z`;

      nodes.push({
        id: generateId(),
        name: `iso ${r},${c}`,
        type: "path",
        transform: createTranslation(x, y),
        fill: {
          color: params.fillCells
            ? isAlt
              ? params.altColor
              : params.fillColor
            : "none",
        },
        stroke: { color: params.strokeColor, width: params.strokeWidth },
        opacity: params.opacity,
        locked: false,
        visible: true,
        parentId: undefined,
        d,
        closed: true,
      } as PathNode);
    }
  }
  return nodes;
}

function generateRadialGrid(params: GridParams): SceneNode[] {
  const nodes: SceneNode[] = [];
  const cx = 350;
  const cy = 280;
  const ringSpacing = params.cellSize;

  // Concentric rings
  for (let ring = 1; ring <= params.radialRings; ring++) {
    const r = ring * ringSpacing;
    nodes.push({
      id: generateId(),
      name: `ring ${ring}`,
      type: "shape",
      transform: createTranslation(cx - r, cy - r),
      fill: { color: "none" },
      stroke: { color: params.strokeColor, width: params.strokeWidth },
      opacity: params.opacity,
      locked: false,
      visible: true,
      parentId: undefined,
      shapeType: "ellipse",
      width: r * 2,
      height: r * 2,
    } as ShapeNode);
  }

  // Radial lines
  const outerR = params.radialRings * ringSpacing;
  for (let seg = 0; seg < params.radialSegments; seg++) {
    const angle = (Math.PI * 2 * seg) / params.radialSegments;
    const x2 = cx + outerR * Math.cos(angle);
    const y2 = cy + outerR * Math.sin(angle);

    nodes.push({
      id: generateId(),
      name: `spoke ${seg}`,
      type: "path",
      transform: [1, 0, 0, 1, 0, 0],
      fill: { color: "none" },
      stroke: { color: params.strokeColor, width: params.strokeWidth },
      opacity: params.opacity * 0.5,
      locked: false,
      visible: true,
      parentId: undefined,
      d: `M ${cx},${cy} L ${x2},${y2}`,
      closed: false,
    } as PathNode);
  }

  return nodes;
}

function generateTriangularGrid(params: GridParams): SceneNode[] {
  const nodes: SceneNode[] = [];
  const s = params.cellSize;
  const h = (s * Math.sqrt(3)) / 2;

  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.columns; c++) {
      const x = 80 + c * (s / 2 + params.gap / 2);
      const y = 80 + r * (h + params.gap);
      const up = (r + c) % 2 === 0;
      const isAlt = params.alternateColors && !up;

      const d = up
        ? `M 0,${h} L ${s / 2},0 L ${s},${h} Z`
        : `M 0,0 L ${s},0 L ${s / 2},${h} Z`;

      nodes.push({
        id: generateId(),
        name: `tri ${r},${c}`,
        type: "path",
        transform: createTranslation(x, y),
        fill: {
          color: params.fillCells
            ? isAlt
              ? params.altColor
              : params.fillColor
            : "none",
        },
        stroke: { color: params.strokeColor, width: params.strokeWidth },
        opacity: params.opacity,
        locked: false,
        visible: true,
        parentId: undefined,
        d,
        closed: true,
      } as PathNode);
    }
  }
  return nodes;
}

export function generateGrid(params: GridParams): SceneNode[] {
  switch (params.gridType) {
    case "square":
      return generateSquareGrid(params);
    case "hex":
      return generateHexGrid(params);
    case "isometric":
      return generateIsometricGrid(params);
    case "radial":
      return generateRadialGrid(params);
    case "triangular":
      return generateTriangularGrid(params);
  }
}
