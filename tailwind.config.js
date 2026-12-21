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
        // Azul tinta (texto, menu, botones). La marca dorada
        // queda solo para la accion principal.
        brand: {
          50: "#f1f4f9",
          100: "#e2e8f1",
          200: "#c5d1e2",
          300: "#98abc8",
          400: "#6580a7",
          500: "#405d88",
          600: "#2a4570",
          700: "#1f375c",
          800: "#182c4a",
          900: "#12223a",
          950: "#0c1728"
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
        display: ["var(--font-sans)", ...defaultTheme.fontFamily.sans]
      },
      // Hojas con filete fino: esquinas contenidas y sombras
      // casi nulas (la jerarquia la dan las lineas, no la sombra).
      borderRadius: {
        xl: "0.625rem",
        "2xl": "0.75rem",
        "3xl": "0.875rem"
      },
      boxShadow: {
        soft: "0 1px 0 rgba(18,34,58,.04)",
        lift: "0 6px 20px rgba(18,34,58,.08)"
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
