import { Archivo } from "next/font/google";
import { Toaster } from "sonner";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

// Una sola familia con anchos: normal para leer, semicondensada
// para titulos y cifras (ver .font-display en globals.css).
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-sans",
  display: "swap"
});

export const metadata = {
  title: {
    default: "BOLIVIA MARKET | Constructora y Bienes Raíces",
    template: "%s | BOLIVIA MARKET"
  },
  description: "Bolivia Market, constructora y bienes raíces. Venta, alquiler y anticrético de propiedades en Bolivia."
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className={`${archivo.variable} font-sans`}>
        {children}
        <Toaster position="top-right" richColors closeButton />
      </body>
    </html>
  );
}
