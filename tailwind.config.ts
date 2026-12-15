import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#060b16",
          900: "#0a1222",
          850: "#0e192c",
          800: "#132138",
          700: "#1c304d",
          600: "#2a4263",
        },
        cream: {
          50: "#fdfaf2",
          100: "#f8f1df",
          200: "#efe3c8",
          300: "#e2d1ae",
        },
        gold: {
          300: "#f0d68a",
          400: "#e4c065",
          500: "#d4af37",
          600: "#b48f22",
        },
      },
      fontFamily: {
        display: ["Georgia", "Cambria", "Times New Roman", "serif"],
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
      },
      boxShadow: {
        board: "0 30px 90px -20px rgba(0,0,0,.75), 0 0 0 1px rgba(212,175,55,.22)",
        tile: "inset 0 0 0 1px rgba(15,23,42,.16)",
        panel: "0 18px 45px -22px rgba(0,0,0,.8)",
      },
      keyframes: {
        "pulse-ring": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(212,175,55,.55)" },
          "50%": { boxShadow: "0 0 0 6px rgba(212,175,55,0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 2.2s ease-out infinite",
        shimmer: "shimmer 2.4s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
