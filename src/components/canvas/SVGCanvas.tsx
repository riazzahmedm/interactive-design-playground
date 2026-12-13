"use client";

import { useRef, useState, useCallback, useEffect, useLayoutEffect, type PointerEvent, type MouseEvent as ReactMouseEvent, type WheelEvent } from "react";
import type { SceneNode, CanvasSettings } from "@/core/types";

interface SVGCanvasProps {
  nodes: SceneNode[];
  canvas: CanvasSettings;
  selectedIds?: string[];
  /** `additive` means add to / remove from the selection instead of replacing it. */
  onSelect?: (id: string, additive: boolean) => void;
  /** Makes every tap additive, for touch screens with no Shift key. */
  multiSelect?: boolean;
  onDeselect?: () => void;
  onPanZoom?: (patch: Partial<CanvasSettings>) => void;
  /** Called continuously while a node is being dragged, with the delta in SVG units. */
  onNodeMove?: (id: string, dx: number, dy: number) => void;
  /** Double-clicking a guide line removes it. */
  onRemoveGuide?: (id: string) => void;
  /** Clicking a ruler strip adds a guide at that canvas-space position (approximates the original's drag-from-ruler gesture). */
  onAddGuide?: (orientation: "horizontal" | "vertical", position: number) => void;
  className?: string;
  /** Sizes the canvas so that 100% zoom fits the available space. */
  fitToContainer?: boolean;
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
          data-ui
          key={node.id}
          data-id={node.id}
          x1={node.orientation === "vertical" ? node.position : -10000}
          y1={node.orientation === "horizontal" ? node.position : -10000}
          x2={node.orientation === "vertical" ? node.position : 10000}
          y2={node.orientation === "horizontal" ? node.position : 10000}
          style={{ stroke: "rgb(var(--c-selection))" }}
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
  fitToContainer = false,
  multiSelect = false,
}: SVGCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !fitToContainer) return;
    const measure = () => {
      const w = el.clientWidth - 48, h = el.clientHeight - 48; // rulers and margin
      if (w > 0 && h > 0) setFit(Math.min(1, w / canvas.width, h / canvas.height));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fitToContainer, canvas.width, canvas.height]);

  const size = canvas.zoom * (fitToContainer ? fit : 1);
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

  // Outlines are measured from the drawn elements, so they work for every kind
  // of node, including pasted-in markup and text whose size isn't stored.
  const [outlines, setOutlines] = useState<
    { id: string; transform: string; x: number; y: number; width: number; height: number }[]
  >([]);

  useLayoutEffect(() => {
    const next = selectedIds.flatMap((id) => {
      const node = nodes.find((n) => n.id === id);
      const el = svgRef.current?.querySelector<SVGGraphicsElement>(`[data-id="${id}"]`);
      if (!node || !el || node.type === "guide") return [];
      const { x, y, width, height } = el.getBBox();
      return [{ id, transform: `matrix(${node.transform.join(",")})`, x, y, width, height }];
    });
    setOutlines((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });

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
    (e: PointerEvent) => {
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
      const additive = multiSelect || e.shiftKey || e.ctrlKey || e.metaKey;
      if (id) {
        if (additive) {
          onSelect?.(id, true);
          return;
        }
        // Pressing on one of several selected items keeps them all, so they drag together.
        if (!selectedIds.includes(id)) onSelect?.(id, false);
        if (onNodeMove) {
          setDragId(id);
          setDragLast({ x: e.clientX, y: e.clientY });
        }
      } else {
        if (!additive) onDeselect?.();
        // A finger has no scroll wheel, so dragging empty space moves the view.
        if (e.pointerType === "touch" && onPanZoom) {
          setIsPanning(true);
          setPanStart({ x: e.clientX - canvas.panX, y: e.clientY - canvas.panY });
        }
      }
    },
    [canvas.panX, canvas.panY, onPanZoom, onNodeMove, onSelect, onDeselect, nodes, selectedIds, multiSelect]
  );

  const handleDoubleClick = useCallback(
    (e: ReactMouseEvent) => {
      const target = e.target as SVGElement;
      const id = resolveNodeId(target);
      const resolvedNode = id ? nodes.find((n) => n.id === id) : undefined;
      if (id && resolvedNode?.type === "guide") onRemoveGuide?.(id);
    },
    [nodes, onRemoveGuide]
  );

  const handleMouseMove = useCallback(
    (e: PointerEvent) => {
      if (isPanning) {
        onPanZoom?.({
          panX: e.clientX - panStart.x,
          panY: e.clientY - panStart.y,
        });
        return;
      }
      if (dragId && onNodeMove) {
        // Screen pixels per canvas unit, including any shrink-to-fit.
        const scale = svgRef.current?.getScreenCTM()?.a || canvas.zoom;
        const dx = (e.clientX - dragLast.x) / scale;
        const dy = (e.clientY - dragLast.y) / scale;
        if (dx !== 0 || dy !== 0) {
          (selectedIds.includes(dragId) ? selectedIds : [dragId]).forEach((id) => onNodeMove(id, dx, dy));
          setDragLast({ x: e.clientX, y: e.clientY });
        }
      }
    },
    [isPanning, panStart, onPanZoom, dragId, dragLast, canvas.zoom, onNodeMove, selectedIds]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setDragId(null);
  }, []);

  const viewBox = `0 0 ${canvas.width} ${canvas.height}`;
  const showRulers = canvas.showRulers && onAddGuide;

  return (
    <div
      ref={containerRef}
      className={`select-none w-full h-full flex items-center justify-center relative ${className}`}
      onWheel={handleWheel as any}
      onPointerDown={handleMouseDown}
      onPointerMove={handleMouseMove}
      onPointerUp={handleMouseUp}
      onPointerCancel={handleMouseUp}
      onPointerLeave={handleMouseUp}
      onDoubleClick={handleDoubleClick}
      style={{
        cursor: isPanning || dragId ? "grabbing" : onNodeMove ? "pointer" : "default",
        // Stops a finger drag from scrolling the page instead of moving an element.
        touchAction: onNodeMove ? "none" : undefined,
      }}
    >
      {showRulers && (
        <>
          <div
            title="Click to add a vertical guide"
            className="absolute top-0 left-0 right-0 bg-surface-raised border-b border-surface-border cursor-crosshair z-10"
            style={{ height: RULER_SIZE }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const ctm = svgRef.current?.getScreenCTM();
              if (!ctm) return;
              const canvasX = (e.clientX - ctm.e) / ctm.a;
              onAddGuide?.("vertical", Math.round(canvasX));
            }}
          />
          <div
            title="Click to add a horizontal guide"
            className="absolute top-0 left-0 bottom-0 bg-surface-raised border-r border-surface-border cursor-crosshair z-10"
            style={{ width: RULER_SIZE }}
            onPointerDown={(e) => {
              e.stopPropagation();
              const ctm = svgRef.current?.getScreenCTM();
              if (!ctm) return;
              const canvasY = (e.clientY - ctm.f) / ctm.d;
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
        className={fitToContainer ? "shrink-0" : "max-w-full max-h-full"}
        style={{
          width: canvas.width * size,
          height: canvas.height * size,
          transform: `translate(${canvas.panX}px, ${canvas.panY}px)`,
          backgroundColor: canvas.backgroundTransparent
            ? "transparent"
            : canvas.backgroundColor,
          boxShadow: "0 0 0 1px rgba(255,255,255,0.05), 0 4px 24px rgba(0,0,0,0.5)",
        }}
      >
        {/* Grid */}
        {canvas.showGrid && (
          <g data-ui opacity={0.08}>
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

        {/* Selection outlines: editing chrome, left out of exports */}
        <g data-ui pointerEvents="none" fill="none">
          {outlines.map(({ id, transform, x, y, width, height }) => (
            <rect
              key={id}
              transform={transform}
              x={x - 4}
              y={y - 4}
              width={width + 8}
              height={height + 8}
              style={{ stroke: "rgb(var(--c-selection))" }}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
