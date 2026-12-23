import { redirect } from "next/navigation";
import MarcoPanel from "@/components/panel/MarcoPanel";
import { datosMarco } from "@/lib/panel/marco";

// Barra del celular del mismo azul oscuro que el encabezado del panel.
export const viewport = { themeColor: "#0f172a" };

export default async function AdminLayout({ children }) {
  const { usuario, plegado } = await datosMarco();
  // Contraseña provisoria: primero la cambia.
  if (usuario?.debeCambiarClave) redirect("/acceso/clave");
  return <MarcoPanel espacio="admin" usuario={usuario} plegado={plegado}>{children}</MarcoPanel>;
}
