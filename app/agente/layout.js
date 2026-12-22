import MarcoPanel from "@/components/panel/MarcoPanel";
import { datosMarco } from "@/lib/panel/marco";

export default async function AgenteLayout({ children }) {
  const { usuario, plegado } = await datosMarco();
  return <MarcoPanel espacio="agente" usuario={usuario} plegado={plegado}>{children}</MarcoPanel>;
}
