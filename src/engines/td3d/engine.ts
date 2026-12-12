import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FontLoader, type Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { SceneNode } from "@/core/types";

export type TD3DMode = "text" | "workspace" | "quickshape";
export type TD3DQuickShape = "circle" | "square" | "triangle" | "hexagon" | "star" | "ring";
export type TD3DFontKey = "helvetiker" | "helvetiker_bold" | "optimer" | "gentilis";
export type TD3DBgMode = "solid" | "transparent";

// Matches the original app's three.js r160 typeface-font CDN URLs — these
// JSON font files are a different asset type than the npm `three` package
// ships (which only has the three.module.js/loader code, not the font
// data), so they're still fetched from the CDN, same as the original.
const TD_THREE_VERSION = "0.160.0";
const TD_FONTS: Record<TD3DFontKey, string> = {
  helvetiker: `https://cdn.jsdelivr.net/npm/three@${TD_THREE_VERSION}/examples/fonts/helvetiker_regular.typeface.json`,
  helvetiker_bold: `https://cdn.jsdelivr.net/npm/three@${TD_THREE_VERSION}/examples/fonts/helvetiker_bold.typeface.json`,
  optimer: `https://cdn.jsdelivr.net/npm/three@${TD_THREE_VERSION}/examples/fonts/optimer_regular.typeface.json`,
  gentilis: `https://cdn.jsdelivr.net/npm/three@${TD_THREE_VERSION}/examples/fonts/gentilis_regular.typeface.json`,
};

export interface TD3DParams {
  mode: TD3DMode;
  // Text source
  text: string;
  fontKey: TD3DFontKey;
  textSize: number;
  // Workspace source
  wsNodeId: string | null;
  // Quick-shape source
  quickShape: TD3DQuickShape;
  // Extrude
  depth: number;
  bevelOn: boolean;
  bevelThickness: number;
  bevelSize: number;
  bevelSegments: number;
  // Transform
  autoRotate: boolean;
  fov: number;
  // Light
  ambient: number;
  dirIntensity: number;
  lightColor: string;
  lightAzimuth: number;
  lightElevation: number;
  // Material
  matColor: string;
  metalness: number;
  roughness: number;
  flatShading: boolean;
  wireframe: boolean;
  // Scene / background
  bgMode: TD3DBgMode;
  bgColor: string;
}

export const DEFAULT_TD3D_PARAMS: TD3DParams = {
  mode: "text",
  text: "DESIGN",
  fontKey: "helvetiker",
  textSize: 80,
  wsNodeId: null,
  quickShape: "circle",
  depth: 30,
  bevelOn: true,
  bevelThickness: 2,
  bevelSize: 1.5,
  bevelSegments: 3,
  autoRotate: false,
  fov: 45,
  ambient: 60,
  dirIntensity: 80,
  lightColor: "#ffffff",
  lightAzimuth: 45,
  lightElevation: 55,
  matColor: "#345c46",
  metalness: 0,
  roughness: 0.55,
  flatShading: false,
  wireframe: false,
  bgMode: "solid",
  bgColor: "#0a0a0a",
};

// ── Node → flat SVG markup, for feeding into SVGLoader (Workspace source) ──
// Only path-like/shape elements produce fillable 3D outlines, same as the
// original app (its `n.html` workspace blobs are themselves just markup;
// a `<text>` element yields no shapes either way, since SVGLoader doesn't
// extract outlines from text — only from path/shape elements).
function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function nodeToFlatMarkup(node: SceneNode): string {
  const fill = node.fill?.color ?? "#345c46";
  switch (node.type) {
    case "path":
      return `<path d="${node.d}" fill="${fill}" />`;
    case "shape":
      switch (node.shapeType) {
        case "rect":
          return `<rect x="0" y="0" width="${node.width}" height="${node.height}" fill="${fill}" />`;
        case "ellipse":
          return `<ellipse cx="${node.width / 2}" cy="${node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" fill="${fill}" />`;
        case "polygon":
        case "star": {
          const pts = node.points || 6;
          const cx = node.width / 2;
          const cy = node.height / 2;
          const r = Math.min(cx, cy);
          const inner = node.shapeType === "star" ? (node.innerRadius ?? r * 0.4) : r;
          const totalPts = node.shapeType === "star" ? pts * 2 : pts;
          const points: string[] = [];
          for (let i = 0; i < totalPts; i++) {
            const angle = (Math.PI * 2 * i) / totalPts - Math.PI / 2;
            const radius = node.shapeType === "star" ? (i % 2 === 0 ? r : inner) : r;
            points.push(`${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`);
          }
          return `<polygon points="${points.join(" ")}" fill="${fill}" />`;
        }
        default:
          return "";
      }
    case "text":
      return `<text fill="${fill}" font-family="${node.fontFamily}" font-size="${node.fontSize}" font-weight="${node.fontWeight}">${escapeXml(node.content)}</text>`;
    case "raw":
      return node.markup;
    default:
      return "";
  }
}

