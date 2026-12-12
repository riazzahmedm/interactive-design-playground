"use client";

import { useEffect, useRef, useState, type ReactNode, type WheelEvent } from "react";

interface ArtboardFrameProps {
  /** Label shown above the artboard, e.g. "Artboard — Grid" */
  label: string;
  /** Artboard content size in px, before zoom is applied */
  width: number;
  height: number;
  /** The canvas content (an SVGCanvas, an <svg>, a <canvas>, etc.) */
  children: ReactNode;
  /** Artboard background; defaults to the dark canvas colour used everywhere else */
  background?: string;
  /**
   * Zoom on mouse wheel. Leave this off (the default) when the child already
   * owns wheel events (e.g. SVGCanvas, which uses wheel for its own pan/zoom)
   * so the two don't fight over the same scroll gesture. The zoom bar's
   * +/−/Fit buttons always work regardless of this flag.
   */
  enableWheelZoom?: boolean;
  className?: string;
}

const RULER_H_MAX = 800;
const RULER_V_MAX = 600;
const RULER_STEP = 50;
const MIN_ZOOM = 25;
const MAX_ZOOM = 300;

/**
 * Figma-style artboard chrome: rulers along the top/left, a framed,
 * drop-shadowed artboard, and a zoom bar with +/-/Fit, matching the
 * single-file app's .artboard / .canvas-ruler-* / .zoom-bar styling.
 */
export default function ArtboardFrame({
  label,
  width,
  height,
  children,
  background = "#0a0a0a",
  enableWheelZoom = false,
  className = "",
}: ArtboardFrameProps) {
  const [zoom, setZoom] = useState(100);
  // Shrinks the artboard when the stage is smaller than it; 100% zoom means "fitted".
  const [fit, setFit] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const availableW = stage.clientWidth - 52; // ruler + side margins
      const { paddingTop, paddingBottom } = getComputedStyle(stage);
      // 60 covers the label and margins; padding covers the ruler and zoom bar.
      const availableH = stage.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom) - 60;
      if (availableW > 0 && availableH > 0) {
        setFit(Math.min(1, availableW / width, availableH / height));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [width, height]);

  const scale = (fit * zoom) / 100;

  const setZoomClamped = (next: number) =>
    setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next)));

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZoomClamped(zoom + (e.deltaY < 0 ? 5 : -5));
  };

  const hTicks: number[] = [];
  for (let i = 0; i <= RULER_H_MAX; i += RULER_STEP) hTicks.push(i);
  const vTicks: number[] = [];
  for (let i = 0; i <= RULER_V_MAX; i += RULER_STEP) vTicks.push(i);

  return (
    <div
      className={`relative h-full w-full overflow-hidden bg-surface ${className}`}
      onWheel={enableWheelZoom ? handleWheel : undefined}
    >
      {/* Corner + rulers */}
      <div className="absolute top-0 left-0 w-5 h-5 bg-surface-raised border-r border-b border-surface-border z-10" />
      <div className="absolute top-0 left-5 right-0 h-5 bg-surface-raised border-b border-surface-border z-[5] overflow-hidden">
        {hTicks.map((i) => (
          <div key={i} className="absolute bottom-0" style={{ left: i * 0.8 }}>
            <span className="absolute bottom-[9px] -translate-x-1/2 text-[8px] font-mono text-text-secondary opacity-50 whitespace-nowrap">
              {i}
            </span>
            <div
              className="bg-surface-border"
              style={{ width: 1, height: i % 100 === 0 ? 8 : 4 }}
            />
          </div>
        ))}
      </div>
      <div className="absolute top-5 left-0 bottom-0 w-5 bg-surface-raised border-r border-surface-border z-[5] overflow-hidden">
        {vTicks.map((i) => (
          <div key={i} className="absolute right-0" style={{ top: i * 0.8 }}>
            <div
              className="bg-surface-border ml-auto"
              style={{ height: 1, width: i % 100 === 0 ? 8 : 4 }}
            />
          </div>
        ))}
      </div>

      {/* Scrollable stage the artboard sits in */}
      <div ref={stageRef} className="absolute inset-0 pl-5 pt-5 pb-9 lg:pb-0 flex overflow-auto">
        {/* Takes the scaled size, so a zoomed-in artboard can be scrolled to every edge */}
        <div className="relative m-auto shrink-0" style={{ width: width * scale, height: height * scale }}>
          <div className="absolute -top-[22px] left-0 text-[10px] font-medium uppercase tracking-wide text-text-secondary whitespace-nowrap">
            {label}
          </div>
          <div
            className="absolute top-0 left-0 origin-top-left rounded border border-surface-border shadow-[0_0_0_1px_rgba(122,22,255,.08),0_8px_40px_rgba(0,0,0,.6),0_2px_8px_rgba(0,0,0,.4)] overflow-hidden"
            style={{ width, height, background, transform: `scale(${scale})` }}
          >
            {children}
          </div>
        </div>
      </div>

      {/* Zoom bar */}
      <div className="absolute bottom-1.5 right-1.5 lg:bottom-4 lg:right-4 flex items-center gap-0.5 bg-surface-raised border border-surface-border rounded-lg p-1 shadow-lg z-10">
        <button
          onClick={() => setZoomClamped(zoom - 10)}
          className="w-7 h-7 flex items-center justify-center rounded text-text-secondary hover:bg-surface-overlay hover:text-text-primary transition-colors text-sm"
          aria-label="Zoom out"
        >
          −
        </button>
        <span className="min-w-9 text-center text-[11px] font-mono font-semibold text-text-secondary select-none">
          {zoom}%
        </span>
        <button
          onClick={() => setZoomClamped(zoom + 10)}
          className="w-7 h-7 flex items-center justify-center rounded text-text-secondary hover:bg-surface-overlay hover:text-text-primary transition-colors text-sm"
          aria-label="Zoom in"
        >
          +
        </button>
        <div className="w-px h-4 bg-surface-border mx-0.5" />
        <button
          onClick={() => setZoom(100)}
          className="h-7 px-2 flex items-center justify-center rounded text-text-secondary hover:bg-surface-overlay hover:text-text-primary transition-colors text-[11px]"
        >
          Fit
        </button>
      </div>
    </div>
  );
}
