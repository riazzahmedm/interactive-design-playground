import { BRAND } from "@/design/brand";
import ThemeToggle from "@/design/ThemeToggle";

const COLOURS: { name: string; cls: string; note: string }[] = [
  { name: "surface", cls: "bg-surface", note: "page" },
  { name: "surface-raised", cls: "bg-surface-raised", note: "panels, cards" },
  { name: "surface-overlay", cls: "bg-surface-overlay", note: "hover, inputs" },
  { name: "text-primary", cls: "bg-text-primary", note: "body, ink" },
  { name: "text-secondary", cls: "bg-text-secondary", note: "labels" },
  { name: "text-muted", cls: "bg-text-muted", note: "hints" },
  { name: "accent", cls: "bg-accent", note: "selection · primary action" },
  { name: "accent-hover", cls: "bg-accent-hover", note: "hover" },
  { name: "ok", cls: "bg-ok", note: "success" },
  { name: "danger", cls: "bg-danger", note: "destructive" },
];

const TYPE: { label: string; cls: string; sample: string }[] = [
  { label: "Display · font-display 800", cls: "font-display font-extrabold text-[56px] leading-none tracking-tight", sample: "Start with a rule." },
  { label: "Heading · 28", cls: "font-display font-bold text-[28px] leading-tight", sample: "Geometric Generator" },
  { label: "Body · 15", cls: "text-[15px] leading-relaxed", sample: "Grids, circles and type, bent by parameters you control." },
  { label: "Label · font-mono 12", cls: "font-mono text-[12px] tracking-wider text-text-secondary", sample: "RADIUS 170 · STEP 30° · N 12" },
];

export default function DesignSystemPage() {
  return (
    <div className="max-w-5xl mx-auto px-6 py-10 flex flex-col gap-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="font-mono text-[12px] tracking-wider text-text-secondary mb-2">DESIGN SYSTEM</div>
          <h1 className="font-display font-extrabold text-4xl tracking-tight">{BRAND.name}</h1>
        </div>
        <ThemeToggle />
      </header>

      <section>
        <h2 className="font-display font-bold text-xl mb-1">Colour</h2>
        <p className="text-sm text-text-secondary mb-4">
          Edit values in <code className="font-mono">src/design/theme.css</code>. Light is <code className="font-mono">:root</code>, dark is{" "}
          <code className="font-mono">[data-theme=&quot;dark&quot;]</code>.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {COLOURS.map((c) => (
            <div key={c.name} className="border border-surface-border bg-surface-raised">
              <div className={`h-16 ${c.cls} border-b border-surface-border`} />
              <div className="p-2.5">
                <div className="font-mono text-[12px]">{c.name}</div>
                <div className="text-[12px] text-text-secondary">{c.note}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display font-bold text-xl mb-1">Type</h2>
        <p className="text-sm text-text-secondary mb-4">
          Faces are loaded in <code className="font-mono">src/design/fonts.ts</code>: Bricolage Grotesque for display and UI, DM Mono for labels and numbers.
        </p>
        <div className="flex flex-col divide-y divide-surface-border border-y border-surface-border">
          {TYPE.map((t) => (
            <div key={t.label} className="py-5 flex flex-col gap-2">
              <div className="font-mono text-[11px] text-text-muted">{t.label}</div>
              <div className={t.cls}>{t.sample}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display font-bold text-xl mb-4">Controls</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button className="px-4 py-2.5 bg-accent hover:bg-accent-hover text-on-accent text-sm font-semibold rounded transition-colors">Primary</button>
          <button className="px-4 py-2.5 border border-text-primary text-sm font-semibold rounded hover:bg-surface-overlay transition-colors">Secondary</button>
          <button className="px-4 py-2.5 bg-surface-overlay text-sm rounded hover:bg-surface-border transition-colors">Quiet</button>
          <div className="flex items-center gap-3 w-64">
            <span className="text-sm text-text-secondary">Radius</span>
            <input type="range" className="flex-1" defaultValue={60} aria-label="Sample slider" />
            <span className="font-mono text-[12px]">130</span>
          </div>
        </div>
      </section>
    </div>
  );
}
