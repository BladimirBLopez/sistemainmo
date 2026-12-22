import MarcoPanel from "@/components/panel/MarcoPanel";

// Barra del navegador del celular en el azul del encabezado.
export const viewport = { themeColor: "#0c1728" };

export default function AgenteLayout({ children }) {
  return <MarcoPanel espacio="agente">{children}</MarcoPanel>;
}
