import type { ToolMeta } from "@/core/types";

export const TOOLS: ToolMeta[] = [
  {
    id: "image",
    name: "Image Playground",
    description: "Reinterpret photos as simplified vector forms",
    route: "/tools/image",
    icon: "▣",
  },
  {
    id: "typography",
    name: "Typography Playground",
    description: "Transform, distort and apply effects to text",
    route: "/tools/typography",
    icon: "Aa",
  },
  {
    id: "geometric",
    name: "Geometric Generator",
    description: "Build shapes, structures and combinations",
    route: "/tools/geometric",
    icon: "◇",
  },
  {
    id: "grid",
    name: "Grid Generator",
    description: "Square, radial, isometric and modular grids",
    route: "/tools/grid",
    icon: "⬡",
  },
  {
    id: "effects",
    name: "Visual Effects",
    description: "Depth, distortion, pattern and outline effects",
    route: "/tools/effects",
    icon: "✦",
  },
  {
    id: "colour",
    name: "Colour Tools",
    description: "Pick, mix and save gradients and palettes",
    route: "/tools/colour",
    icon: "◐",
  },
  {
    id: "logo",
    name: "Logo Construction",
    description: "Find the geometry underneath a mark",
    route: "/tools/logo",
    icon: "◎",
  },
  {
    id: "td",
    name: "3D Visualiser",
    description: "Extrude and light your typography and shapes",
    route: "/tools/td",
    icon: "◆",
  },
];

export const NAV_ITEMS = [
  { label: "Home", route: "/" },
  { label: "Workspace", route: "/workspace" },
  { label: "Learn", route: "/learn" },
  { label: "About", route: "/about" },
];
