import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#070612",
          raised: "#120F1E",
          overlay: "#1C1830",
          border: "rgba(255,255,255,.1)",
        },
        accent: {
          DEFAULT: "#7A16FF",
          hover: "#9245FF",
          muted: "#4C0FA8",
          soft: "rgba(122,22,255,.22)",
        },
        sage: "#00E5FF",
        eucalyptus: "#00FF9D",
        onyx: "#0D0B18",
        charcoal: "#17131F",
        graphite: "#241E33",
        text: {
          primary: "#F3F1FA",
          secondary: "#938DB0",
          muted: "#6b6587",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
