# Logo Construction — Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop an SVG on the home hero (or in `/tools/logo`) and see its real geometric construction drawn over it, each element with measured value and deviation.

**Architecture:** A pure, DOM-free engine (`src/engines/construction/`) fits primitives to polylines and relates them. A thin browser-only `ingest.ts` sanitises an SVG and flattens it to polylines. The tool page renders original + construction overlay. Home hero's `RingMachine` is replaced by a drop zone that hands the file to the tool in memory.

**Tech Stack:** Next 14, React 18, TS, Tailwind tokens (`src/design/`), zustand (existing), vitest (new, engine tests only).

**Spec:** `docs/superpowers/specs/2026-12-12-logo-construction-design.md`

## Global Constraints

- Detect only what the artwork supports: **no circle, grid or ratio is drawn unless it fits within tolerance.** A hand-drawn blob must yield no circles.
- The original artwork is never modified.
- Uploaded SVG is untrusted: strip `<script>`, `<foreignObject>`, `on*` attributes, `javascript:` and external `href`/`url()` refs before measuring or displaying.
- Text in an SVG is flagged ("convert to outlines first"), never measured.
- No colours, fonts or radii hard-coded in UI: use tokens (`src/design/README.md`). Overlay colour is `var(--accent)`.
- Audience is expert designers: show exact numbers (3 significant figures), deviation as % of mark size, no hand-holding copy.
- Stage 1 accepts **SVG only**. PNG/JPG shows a clear "PNG tracing arrives in a later stage" message. Any other file: "Unsupported file".
- Not committed: the owner commits in batches. Plan "commit" steps are therefore **checkpoints only (no `git commit`)**.

## Review Focus

- Blank / empty SVG (no shapes): shows "Nothing to measure", no crash.
- SVG containing only `<text>`: shows the outlines warning, no construction.
- SVG with nested transforms and a non-square `viewBox`: construction lines up with the artwork.
- Stroke-only logo made of open paths: arcs/lines are still found.
- SVG with `<script>`/`onload`: nothing executes, artwork still renders.
- Large file (e.g. 2 MB, thousands of points): UI stays responsive (points are resampled to ≤ 2000 per outline).
- Non-image file or PNG dropped: friendly message, no crash.

---

## File structure

- `src/engines/construction/types.ts` — shared types.
- `src/engines/construction/fit.ts` — circle/line fitting, run classification.
- `src/engines/construction/relate.ts` — groups, symmetry, ratios, base unit.
- `src/engines/construction/analyze.ts` — orchestrator.
- `src/engines/construction/overlay.ts` — construction → SVG markup (pure).
- `src/engines/construction/ingest.ts` — browser-only: sanitise + flatten.
- `src/engines/construction/__tests__/*.test.ts`, `src/engines/construction/__fixtures__/*.svg`
- `src/core/pendingFile.ts` — in-memory hand-off of a dropped file.
- `src/app/tools/logo/page.tsx` — the tool.
- `src/components/home/DropHero.tsx` — hero drop zone (replaces `RingMachine.tsx`).
- Modify: `src/lib/tools.ts`, `src/app/page.tsx`, `package.json`.

---

### Task 1: Types and test runner

**Files:** Create `src/engines/construction/types.ts`, `vitest.config.ts`; Modify `package.json`.

**Interfaces:**
- Produces:
```ts
export type Pt = { x: number; y: number };
export interface Outline { points: Pt[]; closed: boolean }           // document coordinates
export interface Circle { cx: number; cy: number; r: number }
export type Run =
  | { kind: "line"; from: number; to: number; rms: number }          // indices into outline.points
  | { kind: "arc"; from: number; to: number; circle: Circle; rms: number; span: number } // span in degrees
  | { kind: "free"; from: number; to: number };
export interface Finding {
  id: string;
  kind: "circle" | "arc" | "line" | "concentric" | "equal-radius" | "mirror-axis" | "rotational" | "ratio" | "unit";
  label: string;            // e.g. "Arc r 105"
  value: string;            // formatted measurement
  deviation: number;        // fraction of mark size, 0 = exact
  geometry: unknown;        // consumed by overlay.ts; narrowed per kind
}
export interface Construction { size: number; bounds: { x: number; y: number; w: number; h: number }; outlines: Outline[]; findings: Finding[]; notes: string[] }
```

- [ ] Step 1: `npm i -D vitest`; add script `"test": "vitest run"`; `vitest.config.ts` with `test.include = ["src/**/__tests__/**/*.test.ts"]`, `alias "@" → ./src`, environment `node`.
- [ ] Step 2: write `types.ts` exactly as above (replace `unknown` with a discriminated union once Tasks 2-3 define geometry shapes).
- [ ] Step 3: `npm test` → "No test files found" is acceptable; `npx tsc --noEmit` clean. Checkpoint.

---

### Task 2: Primitive fitting and run classification

**Files:** Create `fit.ts`, `__tests__/fit.test.ts`.

