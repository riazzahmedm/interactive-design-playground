// ─── Scene Graph Types ───────────────────────────────────────────────
// Single source of truth for the entire application.
// Every tool produces nodes; the workspace edits them.

export type Matrix = [number, number, number, number, number, number]; // a,b,c,d,tx,ty

export interface Paint {
  type?: "solid" | "linear-gradient" | "radial-gradient";
  color: string; // hex
  opacity?: number;
  stops?: { offset: number; color: string }[];
}

export interface Stroke {
  color: string;
  width: number;
  cap?: "butt" | "round" | "square";
  join?: "miter" | "round" | "bevel";
  dashArray?: number[];
}

export interface GeneratorMeta {
  type: string;
  params: Record<string, unknown>;
  seed: number;
}

// ─── Node base ───────────────────────────────────────────────────────

export interface NodeBase {
  id: string;
  name: string;
  type: NodeType;
  transform: Matrix;
  fill?: Paint;
  stroke?: Stroke;
  opacity: number;
  locked: boolean;
  visible: boolean;
  generator?: GeneratorMeta;
  parentId?: string | null;
  /** Nodes sharing a groupId are selected, moved and aligned as one. */
  groupId?: string;
}

export type NodeType =
  | "path"
  | "shape"
  | "text"
  | "image"
  | "group"
  | "guide"
  | "raw";

// ─── Concrete node types ─────────────────────────────────────────────

export interface PathNode extends NodeBase {
  type: "path";
  d: string; // SVG path data
  closed: boolean;
}

export interface ShapeNode extends NodeBase {
  type: "shape";
  shapeType: "rect" | "ellipse" | "polygon" | "star" | "line";
  width: number;
  height: number;
  points?: number; // for polygon/star
  innerRadius?: number; // for star
}

export interface TextNode extends NodeBase {
  type: "text";
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  letterSpacing: number;
  lineHeight: number;
  textAlign: "left" | "center" | "right";
}

export interface ImageNode extends NodeBase {
  type: "image";
  src: string; // data URL or object URL
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
}

export interface GroupNode extends NodeBase {
  type: "group";
  childIds: string[];
}

export interface GuideNode extends NodeBase {
  type: "guide";
  orientation: "horizontal" | "vertical";
  position: number;
}

/**
 * Opaque, pre-rendered SVG markup (inner contents of a <g>), positioned like
 * any other node via `transform`. Used by generator tools whose output is
 * easier to build as a raw SVG string than as a tree of discrete nodes
 * (Typography's per-character placement, Geometric's full object/boolean
 * system, Effects, Colour) — exactly how the published single-file app
 * treats them. The markup itself is not edited node-by-node once placed.
 */
export interface RawNode extends NodeBase {
  type: "raw";
  markup: string; // inner SVG markup, already including its own fills/strokes/defs
  width: number; // bounding box, for placement/export reference only
  height: number;
}

export type SceneNode =
  | PathNode
  | ShapeNode
  | TextNode
  | ImageNode
  | GroupNode
  | GuideNode
  | RawNode;

// ─── Canvas / document ──────────────────────────────────────────────

export interface CanvasSettings {
  width: number;
  height: number;
  backgroundColor: string;
  backgroundTransparent: boolean;
  showGrid: boolean;
  gridSize: number;
  showRulers: boolean;
  snapToGrid: boolean;
  snapToObjects: boolean;
  zoom: number;
  panX: number;
  panY: number;
}

// ─── Tool types ─────────────────────────────────────────────────────

export type ToolId =
  | "image"
  | "typography"
  | "geometric"
  | "grid"
  | "effects"
  | "colour"
  | "td"
  | "logo";

export interface ToolMeta {
  id: ToolId;
  name: string;
  description: string;
  route: string;
  icon: string;
}

// ─── Export ──────────────────────────────────────────────────────────

export type ExportFormat = "png" | "svg";

export interface ExportSettings {
  format: ExportFormat;
  width: number;
  height: number;
  scale: number;
  includeBackground: boolean;
  selectedOnly: boolean;
}
