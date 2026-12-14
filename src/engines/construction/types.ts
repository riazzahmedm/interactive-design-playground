/** Shared types for the geometric construction engine. All coordinates are document units. */

export type Pt = { x: number; y: number };

/** A flattened outline of the artwork, in document coordinates. */
export interface Outline {
  points: Pt[];
  closed: boolean;
  /** index of the source element (in document order among drawable shapes), so a corrected shape can replace it */
  shape?: number;
}

export interface Circle {
  cx: number;
  cy: number;
  r: number;
}

/** A stretch of an outline explained by one primitive. `from`/`to` index outline.points (inclusive; may wrap on closed outlines). */
export type Run =
  | { kind: "line"; from: number; to: number; rms: number }
  | { kind: "arc"; from: number; to: number; circle: Circle; rms: number; span: number } // span in degrees
  | { kind: "free"; from: number; to: number };

export type FindingGeometry =
  | { type: "circle"; circle: Circle; startDeg?: number; spanDeg?: number }
  | { type: "line"; a: Pt; b: Pt }
  | { type: "axis"; a: Pt; b: Pt }
  | { type: "link"; circles: Circle[] }
  | { type: "center"; at: Pt; n?: number }
  | { type: "box"; x: number; y: number; w: number; h: number }
  | { type: "none" };

export interface Finding {
  id: string;
  kind:
    | "circle"
    | "arc"
    | "line"
    | "concentric"
    | "equal-radius"
    | "mirror-axis"
    | "rotational"
    | "ratio"
    | "unit";
  label: string; // e.g. "Circle r 105"
  value: string; // formatted measurement, 3 significant figures
  deviation: number; // fraction of mark size; 0 = exact
  geometry: FindingGeometry;
}

export interface Construction {
  size: number; // bounding-box diagonal
  bounds: { x: number; y: number; w: number; h: number };
  outlines: Outline[];
  findings: Finding[];
  notes: string[];
}
