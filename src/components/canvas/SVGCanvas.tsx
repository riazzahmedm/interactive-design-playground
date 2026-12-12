"use client";

import { useRef, useState, useCallback, useEffect, type MouseEvent, type WheelEvent } from "react";
import type { SceneNode, CanvasSettings } from "@/core/types";

interface SVGCanvasProps {
  nodes: SceneNode[];
  canvas: CanvasSettings;
  selectedIds?: string[];
  onSelect?: (id: string) => void;
  onDeselect?: () => void;
  onPanZoom?: (patch: Partial<CanvasSettings>) => void;
  /** Called continuously while a node is being dragged, with the delta in SVG units. */
  onNodeMove?: (id: string, dx: number, dy: number) => void;
  /** Double-clicking a guide line removes it. */
  onRemoveGuide?: (id: string) => void;
  /** Clicking a ruler strip adds a guide at that canvas-space position (approximates the original's drag-from-ruler gesture). */
  onAddGuide?: (orientation: "horizontal" | "vertical", position: number) => void;
  className?: string;
}

// Raw-markup nodes (e.g. from the Geometric tool) can embed their own
// internal `data-id` attributes on nested elements (used for in-tool shape
// selection). Once that markup is nested inside this canvas's own per-node
// `data-id` wrapper, a plain `.closest("[data-id]")` would resolve to the
// innermost (bogus, not a real scene-node id) match instead of the real
// node id. Climb past every nested match to the outermost `[data-id]`
// ancestor, which is always this canvas's own node wrapper.
function resolveNodeId(target: Element): string | null {
  let el: Element | null = target.closest("[data-id]");
  let result: string | null = null;
  while (el) {
    result = el.getAttribute("data-id");
    const parent = el.parentElement;
    el = parent ? parent.closest("[data-id]") : null;
  }
  return result;
}

function renderNode(node: SceneNode): JSX.Element | null {
  const transform = `matrix(${node.transform.join(",")})`;
  const fill = node.fill?.color ?? "none";
  const stroke = node.stroke?.color ?? "none";
  const strokeWidth = node.stroke?.width ?? 0;
  const opacity = node.opacity;

  if (!node.visible) return null;

  switch (node.type) {
    case "path":
      return (
        <path
          key={node.id}
          data-id={node.id}
          d={node.d}
          transform={transform}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          strokeLinecap={node.stroke?.cap}
          strokeLinejoin={node.stroke?.join}
          strokeDasharray={node.stroke?.dashArray?.join(" ")}
        />
      );

    case "shape": {
      switch (node.shapeType) {
        case "rect":
          return (
            <rect
              key={node.id}
              data-id={node.id}
              x={0}
              y={0}
              width={node.width}
              height={node.height}
              transform={transform}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              opacity={opacity}
            />
          );
        case "ellipse":
          return (
            <ellipse
              key={node.id}
              data-id={node.id}
              cx={node.width / 2}
              cy={node.height / 2}
              rx={node.width / 2}
              ry={node.height / 2}
              transform={transform}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              opacity={opacity}
            />
          );
        case "polygon":
        case "star": {
          const pts = node.points || 6;
          const cx = node.width / 2;
          const cy = node.height / 2;
          const r = Math.min(cx, cy);
          const inner = node.shapeType === "star" ? (node.innerRadius ?? r * 0.4) : r;
          const totalPts = node.shapeType === "star" ? pts * 2 : pts;
          const points: string[] = [];
          for (let i = 0; i < totalPts; i++) {
            const angle = (Math.PI * 2 * i) / totalPts - Math.PI / 2;
            const radius = node.shapeType === "star" ? (i % 2 === 0 ? r : inner) : r;
            points.push(`${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`);
          }
          return (
            <polygon
              key={node.id}
              data-id={node.id}
              points={points.join(" ")}
              transform={transform}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              opacity={opacity}
            />
          );
        }
        case "line":
          return (
            <line
              key={node.id}
              data-id={node.id}
              x1={0}
              y1={0}
              x2={node.width}
              y2={node.height}
              transform={transform}
              stroke={stroke || "#ffffff"}
              strokeWidth={strokeWidth || 2}
              opacity={opacity}
            />
          );
        default:
          return null;
      }
    }

    case "text":
      return (
        <text
          key={node.id}
          data-id={node.id}
          transform={transform}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          opacity={opacity}
          fontFamily={node.fontFamily}
          fontSize={node.fontSize}
          fontWeight={node.fontWeight}
          letterSpacing={node.letterSpacing}
          textAnchor={
            node.textAlign === "center"
              ? "middle"
              : node.textAlign === "right"
              ? "end"
              : "start"
          }
          dominantBaseline="hanging"
        >
          {node.content}
        </text>
      );

    case "image":
      return (
        <image
          key={node.id}
          data-id={node.id}
          href={node.src}
          width={node.width}
          height={node.height}
          transform={transform}
          opacity={opacity}
        />
      );

    case "guide":
      return (
        <line
          key={node.id}
          data-id={node.id}
          x1={node.orientation === "vertical" ? node.position : -10000}
          y1={node.orientation === "horizontal" ? node.position : -10000}
          x2={node.orientation === "vertical" ? node.position : 10000}
          y2={node.orientation === "horizontal" ? node.position : 10000}
          stroke="#6366f1"
          strokeWidth={0.5}
          strokeDasharray="4 4"
          opacity={0.5}
        />
      );

    case "raw":
      return (
        <g
          key={node.id}
          data-id={node.id}
          transform={transform}
          opacity={opacity}
          dangerouslySetInnerHTML={{ __html: node.markup }}
        />
      );

    default:
      return null;
  }
}

