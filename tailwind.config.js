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
        // Indigo: color principal (botones, enlaces, lo activo).
        // 900 y 950 son grises casi negros para titulos y la barra
        // inferior. El dorado (gold) queda para avance y acentos.
        brand: {
          50: "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          300: "#a5b4fc",
          400: "#818cf8",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
          900: "#1e293b",
          950: "#0f172a"
        },
        // Fondo de los paneles: gris azulado para que las tarjetas
        // blancas resalten junto al menu lateral oscuro.
        lienzo: "#eef1f6",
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
        xl: "0.75rem",
        "2xl": "1rem",
        "3xl": "1.25rem"
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,23,42,.04)",
        tarjeta: "0 1px 2px rgba(15,23,42,.06), 0 1px 3px rgba(15,23,42,.04)",
        lift: "0 8px 24px rgba(15,23,42,.10)"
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
  plugins: [require("@tailwindcss/forms"), require("tailwindcss-animate")]
};
