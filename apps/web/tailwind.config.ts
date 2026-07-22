import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        base: "#0B0E14",
        card: "#141A25",
        elevated: "#1A2130",
        border: {
          DEFAULT: "#222A38",
          strong: "#2C3648",
        },
        ink: {
          DEFAULT: "#E7EAF2",
          muted: "#96A0B3",
          faint: "#5E6879",
        },
        amber: {
          DEFAULT: "#EAB24C",
          soft: "#F3C46A",
        },
        mint: "#5FB98A",
        rust: "#DA6A55",
        info: "#5B8DEF",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jbmono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        card: "14px",
        control: "10px",
      },
      maxWidth: {
        content: "1280px",
      },
      width: {
        sidebar: "242px",
      },
      boxShadow: {
        glow: "0 0 80px rgba(234, 178, 76, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