**Interfaces:**
- Consumes: `Pt`, `Circle`, `Run`, `Outline` (Task 1).
- Produces:
```ts
export function fitCircle(pts: Pt[]): { circle: Circle; rms: number } | null   // algebraic LSQ (Kåsa); null if < 3 pts or collinear
export function fitLine(pts: Pt[]): { rms: number; angle: number }              // total LSQ; angle radians
export function classifyRuns(o: Outline, size: number, tol?: { arc?: number; line?: number }): Run[]
// tol are fractions of `size` (mark diagonal). Defaults: arc 0.008, line 0.005. Arcs need span ≥ 25°.
```

- [ ] Step 1: tests (names + assertions):
  - `fitCircle recovers a sampled circle`: 64 pts on circle (100,50,r40) → cx,cy within 1e-6, r within 1e-6, rms < 1e-6.
  - `fitCircle returns null for collinear points`.
  - `fitLine on y=2x+1 gives rms≈0`.
  - `classifyRuns on a full circle outline` → one `arc`, span ≈ 360 (closed wraps), radius 40.
  - `classifyRuns on a square` → four `line` runs, no arcs.
  - `classifyRuns on a rounded rectangle` → 4 lines + 4 arcs, arc radius equal corner radius ±1%.
  - `classifyRuns on a seeded random blob (smooth noise, radius 40±12)` → **zero arcs**, runs are `free`.
  - `classifyRuns on a circle with 3% radial wobble` → arc found with `rms` > 0.
- [ ] Step 2: run → FAIL (module missing).
- [ ] Step 3: implement `fitCircle`, `fitLine`, `classifyRuns`. Approach: grow a window along the outline, keep extending while the fit's rms stays ≤ tolerance × size; emit the longest accepted line/arc, else `free`; closed outlines wrap and merge a run crossing the start.
- [ ] Step 4: tests PASS. Checkpoint.

---

### Task 3: Relations (groups, symmetry, ratios, unit)

**Files:** Create `relate.ts`, `__tests__/relate.test.ts`.

**Interfaces:**
- Consumes: `Circle`, `Outline`, `Finding` (Task 1).
- Produces:
```ts
export function groupCircles(cs: Circle[], size: number, tol?: number): { concentric: Circle[][]; equalRadius: Circle[][] }  // default tol 0.006
export function mirrorAxis(outlines: Outline[], size: number, tol?: number): { angle: number; offset: number; deviation: number } | null // tests x- and y-axes and diagonals of bbox centre
export function rotationalOrder(outlines: Outline[], size: number, tol?: number): { n: number; deviation: number } | null  // n in 2..12
export function nearestRatio(w: number, h: number, tol?: number): { name: string; deviation: number } | null // list: 1:1, 1:2, 2:3, 3:4, 4:5, 1:√2, 1:φ; null when none within tol (default 0.01)
export function baseUnit(values: number[], size: number, tol?: number): { unit: number; deviation: number } | null // null unless ≥ 3 values and every one is an integer multiple of `unit` within tol
```

- [ ] Step 1: tests:
  - `groupCircles finds two equal-radius circles` (r=105 at (260,260),(380,260)) → equalRadius length 1 with 2 circles; concentric empty.
  - `groupCircles finds concentric rings` (r=40,90 same centre).
  - `groupCircles ignores a 5% radius difference`.
  - `mirrorAxis finds the vertical axis of two rings` and returns `null` for a seeded blob.
  - `rotationalOrder is 6 for a six-petal ring` and `null` for the blob.
  - `nearestRatio(100,100)` → "1:1"; `nearestRatio(100,161.8)` → "1:φ"; `nearestRatio(100,137)` → `null`.
  - `baseUnit([24,48,72,96])` → unit 24; `baseUnit([24,31,50])` → `null`.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS. Checkpoint.

---

### Task 4: Analyze orchestrator

**Files:** Create `analyze.ts`, `__tests__/analyze.test.ts`.

**Interfaces:**
- Consumes: Tasks 2-3 exports.
- Produces: `export function analyze(outlines: Outline[], opts?: { strictness?: number }): Construction` — computes `size` = bbox diagonal; runs `classifyRuns` per outline; merges arcs sharing a circle into `circle` findings; adds relation findings; every finding formatted with 3 s.f. and `deviation`. Empty input → `findings: []`, `notes: ["Nothing to measure"]`.

- [ ] Step 1: tests: two-rings fixture outlines (built in the test from sampled circles) → findings include 2× `circle` r≈105, one `equal-radius`, one `mirror-axis` (vertical); blob → no `circle`/`arc`/`mirror-axis` findings; empty array → note "Nothing to measure".
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS. Checkpoint.

---

### Task 5: Overlay renderer

**Files:** Create `overlay.ts`, `__tests__/overlay.test.ts`.

**Interfaces:**
- Produces: `export function overlayMarkup(c: Construction, opts?: { hidden?: Set<string> }): string` — returns inner SVG markup in document coordinates using `stroke:rgb(var(--c-accent))`-style inline styles, dashed circles/arcs, axis lines, centre marks, and mono dimension labels; skips ids in `hidden`.

- [ ] Step 1: tests: two-rings construction → markup contains 2 `<circle`, 1 axis `<line`; hiding a finding id removes its element; empty construction → `""`.
- [ ] Step 2-4: FAIL → implement → PASS. Checkpoint.

