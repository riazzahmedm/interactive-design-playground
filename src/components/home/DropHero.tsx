"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { pendingFile } from "@/core/pendingFile";
import { analyze } from "@/engines/construction/analyze";
import { overlayMarkup } from "@/engines/construction/overlay";
import type { Outline } from "@/engines/construction/types";

const ring = (cx: number, cy: number, r: number): Outline => ({
  closed: true,
  points: Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }),
});

/** The home hero: the product's own front door. Drop a mark, land in the tool with it already analysed. */
export default function DropHero() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const depth = useRef(0);

  // The sample is analysed by the same engine the tool uses, so what you see here is what you get.
  const sample = useMemo(() => {
    const outlines = [ring(260, 260, 105), ring(380, 260, 105), ring(320, 260, 26)];
    return overlayMarkup(analyze(outlines));
  }, []);

  const take = (f: File | undefined) => {
    if (!f) return;
    pendingFile.set(f);
    router.push("/tools/logo");
  };
  // Dropping anywhere on the home page should work, and a miss must not navigate the browser to the file.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const drop = (e: globalThis.DragEvent) => { e.preventDefault(); take(e.dataTransfer?.files[0]); };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", stop); window.removeEventListener("drop", drop); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation(); // the window-level handler would take it twice
    depth.current = 0;
    setOver(false);
    take(e.dataTransfer.files[0]);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragEnter={() => { depth.current++; setOver(true); }}
      onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (depth.current === 0) setOver(false); }}
      onDrop={onDrop}
      className={`relative border border-dashed ${over ? "border-accent bg-accent-soft" : "border-text-primary/40"} transition-colors`}
    >
      <input ref={input} type="file" accept=".svg,image/svg+xml" className="hidden" onChange={(e) => take(e.target.files?.[0])} />
      <svg viewBox="40 20 560 480" className="w-full h-auto block" role="img" aria-label="Sample mark: two rings and a centre dot, with the construction found in it">
        <g strokeWidth="30" fill="none" style={{ stroke: "rgb(var(--c-text) / .22)" }}>
          <circle cx="260" cy="260" r="105" />
          <circle cx="380" cy="260" r="105" />
        </g>
        <circle cx="320" cy="260" r="26" style={{ fill: "rgb(var(--c-text) / .22)" }} />
        <g dangerouslySetInnerHTML={{ __html: sample }} />
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-text-primary/40 px-4 py-3">
        <span className="font-mono text-[12px] tracking-wider text-text-secondary">
          {over ? "RELEASE TO ANALYSE" : "DROP AN SVG LOGO HERE"}
        </span>
        <button onClick={() => input.current?.click()} className="px-4 py-2 border border-text-primary text-[13px] font-semibold hover:bg-surface-overlay transition-colors rounded">
          Choose file
        </button>
      </div>
    </div>
  );
}
