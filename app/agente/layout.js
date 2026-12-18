import { cookies } from "next/headers";
import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import PanelShellAgente from "@/components/agente/PanelShellAgente";

export default async function AgenteLayout({ children }) {
  const almacen = await cookies();

  const accesoCentral =
    destinoAccesoComercial(almacen, "agente") ===
    "/acceso?seleccionar=1";

  return (
    <PanelShellAgente accesoCentral={accesoCentral}>
      {children}
    </PanelShellAgente>
  );
}
