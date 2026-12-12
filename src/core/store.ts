"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type {
  SceneNode,
  CanvasSettings,
  ExportSettings,
} from "./types";
import { IDENTITY_MATRIX, generateId } from "./identity";

// ─── Undo / Redo via immer patches ──────────────────────────────────

interface HistoryEntry {
  label: string;
  nodes: Record<string, SceneNode>;
  order: string[];
  selectedIds: string[];
}

const MAX_HISTORY = 60;

// ─── Store shape ────────────────────────────────────────────────────

export interface DesignStore {
  // Scene graph
  nodes: Record<string, SceneNode>;
  order: string[]; // z-order (first = bottom)

  // Selection
  selectedIds: string[];
  hoveredId: string | null;

  // Canvas
  canvas: CanvasSettings;

  // History
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];

  // Export
  exportSettings: ExportSettings;

  // ── Node CRUD ───────────────────────────────────────────────────
  addNode: (node: SceneNode) => void;
  addNodes: (nodes: SceneNode[]) => void;
  updateNode: (id: string, patch: Partial<SceneNode>) => void;
  removeNode: (id: string) => void;
  removeNodes: (ids: string[]) => void;
  reorderNode: (id: string, newIndex: number) => void;

  // ── Selection ───────────────────────────────────────────────────
  select: (id: string) => void;
  selectMultiple: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  deselectAll: () => void;
  selectAll: () => void;
  setHovered: (id: string | null) => void;

  // ── Canvas ──────────────────────────────────────────────────────
  setCanvas: (patch: Partial<CanvasSettings>) => void;

  // ── History ─────────────────────────────────────────────────────
  pushHistory: (label: string) => void;
  undo: () => void;
  redo: () => void;

  // ── Export ──────────────────────────────────────────────────────
  setExportSettings: (patch: Partial<ExportSettings>) => void;

  // ── Bulk import (from tools → workspace) ───────────────────────
  importNodes: (nodes: SceneNode[]) => void;
  clearAll: () => void;
}

const DEFAULT_CANVAS: CanvasSettings = {
  width: 1200,
  height: 800,
  backgroundColor: "#0a0a0a",
  backgroundTransparent: false,
  showGrid: true,
  gridSize: 20,
  showRulers: true,
  snapToGrid: false,
  snapToObjects: true,
  zoom: 1,
  panX: 0,
  panY: 0,
};

const DEFAULT_EXPORT: ExportSettings = {
  format: "png",
  width: 1200,
  height: 800,
  scale: 2,
  includeBackground: true,
  selectedOnly: false,
};

export const useDesignStore = create<DesignStore>()(
  immer((set, get) => ({
    nodes: {},
    order: [],
    selectedIds: [],
    hoveredId: null,
    canvas: { ...DEFAULT_CANVAS },
    undoStack: [],
    redoStack: [],
    exportSettings: { ...DEFAULT_EXPORT },

    // ── Node CRUD ─────────────────────────────────────────────────

    addNode: (node) =>
      set((s) => {
        s.nodes[node.id] = node;
        s.order.push(node.id);
      }),

    addNodes: (nodes) =>
      set((s) => {
        for (const n of nodes) {
          s.nodes[n.id] = n;
          s.order.push(n.id);
        }
      }),

    updateNode: (id, patch) =>
      set((s) => {
        if (s.nodes[id]) {
          Object.assign(s.nodes[id], patch);
        }
      }),

    removeNode: (id) =>
      set((s) => {
        delete s.nodes[id];
        s.order = s.order.filter((x) => x !== id);
        s.selectedIds = s.selectedIds.filter((x) => x !== id);
      }),

    removeNodes: (ids) =>
      set((s) => {
        const idSet = new Set(ids);
        for (const id of ids) delete s.nodes[id];
        s.order = s.order.filter((x) => !idSet.has(x));
        s.selectedIds = s.selectedIds.filter((x) => !idSet.has(x));
      }),

    reorderNode: (id, newIndex) =>
      set((s) => {
        const idx = s.order.indexOf(id);
        if (idx === -1) return;
        s.order.splice(idx, 1);
        s.order.splice(newIndex, 0, id);
      }),

    // ── Selection ─────────────────────────────────────────────────

    select: (id) =>
      set((s) => {
        s.selectedIds = [id];
      }),

    selectMultiple: (ids) =>
      set((s) => {
        s.selectedIds = ids;
      }),

    toggleSelect: (id) =>
      set((s) => {
        const idx = s.selectedIds.indexOf(id);
        if (idx === -1) s.selectedIds.push(id);
        else s.selectedIds.splice(idx, 1);
      }),

    deselectAll: () =>
      set((s) => {
        s.selectedIds = [];
      }),

    selectAll: () =>
      set((s) => {
        s.selectedIds = [...s.order];
      }),

    setHovered: (id) =>
      set((s) => {
        s.hoveredId = id;
      }),

    // ── Canvas ────────────────────────────────────────────────────

    setCanvas: (patch) =>
      set((s) => {
        Object.assign(s.canvas, patch);
      }),

    // ── History ───────────────────────────────────────────────────

    pushHistory: (label) =>
      set((s) => {
        const snap: HistoryEntry = {
          label,
          nodes: JSON.parse(JSON.stringify(s.nodes)),
          order: [...s.order],
          selectedIds: [...s.selectedIds],
        };
        s.undoStack.push(snap);
        if (s.undoStack.length > MAX_HISTORY) s.undoStack.shift();
        s.redoStack = [];
      }),

    undo: () =>
      set((s) => {
        const entry = s.undoStack.pop();
        if (!entry) return;
        // push current state to redo
        s.redoStack.push({
          label: "redo",
          nodes: JSON.parse(JSON.stringify(s.nodes)),
          order: [...s.order],
          selectedIds: [...s.selectedIds],
        });
        s.nodes = entry.nodes as any;
        s.order = entry.order;
        s.selectedIds = entry.selectedIds;
      }),

    redo: () =>
      set((s) => {
        const entry = s.redoStack.pop();
        if (!entry) return;
        s.undoStack.push({
          label: "undo",
          nodes: JSON.parse(JSON.stringify(s.nodes)),
          order: [...s.order],
          selectedIds: [...s.selectedIds],
        });
        s.nodes = entry.nodes as any;
        s.order = entry.order;
        s.selectedIds = entry.selectedIds;
      }),

    // ── Export ─────────────────────────────────────────────────────

    setExportSettings: (patch) =>
      set((s) => {
        Object.assign(s.exportSettings, patch);
      }),

    // ── Bulk ──────────────────────────────────────────────────────

    importNodes: (nodes) =>
      set((s) => {
        for (const n of nodes) {
          s.nodes[n.id] = n;
          if (!s.order.includes(n.id)) s.order.push(n.id);
        }
      }),

    clearAll: () =>
      set((s) => {
        s.nodes = {};
        s.order = [];
        s.selectedIds = [];
        s.undoStack = [];
        s.redoStack = [];
      }),
  }))
);
