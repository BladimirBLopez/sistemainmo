import {
  AGENTE_COOKIE_NAME,
  verificarSesionAgente
} from "@/lib/auth-agente";
import { sql } from "@/lib/db";

export async function obtenerAgenteActivo(token) {
  const sesion = await verificarSesionAgente(token);

  if (!sesion) return null;

  const [agente] = await sql`
    SELECT id, session_version
    FROM public.agentes
    WHERE id = ${sesion.id}
      AND estado = 'activo'
    LIMIT 1
  `;

  return agente && String(agente.session_version) === sesion.sessionVersion
    ? { id: String(agente.id) }
    : null;
}

export async function obtenerAgenteDeRequest(request) {
  const token = request.cookies.get(
    AGENTE_COOKIE_NAME
  )?.value;

  return obtenerAgenteActivo(token);
}

export async function agenteTienePropiedad(agenteId, propiedadId) {
  const [asignacion] = await sql`
    SELECT 1
    FROM public.agente_propiedades
    WHERE agente_id = ${agenteId}
      AND propiedad_id = ${propiedadId}
    LIMIT 1
  `;

  return Boolean(asignacion);
}

export async function agenteTieneCliente(agenteId, clienteId) {
  const [asignacion] = await sql`
    SELECT 1
    FROM public.agente_clientes
    WHERE agente_id = ${agenteId}
      AND cliente_id = ${clienteId}
    LIMIT 1
  `;

  return Boolean(asignacion);
}