// ── Shape builders ──────────────────────────────────────────────────

function quickShapeOutline(kind: TD3DQuickShape): THREE.Shape {
  const s = new THREE.Shape();
  if (kind === "circle") {
    s.absarc(0, 0, 60, 0, Math.PI * 2, false);
  } else if (kind === "square") {
    s.moveTo(-50, -50);
    s.lineTo(50, -50);
    s.lineTo(50, 50);
    s.lineTo(-50, 50);
    s.closePath();
  } else if (kind === "triangle") {
    s.moveTo(0, 62);
    s.lineTo(54, -42);
    s.lineTo(-54, -42);
    s.closePath();
  } else if (kind === "hexagon") {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x = 60 * Math.cos(a), y = 60 * Math.sin(a);
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
  } else if (kind === "star") {
    const sp = 5, oR = 60, iR = 26;
    for (let i = 0; i < sp * 2; i++) {
      const r = i % 2 === 0 ? oR : iR;
      const a = (i * Math.PI) / sp - Math.PI / 2;
      const x = r * Math.cos(a), y = r * Math.sin(a);
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
  } else if (kind === "ring") {
    s.absarc(0, 0, 60, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 30, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  return s;
}

function extrudeSettings(p: TD3DParams) {
  return {
    depth: p.depth,
    bevelEnabled: p.bevelOn,
    bevelThickness: p.bevelThickness,
    bevelSize: p.bevelSize,
    bevelSegments: Math.max(1, p.bevelSegments),
    curveSegments: 32,
  };
}

const fontCache: Partial<Record<TD3DFontKey, Font>> = {};

function loadFont(key: TD3DFontKey): Promise<Font> {
  if (fontCache[key]) return Promise.resolve(fontCache[key]!);
  return new Promise((resolve, reject) => {
    new FontLoader().load(
      TD_FONTS[key] ?? TD_FONTS.helvetiker,
      (font) => {
        fontCache[key] = font;
        resolve(font);
      },
      undefined,
      (err) => reject(err instanceof Error ? err : new Error("Couldn't load this font from the web.")),
    );
  });
}

export interface TD3DBuildResult {
  geometry: THREE.BufferGeometry | null;
  /** When non-null, geometry is null and this explains why (empty workspace, no fillable shapes, font load error). */
  info: string | null;
}

/** Builds extrude geometry for whichever source `params.mode` names. Async (text/workspace may load a font). */
export async function buildTD3DGeometry(
  params: TD3DParams,
  wsNodes: { id: string; node: SceneNode }[],
): Promise<TD3DBuildResult> {
  if (params.mode === "text") {
    const text = (params.text || "DESIGN").trim().slice(0, 40) || "DESIGN";
    let font: Font;
    try {
      font = await loadFont(params.fontKey);
    } catch {
      return { geometry: null, info: "Couldn't load this font from the web — check your connection and try again." };
    }
    let geo: THREE.BufferGeometry;
    try {
      geo = new TextGeometry(text, {
        font,
        size: params.textSize,
        depth: params.depth,
        curveSegments: 6,
        bevelEnabled: params.bevelOn,
        bevelThickness: params.bevelThickness,
        bevelSize: params.bevelSize,
        bevelSegments: Math.max(1, params.bevelSegments),
      } as ConstructorParameters<typeof TextGeometry>[1]);
    } catch {
      return { geometry: null, info: "Couldn't build that text." };
    }
    geo.center();
    return { geometry: geo, info: null };
  }

  if (params.mode === "workspace") {
    if (wsNodes.length === 0) return { geometry: null, info: "Workspace is empty" };
    const entry = wsNodes.find((n) => n.id === params.wsNodeId) ?? wsNodes[0];
    const markup = nodeToFlatMarkup(entry.node);
    let shapes: THREE.Shape[] = [];
    try {
      const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`);
      data.paths.forEach((p) => {
        try {
          shapes.push(...p.toShapes());
        } catch {
          /* skip malformed subpath */
        }
      });
    } catch {
      shapes = [];
    }
    if (shapes.length === 0) return { geometry: null, info: "No fillable shapes in that element" };
    const geo = new THREE.ExtrudeGeometry(shapes, extrudeSettings(params));
    geo.center();
    geo.scale(0.07, -0.07, 0.07);
    return { geometry: geo, info: null };
  }

  // quickshape
  const shape = quickShapeOutline(params.quickShape);
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings(params));
  geo.center();
  return { geometry: geo, info: null };
}

// ── Scene lifecycle ──────────────────────────────────────────────────

export interface TD3DScene {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  ambientLight: THREE.AmbientLight;
  dirLight: THREE.DirectionalLight;
  mesh: THREE.Mesh | null;
  dispose: () => void;
}

export function createTD3DScene(container: HTMLDivElement, params: TD3DParams): TD3DScene {
  const width = Math.max(10, container.clientWidth);
  const height = Math.max(10, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(params.fov, width / height, 0.1, 5000);
  camera.position.set(0, 0, 260);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = params.autoRotate;
  controls.autoRotateSpeed = 2;

  const ambientLight = new THREE.AmbientLight(0xffffff, params.ambient / 100);
  const dirLight = new THREE.DirectionalLight(0xffffff, params.dirIntensity / 100);
  scene.add(ambientLight, dirLight);
  applyLightPosition(dirLight, params);
  applyBackground(scene, container, params);

  let raf = 0;
  const tick = () => {
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const onResize = () => {
    const w = Math.max(10, container.clientWidth);
    const h = Math.max(10, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener("resize", onResize);

  const s: TD3DScene = {
    renderer,
    scene,
    camera,
    controls,
    ambientLight,
    dirLight,
    mesh: null,
    dispose: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      s.mesh?.geometry.dispose();
      (s.mesh?.material as THREE.Material | undefined)?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
    },
  };
  return s;
}

function applyLightPosition(light: THREE.DirectionalLight, params: TD3DParams) {
  const az = (params.lightAzimuth * Math.PI) / 180;
  const el = (params.lightElevation * Math.PI) / 180;
  const r = 250;
  light.position.set(r * Math.cos(el) * Math.cos(az), r * Math.sin(el), r * Math.cos(el) * Math.sin(az));
}

function applyBackground(scene: THREE.Scene, container: HTMLDivElement, params: TD3DParams) {
  if (params.bgMode === "transparent") {
    scene.background = null;
    container.parentElement && (container.parentElement.style.background = "#0a0a0a");
  } else {
    scene.background = new THREE.Color(params.bgColor);
    container.parentElement && (container.parentElement.style.background = params.bgColor);
  }
}

/** Applies non-geometry param changes (light, material of existing mesh, camera, background, controls). */
export function applyTD3DParams(s: TD3DScene, container: HTMLDivElement, params: TD3DParams) {
  s.ambientLight.intensity = params.ambient / 100;
  s.dirLight.intensity = params.dirIntensity / 100;
  s.dirLight.color.set(params.lightColor);
  applyLightPosition(s.dirLight, params);
  s.controls.autoRotate = params.autoRotate;
  s.camera.fov = params.fov;
  s.camera.updateProjectionMatrix();
  applyBackground(s.scene, container, params);
  if (s.mesh) {
    const mat = s.mesh.material as THREE.MeshStandardMaterial;
    mat.color.set(params.matColor);
    mat.metalness = params.metalness;
    mat.roughness = params.roughness;
    mat.wireframe = params.wireframe;
    mat.flatShading = params.flatShading;
    mat.needsUpdate = true;
  }
}

/** Swaps in a freshly built geometry, replacing any existing mesh. */
export function applyTD3DMesh(s: TD3DScene, geometry: THREE.BufferGeometry, params: TD3DParams) {
  if (s.mesh) {
    s.scene.remove(s.mesh);
    s.mesh.geometry.dispose();
    (s.mesh.material as THREE.Material).dispose();
  }
  const material = new THREE.MeshStandardMaterial({
    color: params.matColor,
    metalness: params.metalness,
    roughness: params.roughness,
    wireframe: params.wireframe,
    flatShading: params.flatShading,
  });
  const mesh = new THREE.Mesh(geometry, material);
  s.mesh = mesh;
  s.scene.add(mesh);
  geometry.computeBoundingSphere();
  const r = geometry.boundingSphere?.radius || 80;
  s.camera.position.setLength(Math.max(6, r * 3.2));
  s.controls.target.set(0, 0, 0);
  s.controls.update();
}

export function countTriangles(geometry: THREE.BufferGeometry): number {
  try {
    return Math.round((geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3);
  } catch {
    return 0;
  }
}
