"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { useDesignStore } from "@/core/store";
import { generateId } from "@/core/identity";

/**
 * The hero artwork: nested polygons drawn from three rules. It turns on its
 * own, twists with the pointer, and can be opened in the Workspace as-is.
 */

interface Rules {
  sides: number;
  layers: number;
  twist: number; // degrees added per layer
}

const MAX_LAYERS = 36;
const STOPS = [
  [122, 22, 255],
  [0, 229, 255],
  [0, 255, 157],
];

function colourAt(t: number) {
  const x = Math.min(0.999, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.floor(x), f = x - i;
  const [r, g, b] = STOPS[i].map((v, k) => Math.round(v + (STOPS[i + 1][k] - v) * f));
  return `rgb(${r},${g},${b})`;
}

function layerPoints(i: number, { sides, layers, twist }: Rules, spin: number) {
  const radius = 185 * (1 - (i / layers) * 0.86);
  const offset = ((i * twist + spin - 90) * Math.PI) / 180;
  return Array.from({ length: sides }, (_, k) => {
    const a = offset + (k * Math.PI * 2) / sides;
    return `${(radius * Math.cos(a)).toFixed(1)},${(radius * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}

export default function RuleMachine() {
  const [rules, setRules] = useState<Rules>({ sides: 6, layers: 22, twist: 7 });
  const svgRef = useRef<SVGSVGElement>(null);
  const live = useRef({ rules, spin: 0, twist: rules.twist, pointerTwist: null as number | null });
  const router = useRouter();

  live.current.rules = rules;

  // Draws by writing to the DOM directly, so React doesn't re-render every frame.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let visible = true;

    const draw = () => {
      const s = live.current;
      const target = s.pointerTwist ?? s.rules.twist;
      s.twist = still ? target : s.twist + (target - s.twist) * 0.07;
      if (!still) s.spin += 0.12;
      svg.querySelectorAll("polygon").forEach((el, i) => {
        if (i >= s.rules.layers) return el.setAttribute("points", "");
        el.setAttribute("points", layerPoints(i, { ...s.rules, twist: s.twist }, s.spin));
        el.setAttribute("stroke", colourAt(i / s.rules.layers));
      });
      if (visible) frame = requestAnimationFrame(draw);
    };

    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      visible = entry.isIntersecting;
      if (visible) frame = requestAnimationFrame(draw);
    });
    observer.observe(svg);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const handlePointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    live.current.pointerTwist = ((e.clientX - box.left) / box.width - 0.5) * 48;
  };

  const shuffle = () => {
    const between = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
    setRules({ sides: between(3, 9), layers: between(10, MAX_LAYERS), twist: between(-20, 20) });
  };

  const openInWorkspace = () => {
    const { spin, twist } = live.current;
    const { canvas, addNode } = useDesignStore.getState();
    const markup = Array.from({ length: rules.layers }, (_, i) => {
      const points = layerPoints(i, { ...rules, twist }, spin);
      return `<polygon points="${points}" fill="none" stroke="${colourAt(i / rules.layers)}" stroke-width="1.5"/>`;
    }).join("");
    addNode({
      id: generateId(),
      type: "raw",
      name: "Rule Machine",
      transform: [1, 0, 0, 1, canvas.width / 2, canvas.height / 2],
      opacity: 1,
      locked: false,
      visible: true,
      markup,
      width: 370,
      height: 370,
    });
    router.push("/workspace");
  };

  const controls = [
    { key: "sides", label: "sides", min: 3, max: 12 },
    { key: "layers", label: "layers", min: 6, max: MAX_LAYERS },
    { key: "twist", label: "twist", min: -24, max: 24 },
  ] as const;

  return (
    <div className="machine">
      <div className="machine-stage">
        <span className="machine-handle left-0 top-0" />
        <span className="machine-handle right-0 top-0" />
        <span className="machine-handle left-0 bottom-0" />
        <span className="machine-handle right-0 bottom-0" />
        <svg
          ref={svgRef}
          viewBox="-200 -200 400 400"
          className="w-full h-full touch-pan-y cursor-crosshair"
          onPointerMove={handlePointer}
          onPointerLeave={() => (live.current.pointerTwist = null)}
          role="img"
          aria-label="Generative artwork of nested polygons"
        >
          {Array.from({ length: MAX_LAYERS }, (_, i) => (
            <polygon key={i} fill="none" strokeWidth={1.5} />
          ))}
        </svg>
      </div>

      <p className="font-mono text-[11px] text-text-secondary text-center mt-3 mb-3" aria-live="polite">
        repeat(<b className="text-text-primary">{rules.layers}</b>) → polygon(
        <b className="text-text-primary">{rules.sides}</b>).rotate(i × <b className="text-text-primary">{rules.twist}°</b>)
      </p>

      <div className="grid grid-cols-3 gap-3">
        {controls.map((c) => (
          <label key={c.key} className="text-[10px] font-mono uppercase tracking-wider text-text-secondary">
            {c.label}
            <input
              type="range"
              min={c.min}
              max={c.max}
              value={rules[c.key]}
              onChange={(e) => setRules((r) => ({ ...r, [c.key]: Number(e.target.value) }))}
              className="w-full mt-2"
            />
          </label>
        ))}
      </div>

      <div className="flex gap-2 mt-4">
        <button
          onClick={shuffle}
          className="flex-1 py-2 rounded-lg border border-surface-border text-xs font-semibold hover:bg-surface-overlay transition-colors"
        >
          ⟳ Shuffle rules
        </button>
        <button
          onClick={openInWorkspace}
          className="flex-1 py-2 rounded-lg bg-accent-soft text-xs font-semibold hover:bg-accent transition-colors"
        >
          Edit this in Workspace →
        </button>
      </div>
    </div>
  );
}
