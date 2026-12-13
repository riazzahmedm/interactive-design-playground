import type { Config } from "tailwindcss";

/** Every colour, font and radius below reads a CSS variable from src/design/theme.css. */
const c = (v: string) => `rgb(var(${v}) / <alpha-value>)`;
const r = (n: number) => `calc(var(--radius-unit) * ${n})`;

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/design/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: c("--c-surface"),
          raised: c("--c-raised"),
          overlay: c("--c-overlay"),
          border: "rgb(var(--c-ink) / var(--line-alpha))",
        },
        accent: {
          DEFAULT: c("--c-accent"),
          hover: c("--c-accent-hover"),
          muted: c("--c-accent-muted"),
          soft: "rgb(var(--c-accent) / .16)",
        },
        "on-accent": c("--c-on-accent"),
        ok: c("--c-ok"),
        danger: c("--c-danger"),
        sage: c("--c-accent"),
        eucalyptus: c("--c-ok"),
        onyx: c("--c-surface"),
        charcoal: c("--c-raised"),
        graphite: c("--c-overlay"),
        text: {
          primary: c("--c-text"),
          secondary: c("--c-text-2"),
          muted: c("--c-text-3"),
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        mono: ["var(--font-mono)"],
      },
      borderRadius: {
        none: "0",
        sm: r(1),
        DEFAULT: r(1),
        md: r(2),
        lg: r(2),
        xl: r(3),
        "2xl": r(4),
        "3xl": r(5),
        full: "9999px",
      },
      boxShadow: { pop: "var(--shadow-pop)" },
    },
  },
  plugins: [],
};

export default config;
