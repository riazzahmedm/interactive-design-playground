# Logo Construction tool — design

Status: awaiting approval. Not committed (the owner commits in batches at the end).

## Intent

A designer drops in a logo, a shape or a PNG. The tool finds the geometry that genuinely underlies it (circles, arcs, straight runs, symmetry axes, proportions, a base unit) and draws it as a construction diagram. Where the artwork is *almost* on that geometry but not quite, the tool reshapes the artwork onto it. The original is never overwritten; the designer compares Original / Construction / Refined.

Audience: working designers with taste and technical skill. So: exact numbers, honest about fit quality, non-destructive, dense, keyboard-friendly, no hand-holding copy.

This is the "Geometric Logo Construction" module of DesigK.docx, extended to accept PNG, and it becomes the home page's front door.

## Goals

- Drop a file on the home hero (or in the tool) and see the construction within a second or two.
- Detect only what is really there. Every detected element shows its measured value and its deviation from ideal.
- Refine by snapping, controlled by a strictness slider. Every individual change is listed and can be accepted or rejected.
- Refined output stays editable vector. Export SVG, PNG, construction diagram. Send to Workspace.

## Non-goals / anti-goals

- Not a logo generator. No AI. No invented geometry: **no circle, grid or ratio is drawn unless the artwork supports it.** A tool that always "finds" a golden ratio is a failure even if it looks good.
- No photos, gradients-as-art, or fonts. Text in an SVG is flagged ("convert to outlines first"); we do not guess at glyph geometry.
- No automatic overwrite of the original, ever.

## Constraints

- Existing stack: Next 14, React, TS, Tailwind tokens (src/design/), zustand store. Workspace has `path` and `raw` nodes but no path editing, so refined results reach the Workspace as `raw` markup for now.
- Uploaded SVG is untrusted. It is sanitised (scripts, event handlers, foreignObject, external refs removed) before it is measured or displayed.
- Must work on flat marks. Multi-colour or soft-edged PNGs degrade, and the UI says so.

## Approaches considered

- **A. Fit, then snap (chosen).** Flatten to measurable curves, fit primitives, snap near-misses, rebuild paths keeping unfitted curves as they were. Honest, preserves character, most work.
- B. Rebuild from primitives only. Perfect geometry, destroys any non-geometric mark.
- C. Guides only, no correction. Does not do what was asked ("if it doesn't align it will shape itself").

## Design (approach A)

Pure engine in `src/engines/construction/`, no DOM dependence except the measuring step.

1. **Ingest** — SVG: sanitise, parse. PNG/JPG: threshold (Otsu) to one layer, trace outline (marching squares, simplify, fit curves). Traced input is labelled "traced, approximate".
2. **Flatten** — every shape/path to dense polylines in document coordinates (transforms applied), via the browser's SVG geometry API in a hidden sandboxed measuring node.
3. **Fit** — split each outline into runs; classify each as line, circular arc, or free curve using least-squares fits and a residual tolerance relative to the mark's size. Merge arcs that share a circle.
4. **Relate** — concentric and equal-radius groups, tangent joins, mirror axes and rotational order, shared alignment of centres/extremes, width:height and radius ratios (reported against a short list of common ratios only if within tolerance), and a base unit (module).
5. **Construction view** — draws only what step 3-4 found, each with value + deviation + confidence. Unfitted regions are shown as "free curve".
6. **Refine** — for each finding within the strictness tolerance, compute a snap (equalise radii, centre on axis/unit, arc → exact circle, near-line → line, mirror pairs). Output is rebuilt path data plus a change list (accept/reject each; live preview). Original path data is retained alongside.
7. **Outputs** — Refined SVG, construction-diagram SVG, PNG, "Send to Workspace" (raw node, with the construction as a separate group).

Flow: Home hero drop zone → `/tools/logo` (file carried in memory, not a URL) → Original / Construction / Refined switch, change list, strictness → Send / Export.

Stages (each shippable): **1** hero drop zone + SVG ingest + construction view · **2** refine + change list · **3** PNG tracing · **4** Workspace handoff + exports + autosave of the piece.

## Testing

The engine is pure maths, so it gets unit tests (vitest as a dev dependency, engine only): synthetic marks with known geometry (two equal rings, a mirrored glyph, a deliberately 3%-off circle) must be detected, snapped, and — importantly — a hand-drawn blob must yield *no* circles. UI is checked in the browser.

## Left to the builder

Exact tolerance values and the strictness curve, the ratio list, trace parameters, panel layout (follow the design system and ToolLayout), file-size limits.
