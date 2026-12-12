"use client";

import Link from "next/link";
import type { PointerEvent } from "react";

export type PreviewKind =
  | "image"
  | "typography"
  | "geometric"
  | "grid"
  | "effects"
  | "colour"
  | "td"
  | "workspace";

/** A small looping illustration of what each tool does. Animated in globals.css. */
function Preview({ kind }: { kind: PreviewKind }) {
  const svg = (children: React.ReactNode) => (
    <svg viewBox="0 0 160 80" className="w-full h-full" aria-hidden="true">
      {children}
    </svg>
  );

  switch (kind) {
    case "image":
      return svg(
        Array.from({ length: 32 }, (_, i) => (
          <rect
            key={i}
            className="pv-pixel"
            x={40 + (i % 8) * 10}
            y={20 + Math.floor(i / 8) * 10}
            width={9}
            height={9}
            style={{ animationDelay: `${((i % 8) + Math.floor(i / 8)) * 0.14}s` }}
          />
        ))
      );
    case "typography":
      return svg(
        <text className="pv-type" x={80} y={54} textAnchor="middle" fontSize={40} fontWeight={800}>
          Type
        </text>
      );
    case "geometric":
      return svg(
        <>
          <rect className="pv-spin" x={56} y={16} width={48} height={48} fill="none" stroke="var(--sage)" strokeWidth={1.5} />
          <polygon className="pv-spin-back" points="80,12 108,60 52,60" fill="none" stroke="var(--accent)" strokeWidth={1.5} />
          <circle className="pv-breathe" cx={80} cy={44} r={14} fill="none" stroke="var(--eucalyptus)" strokeWidth={1.5} />
        </>
      );
    case "grid":
      return svg(
        <g stroke="var(--accent)" strokeWidth={1} fill="none">
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={`h${i}`} className="pv-draw" pathLength={1} d={`M40 ${12 + i * 14}H120`} style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={`v${i}`} className="pv-draw" pathLength={1} d={`M${40 + i * 20} 12V68`} style={{ animationDelay: `${0.75 + i * 0.15}s` }} />
          ))}
        </g>
      );
    case "effects":
      return svg(
        [4, 3, 2, 1, 0].map((i) => (
          <text
            key={i}
            className="pv-depth"
            x={80}
            y={56}
            textAnchor="middle"
            fontSize={46}
            fontWeight={900}
            fill={i ? "var(--accent-dark)" : "var(--text)"}
            opacity={i ? 1 - i * 0.18 : 1}
            style={{ ["--depth" as string]: i }}
          >
            FX
          </text>
        ))
      );
    case "colour":
      return svg(
        <g className="pv-hue">
          {["#7A16FF", "#B026FF", "#00E5FF", "#00FF9D", "#FFD23F"].map((c, i) => (
            <rect key={c} className="pv-swatch" x={38 + i * 17} y={20} width={14} height={40} rx={7} fill={c} style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </g>
      );
    case "td":
      return (
        <div className="pv-cube-scene" aria-hidden="true">
          <div className="pv-cube">
            {["front", "back", "left", "right", "top", "bottom"].map((face) => (
              <i key={face} className={`pv-face pv-face-${face}`} />
            ))}
          </div>
        </div>
      );
    case "workspace":
      return svg(
        <g className="pv-drag">
          <circle cx={80} cy={40} r={18} fill="var(--accent)" opacity={0.7} />
          <rect x={56} y={16} width={48} height={48} fill="none" stroke="var(--sage)" strokeWidth={1} />
          {[[56, 16], [104, 16], [56, 64], [104, 64]].map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x - 3} y={y - 3} width={6} height={6} fill="var(--text)" />
          ))}
        </g>
      );
  }
}

export default function ToolCard({
  href,
  name,
  description,
  kind,
}: {
  href: string;
  name: string;
  description: string;
  kind: PreviewKind;
}) {
  // Feeds the cursor position to the card's spotlight.
  const track = (e: PointerEvent<HTMLAnchorElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - box.top}px`);
  };

  return (
    <Link href={href} onPointerMove={track} className="tool-card group">
      <div className="h-24 mb-4 rounded-xl bg-onyx border border-surface-border overflow-hidden">
        <Preview kind={kind} />
      </div>
      <h3 className="text-[15px] font-semibold mb-1 tracking-tight">{name}</h3>
      <p className="text-xs text-text-secondary leading-relaxed mb-3">{description}</p>
      <span className="inline-block text-xs text-accent-hover transition-transform group-hover:translate-x-1">Open →</span>
    </Link>
  );
}
