import { Geist } from "next/font/google";
import { Toaster } from "sonner";
import RegistrarApp from "@/components/RegistrarApp";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

// Geist: la letra de Vercel, pensada para interfaces (SaaS).
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap"
});

export const metadata = {
  title: {
    default: "BOLIVIA MARKET | Constructora y Bienes Raíces",
    template: "%s | BOLIVIA MARKET"
  },
  description: "Bolivia Market, constructora y bienes raíces. Venta, alquiler y anticrético de propiedades en Bolivia.",
  applicationName: "Bolivia Market",
  appleWebApp: { capable: true, title: "Bolivia Market", statusBarStyle: "default" }
};

// viewportFit "cover": la app usa toda la pantalla y cada barra deja
// el espacio de la camara y de la barra de gestos (safe-area).
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff"
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body className={`${geist.variable} font-sans`}>
        {children}
        <Toaster position="top-right" richColors closeButton />
        <RegistrarApp />
      </body>
    </html>
  );
}
