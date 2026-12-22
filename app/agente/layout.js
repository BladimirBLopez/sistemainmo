import { redirect } from "next/navigation";
import MarcoPanel from "@/components/panel/MarcoPanel";
import { datosMarco } from "@/lib/panel/marco";

export default async function AgenteLayout({ children }) {
  const { usuario, plegado } = await datosMarco();
  // Contraseña provisoria: primero la cambia.
  if (usuario?.debeCambiarClave) redirect("/acceso/clave");
  return <MarcoPanel espacio="agente" usuario={usuario} plegado={plegado}>{children}</MarcoPanel>;
}
