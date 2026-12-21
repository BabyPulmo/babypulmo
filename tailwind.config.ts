import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        bangla: ["var(--font-bengali)", "Noto Sans Bengali", "sans-serif"],
        sans: ["var(--font-hanken)", "Hanken Grotesk", "system-ui", "sans-serif"]
      },
      colors: {
        pulmo: {
          // canonical brand tokens (see design.md §1); darkened to meet WCAG AA 4.5:1
          blue: "#1A6AD4",
          green: "#1B7F45",
          gold: "#F2C94C",
          medium: "#1559B0",
          deep: "#1F3937",
          surface: "#F5F7FA",
          // legacy aliases for backward-compatible classes
          50: "#F5F7FA",
          500: "#1A6AD4",
          900: "#1F3937"
        }
      }
    }
  },
  plugins: []
};

export default config;
