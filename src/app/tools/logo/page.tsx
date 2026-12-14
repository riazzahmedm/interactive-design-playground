"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import ToolLayout from "@/components/layout/ToolLayout";
import ArtboardFrame from "@/components/canvas/ArtboardFrame";
import { pendingFile } from "@/core/pendingFile";
import { analyze } from "@/engines/construction/analyze";
import { IngestError, ingestFile, type Ingested } from "@/engines/construction/ingest";
import { correctedSvg } from "@/engines/construction/corrected";
import { downloadSvgAsPng, downloadSvgText } from "@/engines/construction/download";
import { constructionSvg, refinedSvg } from "@/engines/construction/exports";
import { overlayMarkup } from "@/engines/construction/overlay";
import { refine } from "@/engines/construction/refine";
import { sheetMarkup } from "@/engines/construction/sheet";
import type { Construction } from "@/engines/construction/types";

type View = "original" | "construction" | "refined" | "corrected" | "sheet";
const VIEWS: { id: View; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "construction", label: "Construction" },
  { id: "refined", label: "Refined" },
  { id: "corrected", label: "Corrected" },
  { id: "sheet", label: "Sheet" },
];
// Document backgrounds for judging the artwork: not UI colours, so they do not follow the theme.
const PREVIEW_BG = { light: "#f6f3ec", dark: "#14130f" } as const;
const ACCENT_ON = { light: "191 48 17", dark: "255 107 69" } as const;

const pct = (d: number) => (d === 0 ? "—" : `Δ ${(d * 100).toFixed(2)}%`);

