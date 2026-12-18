import { authUsuarioHabilitado } from "@/lib/activacion-usuario";
import {
  AGENTE_COOKIE_NAME,
  verificarSesionAgente
} from "@/lib/auth-agente";
import { sql } from "@/lib/db";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import {
  resolverPerfilComercial
} from "@/lib/autorizacion-usuario";

export async function obtenerAgenteActivo(
  token,
  central = undefined
) {
  if (authUsuarioHabilitado() && central !== undefined) {
    return resolverPerfilComercial(central, "agente");
  }

  const sesion = await verificarSesionAgente(token);
  return sesion ? { id: sesion.id } : null;
}

export async function obtenerAgenteDeCookies(almacen) {
  return obtenerAgenteActivo(
    almacen.get(AGENTE_COOKIE_NAME)?.value,
    almacen.get(USUARIO_COOKIE_NAME)?.value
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
  const [asignacion] = await sql`
    SELECT 1
    FROM public.agente_clientes
    WHERE agente_id = ${agenteId}
      AND cliente_id = ${clienteId}
    LIMIT 1
  `;

  return Boolean(asignacion);
}
