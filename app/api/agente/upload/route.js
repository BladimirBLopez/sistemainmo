import {
  agenteTienePropiedad,
  obtenerAgenteDeRequest
} from "@/lib/autorizacion-agente";
import { procesarSubidaFoto } from "@/lib/fotos/subida";

export const runtime = "nodejs";

export function POST(request) {
  return procesarSubidaFoto(request, {
    identificar: obtenerAgenteDeRequest,
    puedeSubir: (agente, propiedadId) =>
      agenteTienePropiedad(agente.id, propiedadId)
  });
}
