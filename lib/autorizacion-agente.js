import { sql } from "@/lib/db";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import {
  resolverPerfilComercial
} from "@/lib/autorizacion-usuario";

// Agente = cuenta central vinculada a un agente activo.
export async function obtenerAgenteDeCookies(almacen) {
  return resolverPerfilComercial(
    almacen.get(USUARIO_COOKIE_NAME)?.value,
    "agente"
  );
}

export async function obtenerAgenteDeRequest(request) {
  return obtenerAgenteDeCookies(request.cookies);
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
  // Asignado a mano o por una de sus consultas.
  const [fila] = await sql`
    SELECT public.agente_ve_contacto(${agenteId}::bigint, ${clienteId}::bigint) AS ve
  `;

  return fila?.ve === true;
}
