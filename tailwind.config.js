const defaultTheme = require("tailwindcss/defaultTheme");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx,mdx}",
    "./components/**/*.{js,jsx,ts,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f1f0ff",
          100: "#e4e2ff",
          200: "#cdc9ff",
          300: "#aaa3ff",
          400: "#8378ff",
          500: "#6a58ff",
          600: "#4a3aff",
          700: "#3d2de0",
          800: "#3224b5",
          900: "#241b80",
          950: "#150f4d"
        },
        gold: {
          50: "#fbf8ee",
          100: "#f5edd0",
          200: "#ecdba3",
          300: "#e1c36f",
          400: "#d6aa45",
          500: "#c8923a",
          600: "#b0742f",
          700: "#8e5829"
        }
      },
      fontFamily: {
        sans: ["var(--font-sans)", ...defaultTheme.fontFamily.sans],
        display: ["var(--font-display)", ...defaultTheme.fontFamily.sans]
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,23,42,.03), 0 2px 12px rgba(15,23,42,.04)",
        lift: "0 12px 32px rgba(15,23,42,.10)"
      },
      keyframes: {
        entrada: {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "none" }
        }
      },
      animation: {
        entrada: "entrada .25s ease-out both"
      }
    }
  },
  plugins: [require("@tailwindcss/forms")]
};
