import { reservarConsultaGeoapifyCompartida } from "@/lib/admin-api-limite";

export async function reservarConsultaGeoapify(agenteId) {
  return reservarConsultaGeoapifyCompartida("agente", agenteId);
}