export default function LogoConstructionPage() {
  const [name, setName] = useState<string | null>(null);
  const [art, setArt] = useState<Ingested | null>(null);
  const [construction, setConstruction] = useState<Construction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("construction");
  const [bg, setBg] = useState<keyof typeof PREVIEW_BG>("light");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [dragging, setDragging] = useState(false);
  const [strictness, setStrictness] = useState(0.5);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [meta, setMeta] = useState({ designer: "", client: "", year: String(new Date().getFullYear()), notes: "" });
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(0);
  const depth = useRef(0);

  const load = useCallback(async (file: File) => {
    const mine = ++latest.current; // a newer drop supersedes an older, slower one
    setError(null);
    try {
      const ing = await ingestFile(file);
      if (mine !== latest.current) return;
      setArt(ing);
      setConstruction(analyze(ing.outlines));
      setName(file.name);
      setHidden(new Set());
      setAccepted(new Set());
      setMeta((m) => ({ ...m, client: file.name.replace(/\.svg$/i, "") }));
      setView("construction");
    } catch (e) {
      if (mine !== latest.current) return;
      setError(e instanceof IngestError ? e.userMessage : "Couldn't read that file.");
    }
  }, []);

  useEffect(() => {
    const f = pendingFile.take();
    if (f) void load(f);
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,select,[contenteditable],[role=slider]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const v = VIEWS[Number(e.key) - 1];
      if (v) setView(v.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A drop that misses the canvas must not make the browser navigate to the file and discard the page.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const drop = (e: globalThis.DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files[0];
      if (f) void load(f);
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", drop);
    return () => { window.removeEventListener("dragover", stop); window.removeEventListener("drop", drop); };
  }, [load]);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation(); // the window-level handler would load it twice
    depth.current = 0;
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) void load(f);
  };

  const refined = useMemo(() => (construction ? refine(construction.outlines, strictness, accepted) : null), [construction, strictness, accepted]);
  const setRange = (v: number) => { setStrictness(v); setAccepted(new Set()); }; // snap ids belong to one range
  const toggleAccept = (id: string) => setAccepted((a) => { const n = new Set(a); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const stem = (name ?? "logo").replace(/\.svg$/i, "");

  const baseline = useMemo(() => (construction ? refine(construction.outlines, strictness, new Set()) : null), [construction, strictness]);
  // Only elements that an accepted snap actually moves are replaced; everything else stays exactly as drawn.
  const corrected = useMemo(
    () => (art && construction && refined && baseline ? correctedSvg(art, construction.outlines, refined.paths, baseline.paths) : ""),
    [art, construction, refined, baseline]
  );

  const sheet = useMemo(() => (art && construction ? sheetMarkup(construction, art, meta) : ""), [art, construction, meta]);

  const exportSvgText = (): { svg: string; w: number; h: number; bg?: string } | null => {
    if (!art || !construction || !refined) return null;
    const vb = art.viewBox;
    if (view === "corrected") return { svg: corrected, w: vb.w, h: vb.h, bg: "#FFFFFF" };
    if (view === "sheet") return { svg: sheet, w: 1000, h: 1200, bg: "#ECECE8" };
    if (view === "refined") return { svg: refinedSvg(art, refined.paths, construction.size), w: vb.w, h: vb.h, bg: "#FFFFFF" };
    if (view === "construction") return { svg: constructionSvg(construction, art), w: vb.w, h: vb.h, bg: "#FFFFFF" };
    return { svg: art.svg, w: vb.w, h: vb.h, bg: "#FFFFFF" };
  };
  const [exportError, setExportError] = useState<string | null>(null);
  const doExport = async (kind: "svg" | "png") => {
    const x = exportSvgText();
    if (!x) return;
    setExportError(null);
    try {
      if (kind === "svg") downloadSvgText(x.svg, `${stem}-${view}.svg`);
      else await downloadSvgAsPng(x.svg, Math.max(1600, Math.round(x.w)), x.h / x.w, `${stem}-${view}.png`, x.bg);
    } catch {
      setExportError("Export failed. Try SVG instead.");
    }
  };

  const overlay = useMemo(() => (construction && view === "construction" ? overlayMarkup(construction, { hidden }) : ""), [construction, view, hidden]);

  const W = 800;
  const H = view === "sheet" ? 960 : art ? Math.min(640, Math.max(240, (W * art.viewBox.h) / art.viewBox.w)) : 500;
  const toggle = (id: string) => setHidden((h) => { const n = new Set(h); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const seg = (on: boolean) =>
    `flex-1 py-2 text-xs font-medium border border-surface-border ${on ? "bg-accent text-on-accent" : "bg-surface-overlay text-text-secondary hover:text-text-primary"}`;

  const controls = (
    <div className="space-y-5">
      <input ref={input} type="file" accept=".svg,image/svg+xml" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ""; }} />
      <div>
        <div className="font-mono text-[11px] tracking-wider text-text-secondary mb-2">FILE</div>
        <div className="text-sm break-all mb-2">{name ?? "Nothing loaded"}</div>
        <button onClick={() => input.current?.click()} className="w-full py-2 px-3 border border-text-primary text-xs font-semibold hover:bg-surface-overlay transition-colors rounded">
          {art ? "Replace file" : "Choose SVG"}
        </button>
      </div>
      <div>
        <div className="font-mono text-[11px] tracking-wider text-text-secondary mb-2">VIEW <span className="opacity-60">(1–5)</span></div>
        <div className="grid grid-cols-2 gap-1">
          {VIEWS.map((v) => (
            <button key={v.id} aria-pressed={view === v.id} onClick={() => setView(v.id)} className={`${seg(view === v.id)} rounded`}>{v.label}</button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="snap-range" className="flex justify-between font-mono text-[11px] tracking-wider text-text-secondary mb-2">
          <span>SNAP RANGE</span>
          <span>{strictness === 0 ? "off" : `up to ${(strictness * 2).toFixed(1)}% of mark`}</span>
        </label>
        <input id="snap-range" type="range" min={0} max={1} step={0.05} value={strictness} onChange={(e) => setRange(Number(e.target.value))} className="w-full" style={{ accentColor: "rgb(var(--c-accent))" }} />
        <p className="text-[11px] text-text-secondary mt-1">How far a near-miss may move to sit on its construction. Accept each snap in the Findings panel.</p>
      </div>
      {view === "corrected" && (
        <p className="text-xs border border-surface-border rounded p-2.5 text-text-secondary">
          {accepted.size === 0
            ? "No snaps accepted yet, so this is your original, unchanged. Accept snaps in the Findings panel to correct it."
            : `${accepted.size} snap${accepted.size > 1 ? "s" : ""} applied. Only the shapes that moved were redrawn; everything else is exactly as you drew it.`}
        </p>
      )}
      {view === "sheet" && (
        <div className="space-y-2">
          <div className="font-mono text-[11px] tracking-wider text-text-secondary">SHEET</div>
          {([["designer", "Designer"], ["client", "Client / mark"], ["year", "Year"]] as const).map(([k, label]) => (
            <input key={k} aria-label={label} placeholder={label} value={meta[k]} onChange={(e) => setMeta({ ...meta, [k]: e.target.value })} className="w-full px-2.5 py-2 text-xs bg-surface-overlay border border-surface-border rounded" />
          ))}
          <textarea aria-label="Notes" placeholder="Notes for the reference box" rows={3} value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} className="w-full px-2.5 py-2 text-xs bg-surface-overlay border border-surface-border rounded" />
        </div>
      )}
      <div>
        <div className="font-mono text-[11px] tracking-wider text-text-secondary mb-2">EXPORT {view.toUpperCase()}</div>
        <div className="flex gap-2">
          <button disabled={!art} onClick={() => void doExport("svg")} className="flex-1 py-2 text-xs font-semibold border border-text-primary rounded hover:bg-surface-overlay disabled:opacity-40 disabled:pointer-events-none">SVG</button>
          <button disabled={!art} onClick={() => void doExport("png")} className="flex-1 py-2 text-xs font-semibold border border-text-primary rounded hover:bg-surface-overlay disabled:opacity-40 disabled:pointer-events-none">PNG</button>
        </div>
        {exportError && <p role="alert" className="text-xs text-danger mt-2">{exportError}</p>}
      </div>
      <div>
        <div className="font-mono text-[11px] tracking-wider text-text-secondary mb-2">PREVIEW BACKGROUND</div>
        <div className="flex">
          <button aria-pressed={bg === "light"} onClick={() => setBg("light")} className={`${seg(bg === "light")} rounded-l`}>Light</button>
          <button aria-pressed={bg === "dark"} onClick={() => setBg("dark")} className={`${seg(bg === "dark")} rounded-r border-l-0`}>Dark</button>
        </div>
      </div>
      {error && <p role="alert" className="text-xs text-danger border border-danger/40 p-2.5 rounded">{error}</p>}
      {art?.warnings.map((w) => <p key={w} className="text-xs text-text-secondary border border-surface-border p-2.5 rounded">{w}</p>)}
    </div>
  );

  const findings = (
    <div>
      {!construction && <p className="text-xs text-text-secondary">Drop an SVG to see its construction.</p>}
      {construction?.notes.map((n) => <p key={n} className="text-xs text-text-secondary mb-3">{n}</p>)}
      {refined && refined.changes.length > 0 && (
        <section className="mb-5" aria-label="Snaps">
          <div className="flex items-center justify-between mb-2">
            <p role="status" className="font-mono text-[11px] text-text-secondary">{refined.changes.length} snap{refined.changes.length > 1 ? "s" : ""} proposed · {accepted.size} accepted</p>
            <button className="text-[11px] underline" onClick={() => setAccepted(accepted.size === refined.changes.length ? new Set() : new Set(refined.changes.map((c) => c.id)))}>
              {accepted.size === refined.changes.length ? "Clear" : "Accept all"}
            </button>
          </div>
          <ul className="divide-y divide-surface-border border-y border-surface-border">
            {refined.changes.map((c) => (
              <li key={c.id}>
                <label className="flex items-start gap-2.5 py-2.5 cursor-pointer">
                  <input type="checkbox" className="mt-0.5" checked={accepted.has(c.id)} onChange={() => toggleAccept(c.id)} aria-label={`Accept: ${c.label}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium">{c.label}</span>
                    <span className="block font-mono text-[11px] text-text-secondary break-words">{c.from} → {c.to}</span>
                  </span>
                  <span className="font-mono text-[11px] text-text-muted shrink-0">{(c.magnitude * 100).toFixed(2)}%</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
      {refined && refined.changes.length === 0 && construction && construction.findings.length > 0 && (
        <p className="text-xs text-text-secondary mb-4">{strictness === 0 ? "Snap range is off." : "Nothing to snap: what was found already sits on its construction at this range."}</p>
      )}
      {construction && construction.findings.length > 0 && (
        <>
          <p className="font-mono text-[11px] text-text-secondary mb-3">Measured:</p>
          <p role="status" className="font-mono text-[11px] text-text-secondary mb-3">
            {construction.findings.length} findings · mark size {Number(construction.size.toPrecision(3))}
          </p>
          <ul className="divide-y divide-surface-border border-y border-surface-border">
            {construction.findings.map((f) => (
              <li key={f.id}>
                <label className="flex items-start gap-2.5 py-2.5 cursor-pointer">
                  <input type="checkbox" className="mt-0.5" checked={!hidden.has(f.id)} onChange={() => toggle(f.id)} aria-label={`Show ${f.label}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium">{f.label}</span>
                    <span className="block font-mono text-[11px] text-text-secondary">{f.value}</span>
                  </span>
                  <span className="font-mono text-[11px] text-text-muted shrink-0">{pct(f.deviation)}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );

  return (
    <ToolLayout title="Logo Construction" controls={controls} properties={findings} propertiesTitle="Findings" defaultPanel="controls">
      <div
        className="w-full h-full"
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragEnter={() => { depth.current++; setDragging(true); }}
        onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (depth.current === 0) setDragging(false); }}
        onDrop={onDrop}
      >
        {art ? (
          <ArtboardFrame label={`Artboard — ${name ?? "Logo"}`} width={W} height={H} background={view === "sheet" ? "#ECECE8" : PREVIEW_BG[bg]}>
            {view === "corrected" ? (
              <div style={{ width: W, height: H }} className="[&>svg]:block [&>svg]:w-full [&>svg]:h-full" role="img" aria-label={`${name}, corrected logo`} dangerouslySetInnerHTML={{ __html: corrected }} />
            ) : view === "sheet" ? (
              <div style={{ width: W, height: H }} className="[&>svg]:block [&>svg]:w-full [&>svg]:h-full" role="img" aria-label={`${name}, construction sheet`} dangerouslySetInnerHTML={{ __html: sheet }} />
            ) : (
              <svg width={W} height={H} viewBox={`${art.viewBox.x} ${art.viewBox.y} ${art.viewBox.w} ${art.viewBox.h}`} style={{ display: "block" }} role="img" aria-label={`${name}, ${view} view`}>
                <g opacity={view === "construction" ? 0.5 : view === "refined" ? 0.3 : 1} dangerouslySetInnerHTML={{ __html: art.inner }} />
                {view === "refined" && refined && construction && (
                  <g style={{ ["--c-accent" as string]: ACCENT_ON[bg] }}>
                    {refined.paths.map((d, i) => <path key={i} d={d} fill="none" strokeLinejoin="round" style={{ stroke: "rgb(var(--c-accent))", strokeWidth: construction.size * 0.003 }} />)}
                  </g>
                )}
                {overlay && <g style={{ ["--c-accent" as string]: ACCENT_ON[bg] }} dangerouslySetInnerHTML={{ __html: overlay }} />}
              </svg>
            )}
          </ArtboardFrame>
        ) : (
          <div className="h-full flex items-center justify-center p-6">
            <button
              onClick={() => input.current?.click()}
              className={`w-full max-w-lg border border-dashed p-10 text-center transition-colors ${dragging ? "border-accent bg-accent-soft" : "border-text-primary/40 hover:border-text-primary"}`}
            >
              <span className="block font-display font-extrabold text-2xl tracking-tight mb-2">Drop an SVG here</span>
              <span className="block text-sm text-text-secondary">or click to choose a file. SVG only for now; PNG and JPG tracing comes in a later stage.</span>
            </button>
          </div>
        )}
      </div>
    </ToolLayout>
  );
}
