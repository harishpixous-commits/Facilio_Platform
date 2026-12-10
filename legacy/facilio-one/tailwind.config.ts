import type { Config } from "tailwindcss";

/**
 * Facilio One design tokens.
 * Calm, premium operations palette from the product brief:
 * deep ink, warm off-white surfaces, green action colour, orange for attention.
 * Status colours are non-decorative: they map 1:1 to inventory lifecycle /
 * availability states and are always paired with a text label + icon in the UI
 * (never colour-only) to satisfy WCAG 2.2 AA.
 */
const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/**/*.{ts,tsx,js,jsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.25rem",
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        ink: {
          DEFAULT: "#17221e",
          soft: "#28352f",
        },
        muted: "#65716c",
        paper: "#f7f8f3",
        card: "#ffffff",
        line: "#dfe6dc",
        green: {
          DEFAULT: "#1d6b4f",
          soft: "#2c8a68",
          ink: "#12463434",
        },
        mint: "#d9f2df",
        orange: {
          DEFAULT: "#ed8258",
          soft: "#f4a17e",
        },
        navy: "#1e3442",
        // Semantic status palette (lifecycle + availability)
        status: {
          draft: "#94a3b8",
          available: "#1d6b4f",
          partial: "#c98a1a",
          full: "#475569",
          held: "#ed8258",
          reserved: "#7c5cbf",
          blocked: "#c0392b",
          maintenance: "#8a6d3b",
          decommissioned: "#6b7280",
        },
      },
      borderRadius: {
        xl: "0.9rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        card: "0 8px 24px rgba(24,58,43,0.06)",
        float: "0 18px 45px rgba(24,58,43,0.10)",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.18s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
