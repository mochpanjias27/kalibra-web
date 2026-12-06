import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        ink: { DEFAULT: "#141414", soft: "#3b3b3b", mute: "#6f6f6f", faint: "#a3a3a3" },
        paper: { DEFAULT: "#fafaf9", line: "#e9e8e4", card: "#ffffff" },
        leaf: { 50: "#f1f6ec", 100: "#e1edd5", 300: "#a9c98c", 500: "#6c9a43", 600: "#57803a", 700: "#3f5f2a" },
        amber: { 50: "#fdf3e7", 300: "#f6c48a", 400: "#f1a75a", 500: "#e8893a" },
        blush: { 100: "#efe1db", 300: "#d9b8ab", 500: "#b98d7e" },
      },
      borderRadius: { "4xl": "2rem" },
      boxShadow: {
        soft: "0 1px 2px rgba(20,20,20,.04), 0 8px 24px -8px rgba(20,20,20,.10)",
        glass: "inset 0 1px 0 rgba(255,255,255,.55), 0 10px 30px -10px rgba(20,20,20,.25)",
      },
    },
  },
  plugins: [],
};
export default config;
