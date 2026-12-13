import Link from "next/link";
import DropHero from "@/components/home/DropHero";
import { BRAND } from "@/design/brand";
import { TOOLS } from "@/lib/tools";

const label = "font-mono text-[12px] tracking-wider text-text-secondary";
const stroke = { stroke: "rgb(var(--c-text))" } as const;
const hot = { fill: "rgb(var(--c-accent))" } as const;
const ink = { fill: "rgb(var(--c-text))" } as const;

interface Way {
  n: string;
  name: string;
  desc: string;
  href: string | null;
  art: React.ReactNode;
}

const WAYS: Way[] = [
  {
    n: "01",
    name: "Create Pattern",
    desc: "Grids, dots, lines and repetition. Square, radial, isometric and modular structures you can combine.",
    href: "/tools/geometric",
    art: (
      <g>
        {[12, 36, 60, 84, 108].flatMap((x) =>
          [12, 32, 52].map((y) => {
            const mid = y === 32;
            const r = mid ? (x === 60 ? 11 : x === 36 || x === 84 ? 8 : 5) : 5;
            return <circle key={`${x}${y}`} cx={x} cy={y} r={r} style={x === 60 && mid ? hot : ink} />;
          })
        )}
      </g>
    ),
  },
  {
    n: "02",
    name: "Logo Maker",
    desc: "Upload your own logo and see the geometry underneath it: the circles, arcs, symmetry and proportions that are really there.",
    href: "/tools/logo",
    art: (
      <g fill="none" strokeWidth="1.5" style={stroke}>
        <circle cx="46" cy="32" r="26" />
        <circle cx="74" cy="32" r="26" />
        <path d="M60 4V60" strokeDasharray="3 3" style={{ stroke: "rgb(var(--c-accent))" }} />
      </g>
    ),
  },
  {
    n: "03",
    name: "Typography",
    desc: "Type as an object. Curve it, repeat it, extrude it, or build letters on a grid.",
    href: "/tools/typography",
    art: (
      <g>
        <path d="M0 16H120M0 32H120M0 48H120M20 0V64M40 0V64M60 0V64M80 0V64M100 0V64" style={{ stroke: "rgb(var(--c-ink) / .25)" }} />
        <path d="M20 56V12H60A22 22 0 0 1 60 56Z" fill="none" strokeWidth="7" style={stroke} />
        <circle cx="92" cy="34" r="8" style={hot} />
      </g>
    ),
  },
  {
    n: "04",
    name: "Image to Vector",
    desc: "Your photo is the reference, never the output. Get dots, pixels, lines and shapes, each one editable.",
    href: "/tools/image",
    art: (
      <g>
        {[[8, 8], [26, 8], [8, 26, 1], [26, 26], [44, 26], [26, 44], [62, 44], [80, 26], [98, 8]].map(([x, y, h]) => (
          <rect key={`${x}${y}`} x={x} y={y} width="14" height="14" style={h ? hot : ink} />
        ))}
      </g>
    ),
  },
];

function WayRow({ w, last }: { w: Way; last: boolean }) {
  const inner = (
    <>
      <span className="basis-14 shrink-0 font-mono text-[14px] text-accent">{w.n}</span>
      <span className="basis-56 grow font-display font-extrabold text-[30px] sm:text-[36px] tracking-tight leading-none">{w.name}</span>
      <span className="basis-80 grow-[2] text-[15px] leading-relaxed text-text-secondary">{w.desc}</span>
      <svg width="120" height="64" viewBox="0 0 120 64" aria-hidden="true" className="shrink-0">{w.art}</svg>
      <span className="font-mono text-[12px] w-16 text-right shrink-0">{w.href ? "→" : "next up"}</span>
    </>
  );
  const cls = `flex flex-wrap items-center gap-x-6 gap-y-3 py-7 border-t border-surface-border ${last ? "border-b border-b-text-primary" : ""}`;
  return w.href ? (
    <Link href={w.href} className={`${cls} hover:bg-surface-overlay transition-colors px-2 -mx-2`}>{inner}</Link>
  ) : (
    <div className={`${cls} px-2 -mx-2 opacity-70`}>{inner}</div>
  );
}

export default function HomePage() {
  const others = TOOLS.filter((t) => !["geometric", "typography", "image", "logo"].includes(t.id));
  return (
    <div className="max-w-[1320px] mx-auto px-6 sm:px-12">
      <section className="flex flex-wrap items-center gap-12 pt-14 pb-14">
        <div className="flex-[1_1_420px] min-w-0">
          <div className={`${label} uppercase mb-6`}>{BRAND.tagline} · no generative AI</div>
          <h1 className="font-display font-extrabold text-[48px] sm:text-[76px] leading-[.95] tracking-[-0.035em]">
            Start with a rule. End with vectors.
          </h1>
          <p className="mt-7 text-[18px] leading-relaxed max-w-[460px] text-text-secondary">
            Grids, circles and type, bent by parameters you control. Every result is real, editable
            geometry. Drop in a mark and see the construction underneath it.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <Link href="/tools/logo" className="px-6 py-4 bg-accent hover:bg-accent-hover text-on-accent text-[15px] font-semibold transition-colors rounded">
              Analyse a logo
            </Link>
            <Link href="/tools/geometric" className="px-6 py-4 border border-text-primary hover:bg-surface-overlay text-[15px] font-semibold transition-colors rounded">
              Start a pattern
            </Link>
          </div>
        </div>
        <div className="flex-[1.15_1_440px] min-w-0">
          <DropHero />
        </div>
      </section>

      <section aria-labelledby="ways">
        <div className={`flex flex-wrap justify-between gap-2 border-t border-text-primary py-3.5 ${label}`}>
          <h2 id="ways" className="font-normal">FOUR WAYS IN</h2>
          <span>ALL FEED ONE VECTOR WORKSPACE</span>
        </div>
        {WAYS.map((w, i) => (
          <WayRow key={w.n} w={w} last={i === WAYS.length - 1} />
        ))}
      </section>

      <section aria-labelledby="more" className="py-10">
        <h2 id="more" className={`${label} mb-4`}>ALSO IN THE KIT</h2>
        <ul className="flex flex-wrap gap-3">
          {[...others, { id: "workspace", name: "Vector Workspace", description: "Combine everything in one canvas", route: "/workspace", icon: "" }].map((t) => (
            <li key={t.id}>
              <Link href={t.route} className="flex flex-col gap-1 border border-surface-border hover:border-text-primary px-4 py-3 min-w-[200px] transition-colors rounded">
                <span className="font-display font-bold text-[16px]">{t.name}</span>
                <span className="text-[13px] text-text-secondary">{t.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className={`flex flex-wrap justify-between gap-4 py-8 border-t border-surface-border ${label}`}>
        <span>SHARED: COLOUR · GRID · EFFECTS · 3D PREVIEW</span>
        <span>EXPORT: SVG · PNG · TRANSPARENT · ANY SIZE</span>
      </footer>
    </div>
  );
}