---

### Task 6: Browser ingest (sanitise + flatten)

**Files:** Create `ingest.ts`, `__fixtures__/two-rings.svg`, `off-circle.svg`, `blob.svg`, `text-only.svg`, `scripted.svg`.

**Interfaces:**
- Consumes: `Outline`.
- Produces:
```ts
export interface Ingested { svg: string; viewBox: { x: number; y: number; w: number; h: number }; outlines: Outline[]; warnings: string[] }
export async function ingestFile(file: File): Promise<Ingested>   // throws IngestError with .userMessage for non-SVG / PNG / oversize (> 5 MB)
export function sanitizeSvg(src: string): string                 // pure string→string via DOMParser
export function flattenSvg(svg: string): Outline[]               // browser only
```

- [ ] Step 1: write the five fixtures (two equal rings with a centre dot; the same with the right ring 4 units off; an irregular blob path; `<text>` only; an SVG with `<script>` and `onload`).
- [ ] Step 2: implement `sanitizeSvg` (remove disallowed elements/attrs/refs), `flattenSvg`: insert sanitised SVG into an off-screen, `visibility:hidden` container, for each `path/circle/ellipse/rect/line/polyline/polygon` call `getTotalLength`/`getPointAtLength` sampling at max(64, length/1.5 px) capped at 2000 points, map through `getCTM()` relative to the root to document coordinates, split paths at `M` subpaths, detect `closed` from `Z`; `<text>` adds warning "Text found: convert to outlines to include it".
- [ ] Step 3: temporary check in the browser console (run via the tool page in Task 7) against each fixture: two-rings → outlines ≥ 3; text-only → 0 outlines + warning; scripted → no alert, outlines present. Checkpoint.

---

### Task 7: Tool page, hand-off store, navigation

**Files:** Create `src/core/pendingFile.ts`, `src/app/tools/logo/page.tsx`; Modify `src/lib/tools.ts`.

**Interfaces:**
- Produces: `export const pendingFile: { set(f: File): void; take(): File | null }` (module variable, no persistence).
- Page: uses `ToolLayout`; takes `pendingFile` on mount; own drop zone/file input; state `ingested`, `construction`, `view: "original" | "construction"` (Refined arrives in stage 2), `hidden: Set<string>`; renders sanitised SVG + `overlayMarkup` inside `ArtboardFrame`; right panel lists findings (label, value, deviation %), each with a show/hide checkbox; warnings and notes above the list; errors from `IngestError` shown inline.
- `tools.ts`: add `{ id: "logo", name: "Logo Construction", description: "Find the geometry underneath a mark", route: "/tools/logo", icon: "◎" }`.

- [ ] Step 1: add tool entry; build the page; keyboard: `1`/`2` switch view (ignored while typing).
- [ ] Step 2: browser check each Review Focus item with fixtures: two-rings shows 2 circles + equal-radius + vertical axis; off-circle reports non-zero deviation and does not claim equal radius beyond tolerance; blob shows "no circles found"; text-only shows warning; scripted does not execute; a PNG shows the later-stage message; a `.txt` shows "Unsupported file".
- [ ] Step 3: `npx tsc --noEmit` clean. Checkpoint.

---

### Task 8: Home drop zone

**Files:** Create `src/components/home/DropHero.tsx`; Modify `src/app/page.tsx`; Delete `src/components/home/RingMachine.tsx`.

**Interfaces:**
- Consumes: `pendingFile`.
- Produces: `<DropHero />` — large dashed-border drop target and "Choose file" button (accepts `.svg,.png,.jpg`); on file: `pendingFile.set(file)` then `router.push("/tools/logo")`; shows the construction of a built-in sample mark (two rings, pure markup, via `overlayMarkup`) behind the prompt so the hero demonstrates the result; accessible: real `<button>`, drag state announced via `aria-live`.
- `page.tsx`: swap `RingMachine` for `DropHero`; row 02 "Logo Maker" → `href: "/tools/logo"`, label "→" (no "next up").

- [ ] Step 1: implement; browser check: drop `two-rings.svg` on the home hero → lands on the tool with construction visible; drop a `.txt` → message, stays on home; light and dark themes; 375px width.
- [ ] Step 2: `npx tsc --noEmit` and `npm test` both clean; ensure no remaining imports of `RingMachine`. Checkpoint.

---

## Self-review

- Spec coverage (stage 1): drop zone ✔ (T8), SVG ingest + sanitise ✔ (T6), construction view with values + deviation ✔ (T4-5,7), honesty/no-invented-geometry ✔ (blob tests T2-4), text flagged ✔ (T6), PNG deferred message ✔ (T7). Stages 2-4 (refine, PNG trace, handoff/export/autosave) intentionally out of scope.
- Types consistent: `Outline`, `Circle`, `Run`, `Finding`, `Construction` defined in T1 and used unchanged; `ingestFile` returns `Ingested` consumed in T7.
- Open values left to the builder per the spec: exact tolerances (defaults given), panel layout.
