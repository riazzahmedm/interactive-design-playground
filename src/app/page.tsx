import Link from "next/link";
import Reveal from "@/components/layout/Reveal";
import RuleMachine from "@/components/home/RuleMachine";
import ToolCard from "@/components/home/ToolCard";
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

// Words of the headline, each rising in turn.
const word = (i: number) => ({ animationDelay: `${0.12 + i * 0.07}s` });

export default function HomePage() {
  return (
    <div>
      {/* ── Hero ── */}
      <section className="home-hero">
        <div className="home-grid-bg" />
        <div className="home-wordmark" aria-hidden="true">Aetherform</div>

        <div className="max-w-[1080px] mx-auto grid lg:grid-cols-[1.15fr_1fr] gap-12 items-center">
          <div className="text-center lg:text-left">
            <div className="rise inline-flex items-center gap-2 text-[11px] font-semibold tracking-[1.5px] uppercase bg-accent-soft border border-accent px-3.5 py-1.5 rounded-full mb-6">
              <span className="live-dot" />
              Procedural Vector Studio
            </div>
            <h1 className="text-[36px] sm:text-[54px] font-extrabold tracking-tight leading-[1.08] mb-5">
              <span className="rise" style={word(0)}>Design,</span>{" "}
              <span className="rise" style={word(1)}>
                <em className="built not-italic">built</em>
              </span>{" "}
              <span className="rise" style={word(2)}>from</span>{" "}
              <span className="rise" style={word(3)}>rules</span>{" "}
              <span className="rise" style={word(4)}>you</span>{" "}
              <span className="rise" style={word(5)}>can</span>{" "}
              <span className="rise shimmer" style={word(6)}>see and shape</span>
            </h1>
            <p className="rise block text-text-secondary max-w-xl mx-auto lg:mx-0 text-base leading-relaxed mb-8" style={word(8)}>
              Construct typography, geometry, patterns, palettes and imagery entirely from
              parametric controls — every result stays editable, exportable, and fully yours.
            </p>
            <div className="rise flex flex-wrap items-center justify-center lg:justify-start gap-3 mb-10" style={word(9)}>
              <Link href="/tools/typography" className="cta-glow px-6 py-3 rounded-full bg-accent hover:bg-accent-hover text-sm font-semibold transition-colors">
                Start Creating →
              </Link>
              <Link href="/workspace" className="px-6 py-3 rounded-full border border-surface-border hover:bg-surface-overlay text-sm font-semibold transition-colors">
                Open Workspace
              </Link>
            </div>
            <div className="rise flex items-center justify-center lg:justify-start gap-6 sm:gap-10" style={word(10)}>
              {[["8", "Creative Tools"], ["SVG · PNG", "Export Formats"], ["0%", "Generative AI"]].map(([value, label]) => (
                <div key={label}>
                  <div className="text-lg font-bold">{value}</div>
                  <div className="text-xs text-text-secondary">{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rise block w-full max-w-[440px] mx-auto" style={word(3)}>
            <RuleMachine />
          </div>
        </div>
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
            <Reveal key={tool.id} delay={i * 0.05}>
              <ToolCard href={tool.route} name={tool.name} description={tool.description} kind={tool.id} />
            </Reveal>
          ))}
          <Reveal delay={TOOLS.length * 0.05}>
            <ToolCard href="/workspace" name="Vector Workspace" description="Combine everything in one editable canvas" kind="workspace" />
          </Reveal>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="max-w-[1040px] mx-auto px-6 py-16">
        <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-6">
          How It Works
        </div>
        <Reveal className="pipeline">
          <span />
        </Reveal>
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
            <Reveal key={p} delay={i * 0.04}>
              <div className="principle">{p}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <Reveal className="cta-panel text-center max-w-[760px] mx-4 sm:mx-auto px-6 py-16 mb-16">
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
        Aetherform · Parametric by design · Pure editable vector
      </footer>
    </div>
  );
}
