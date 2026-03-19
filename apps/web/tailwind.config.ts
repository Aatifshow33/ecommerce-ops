import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        sidebar: {
          bg: "#0f1117",
          border: "#1e2130",
          text: "#8b8fa8",
          "text-active": "#e2e4f0",
          active: "#1a1e2e",
          hover: "#161928",
        },
        surface: {
          DEFAULT: "#141720",
          raised: "#1a1e2e",
          border: "#1e2130",
        },
      },
      fontFamily: {
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
