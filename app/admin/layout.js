import MarcoPanel from "@/components/panel/MarcoPanel";
import { datosMarco } from "@/lib/panel/marco";

export default async function AdminLayout({ children }) {
  const { usuario, plegado } = await datosMarco();
  return <MarcoPanel espacio="admin" usuario={usuario} plegado={plegado}>{children}</MarcoPanel>;
}
