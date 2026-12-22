import MarcoPanel from "@/components/panel/MarcoPanel";

// Barra del navegador del celular en el azul del encabezado.
export const viewport = { themeColor: "#0c1728" };

export default function AdminLayout({ children }) {
  return <MarcoPanel espacio="admin">{children}</MarcoPanel>;
}
