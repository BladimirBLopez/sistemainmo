import { EMPRESA } from "@/lib/empresa";
// Permite instalar el sistema como app en el celular (icono en la
// pantalla de inicio, abre a pantalla completa).
export default function manifest() {
  return {
    name: EMPRESA.nombre,
    short_name: EMPRESA.nombre,
    description: "Constructora y bienes raíces en Bolivia.",
    id: "/",
    // /acceso lleva a cada persona a su espacio (o a Entrar si no tiene sesion).
    start_url: "/acceso",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "es-BO",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
