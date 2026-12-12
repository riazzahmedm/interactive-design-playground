import Link from "next/link";
import Reveal from "@/components/layout/Reveal";
import { TOOLS } from "@/lib/tools";

const MARQUEE_ITEMS = [
  "Typography",
  "Geometric Shapes",
  "Grid Systems",
  "Visual Effects",
  "Colour Palettes",
  "Vector Workspace",
  "3D Preview",
  "Image Playground",
];

const PRINCIPLES = [
  "Freedom to experiment",
  "Vector-based creation and editing",
  "Ready-made effects, not complicated workflows",
  "Flexibility to customise every element",
  "Interactive learning through experimentation",
  "No generative AI — you are the creator",
];

const ICON_GRADIENTS: Record<string, string> = {
  image: "linear-gradient(135deg,var(--accent-dark),var(--onyx))",
  typography: "linear-gradient(135deg,var(--graphite),var(--onyx))",
  geometric: "linear-gradient(135deg,var(--sage),var(--accent))",
  grid: "linear-gradient(135deg,var(--accent),var(--accent-dark))",
  effects: "linear-gradient(135deg,var(--eucalyptus),var(--accent-dark))",
  colour: "linear-gradient(135deg,var(--accent-dark),var(--sage))",
  td: "linear-gradient(135deg,var(--onyx),var(--accent))",
};

export default function HomePage() {
  return (
    <div>
      {/* ── Hero ── */}
      <section className="home-hero">
        <div className="home-grid-bg" />
        <div className="home-shapes" aria-hidden="true">
          <svg className="shape-float-1" width="70" height="70" viewBox="0 0 70 70">
            <circle cx="35" cy="35" r="31" fill="none" stroke="var(--accent)" strokeWidth={2} />
          </svg>
          <svg className="shape-float-2" width="54" height="54" viewBox="0 0 54 54">
            <rect x="5" y="5" width="44" height="44" rx="10" fill="none" stroke="var(--sage)" strokeWidth={2} transform="rotate(12 27 27)" />
          </svg>
          <svg className="shape-float-3" width="58" height="58" viewBox="0 0 58 58">
            <polygon points="29,4 54,50 4,50" fill="none" stroke="var(--eucalyptus)" strokeWidth={2} />
          </svg>
          <svg className="shape-float-4" width="44" height="44" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="19" fill="none" stroke="var(--accent)" strokeWidth={2} strokeDasharray="4 6" />
          </svg>
        </div>

        <Reveal className="max-w-2xl mx-auto relative z-[1]">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[1.5px] uppercase text-text-primary bg-accent border border-text-primary px-3.5 py-1.5 rounded-full mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-text-primary" />
            Procedural Vector Studio
          </div>
          <h1 className="text-[46px] font-bold tracking-tight leading-[1.1] mb-4">
            Design, <em className="not-italic bg-accent px-2">built</em> from rules
            <br />
            you can see and shape
          </h1>
          <p className="text-text-secondary max-w-xl mx-auto text-base leading-relaxed mb-7">
            Construct typography, geometry, patterns, palettes and imagery entirely from
            parametric controls — every result stays editable, exportable, and fully yours.
          </p>
          <div className="flex items-center justify-center gap-3 mb-10">
            <Link
              href="/tools/typography"
              className="px-5 py-3 rounded-full bg-accent hover:bg-accent-hover text-sm font-semibold transition-colors"
            >
              Start Creating →
            </Link>
            <Link
              href="/workspace"
              className="px-5 py-3 rounded-full border border-surface-border hover:bg-surface-overlay text-sm font-semibold transition-colors"
            >
              Open Workspace
            </Link>
          </div>
          <div className="flex items-center justify-center gap-10 text-center">
            <div>
              <div className="text-lg font-bold">8</div>
              <div className="text-xs text-text-secondary">Creative Tools</div>
            </div>
            <div>
              <div className="text-lg font-bold">SVG · PNG</div>
              <div className="text-xs text-text-secondary">Export Formats</div>
            </div>
            <div>
              <div className="text-lg font-bold">0%</div>
              <div className="text-xs text-text-secondary">Generative AI</div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── Marquee ── */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((t, i) => (
            <span key={i}>
              <i />
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* ── Tools grid ── */}
      <section className="max-w-[1040px] mx-auto px-6 py-16">
        <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-4">
          Explore Tools
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {TOOLS.map((tool, i) => (
            <Reveal key={tool.id} delay={i * 0.04}>
              <Link
                href={tool.route}
                className="group block h-full rounded-2xl border border-surface-border bg-surface-raised p-5 hover:border-accent/40 hover:-translate-y-0.5 transition-all"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-lg mb-4 text-white"
                  style={{ background: ICON_GRADIENTS[tool.id] }}
                >
                  {tool.icon}
                </div>
                <h3 className="text-[15px] font-semibold mb-1 tracking-tight">{tool.name}</h3>
                <p className="text-xs text-text-secondary leading-relaxed mb-3">
                  {tool.description}
                </p>
                <span className="text-xs text-accent opacity-0 group-hover:opacity-100 transition-opacity">
                  Open →
                </span>
              </Link>
            </Reveal>
          ))}
          <Reveal delay={TOOLS.length * 0.04}>
            <Link
              href="/workspace"
              className="group block h-full rounded-2xl border border-surface-border bg-surface-raised p-5 hover:border-accent/40 hover:-translate-y-0.5 transition-all"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center text-lg mb-4 text-white"
                style={{ background: "linear-gradient(135deg,var(--accent),var(--eucalyptus))" }}
              >
                ▦
              </div>
              <h3 className="text-[15px] font-semibold mb-1 tracking-tight">Vector Workspace</h3>
              <p className="text-xs text-text-secondary leading-relaxed mb-3">
                Combine everything in one editable canvas
              </p>
              <span className="text-xs text-accent opacity-0 group-hover:opacity-100 transition-opacity">
                Open →
              </span>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="max-w-[1040px] mx-auto px-6 py-16">
        <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-6">
          How It Works
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            ["01", "Play", "Experiment with typography, shapes, images, geometry and effects."],
            ["02", "Learn", "Understand construction, grids and vector manipulation through doing."],
            ["03", "Build", "Create, edit and export original visual assets from the workspace."],
          ].map(([n, title, desc], i) => (
            <Reveal key={n} delay={i * 0.08}>
              <div>
                <span className="text-xs font-mono text-accent">{n}</span>
                <h4 className="text-lg font-semibold mt-2 mb-1.5">{title}</h4>
                <p className="text-sm text-text-secondary leading-relaxed">{desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Philosophy ── */}
      <section className="max-w-[1040px] mx-auto px-6 py-16">
        <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-6">
          Core Philosophy
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {PRINCIPLES.map((p, i) => (
            <Reveal key={p} delay={i * 0.04} className="text-sm text-text-secondary">
              {p}
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <Reveal className="text-center max-w-xl mx-auto px-6 py-20">
        <h2 className="text-2xl font-bold mb-3">Everything connects in one workspace</h2>
        <p className="text-text-secondary mb-6">
          Send any creation from any tool into the Vector Workspace, and keep refining it there.
        </p>
        <Link
          href="/workspace"
          className="inline-block px-5 py-3 rounded-full bg-accent hover:bg-accent-hover text-sm font-semibold transition-colors"
        >
          Open Workspace →
        </Link>
      </Reveal>

      <footer className="text-center text-xs text-text-secondary py-8 border-t border-surface-border">
        Interactive Design Playground · Parametric by design · Pure editable vector
      </footer>
    </div>
  );
}
