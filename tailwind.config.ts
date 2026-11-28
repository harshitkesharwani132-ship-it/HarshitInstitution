import type { Config } from "tailwindcss";

/**
 * Design tokens. Components must use these names (bg-canvas, text-brand, border-line, ...)
 * and never raw hex values.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F7F5EF", // warm ivory page background
        surface: "#FFFDF8", // cards, inputs
        ink: "#242923", // charcoal text
        muted: "#6D746D", // secondary text
        line: "#E5E5DA", // soft neutral borders
        brand: {
          DEFAULT: "#234B3B", // deep forest green
          dark: "#193A2E", // hover states
          soft: "#E7EEE8", // soft sage highlights
        },
        brass: "#B68A4A", // small accents only (not for text)
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(36,41,35,0.05), 0 10px 28px -14px rgba(36,41,35,0.14)",
        lift: "0 2px 4px rgba(36,41,35,0.06), 0 22px 40px -18px rgba(35,75,59,0.32)",
      },
    },
  },
  plugins: [],
};

export default config;