const RULER_SIZE = 18;

export default function SVGCanvas({
  nodes,
  canvas,
  selectedIds = [],
  onSelect,
  onDeselect,
  onPanZoom,
  onNodeMove,
  onRemoveGuide,
  onAddGuide,
  className = "",
}: SVGCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragLast, setDragLast] = useState({ x: 0, y: 0 });

  // Node ids are generated with Math.random()/Date.now(), so the preview
  // nodes most tool pages build with useMemo() differ between the server
  // render and the client's first render. Deferring the actual node/selection
  // markup to after mount avoids a hydration mismatch — the empty frame for
  // one tick is unnoticeable, whereas mismatched ids are not.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Zoom
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = Math.max(0.1, Math.min(10, canvas.zoom * delta));
        onPanZoom?.({ zoom: newZoom });
      } else {
        // Pan
        onPanZoom?.({
          panX: canvas.panX - e.deltaX,
          panY: canvas.panY - e.deltaY,
        });
      }
    },
    [canvas.zoom, canvas.panX, canvas.panY, onPanZoom]
  );

  const handleMouseDown = useCallback(
    (e: MouseEvent) => {
      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        setIsPanning(true);
        setPanStart({ x: e.clientX - canvas.panX, y: e.clientY - canvas.panY });
        return;
      }
      if (e.button !== 0) return;
      const target = e.target as SVGElement;
      const id = resolveNodeId(target);
      const resolvedNode = id ? nodes.find((n) => n.id === id) : undefined;
      // Guide lines aren't part of normal selection/drag — they're only
      // removed (via double-click) or left alone.
      if (resolvedNode?.type === "guide") return;
      // Selection happens here, on mousedown — not via a separate native
      // "click" event. A programmatic state update inside a mousedown handler
      // (even one that updates unrelated state) can suppress the browser's
      // synthetic click that would normally follow, since React's commit runs
      // before the native mouseup/click events continue; doing selection as
      // part of the same gesture that starts a drag sidesteps that entirely,
      // and matches the original app's own mousedown-driven selection model.
      if (id) {
        onSelect?.(id);
        if (onNodeMove) {
          setDragId(id);
          setDragLast({ x: e.clientX, y: e.clientY });
        }
      } else {
        onDeselect?.();
      }
    },
    [canvas.panX, canvas.panY, onNodeMove, onSelect, onDeselect, nodes]
  );

  const handleDoubleClick = useCallback(
    (e: MouseEvent) => {
      const target = e.target as SVGElement;
      const id = resolveNodeId(target);
      const resolvedNode = id ? nodes.find((n) => n.id === id) : undefined;
      if (id && resolvedNode?.type === "guide") onRemoveGuide?.(id);
    },
    [nodes, onRemoveGuide]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (isPanning) {
        onPanZoom?.({
          panX: e.clientX - panStart.x,
          panY: e.clientY - panStart.y,
        });
        return;
      }
      if (dragId && onNodeMove) {
        const dx = (e.clientX - dragLast.x) / canvas.zoom;
        const dy = (e.clientY - dragLast.y) / canvas.zoom;
        if (dx !== 0 || dy !== 0) {
          onNodeMove(dragId, dx, dy);
          setDragLast({ x: e.clientX, y: e.clientY });
        }
      }
    },
    [isPanning, panStart, onPanZoom, dragId, dragLast, canvas.zoom, onNodeMove]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setDragId(null);
  }, []);

  const viewBox = `0 0 ${canvas.width} ${canvas.height}`;
  const showRulers = canvas.showRulers && onAddGuide;

  return (
    <div
      className={`w-full h-full flex items-center justify-center relative ${className}`}
      onWheel={handleWheel as any}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      style={{ cursor: isPanning || dragId ? "grabbing" : onNodeMove ? "pointer" : "default" }}
    >
      {showRulers && (
        <>
          <div
            title="Click to add a vertical guide"
            className="absolute top-0 left-0 right-0 bg-surface-raised border-b border-surface-border cursor-crosshair z-10"
            style={{ height: RULER_SIZE }}
            onMouseDown={(e) => {
              e.stopPropagation();
              const svgRect = svgRef.current?.getBoundingClientRect();
              if (!svgRect) return;
              const canvasX = (e.clientX - svgRect.left) / canvas.zoom;
              onAddGuide?.("vertical", Math.round(canvasX));
            }}
          />
          <div
            title="Click to add a horizontal guide"
            className="absolute top-0 left-0 bottom-0 bg-surface-raised border-r border-surface-border cursor-crosshair z-10"
            style={{ width: RULER_SIZE }}
            onMouseDown={(e) => {
              e.stopPropagation();
              const svgRect = svgRef.current?.getBoundingClientRect();
              if (!svgRect) return;
              const canvasY = (e.clientY - svgRect.top) / canvas.zoom;
              onAddGuide?.("horizontal", Math.round(canvasY));
            }}
          />
          <div
            className="absolute top-0 left-0 bg-surface-raised border-b border-r border-surface-border z-20"
            style={{ width: RULER_SIZE, height: RULER_SIZE }}
          />
        </>
      )}
      <svg
        ref={svgRef}
        viewBox={viewBox}
        className="max-w-full max-h-full"
        style={{
          width: canvas.width * canvas.zoom,
          height: canvas.height * canvas.zoom,
          transform: `translate(${canvas.panX}px, ${canvas.panY}px)`,
          backgroundColor: canvas.backgroundTransparent
            ? "transparent"
            : canvas.backgroundColor,
          boxShadow: "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.5)",
        }}
      >
        {/* Grid */}
        {canvas.showGrid && (
          <g opacity={0.08}>
            <defs>
              <pattern
                id="grid"
                width={canvas.gridSize}
                height={canvas.gridSize}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${canvas.gridSize} 0 L 0 0 0 ${canvas.gridSize}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={0.5}
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </g>
        )}

        {/* Nodes */}
        {mounted && nodes.map(renderNode)}

        {/* Selection outlines */}
        {mounted && selectedIds.map((id) => {
          const node = nodes.find((n) => n.id === id);
          if (!node) return null;
          const transform = `matrix(${node.transform.join(",")})`;
          if (node.type === "shape") {
            return (
              <rect
                key={`sel-${id}`}
                x={-2}
                y={-2}
                width={node.width + 4}
                height={node.height + 4}
                transform={transform}
                fill="none"
                stroke="#6366f1"
                strokeWidth={1.5}
                strokeDasharray="4 2"
                pointerEvents="none"
              />
            );
          }
          return null;
        })}
      </svg>
    </div>
  );
}
