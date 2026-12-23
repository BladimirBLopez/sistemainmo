import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { obtenerAgenteDeRequest } from "@/lib/autorizacion-agente";

// Quien hace la solicitud en el panel. La misma logica sirve
// al administrador (ve todo) y al asesor (solo lo suyo):
//   tipo:    "admin" | "agente" (se guarda como creado_por_tipo)
//   alcance: null para el admin, id del asesor para el asesor.
//            En SQL: (alcance IS NULL OR agente_id = alcance)
export async function obtenerActor(request, espacio) {
  if (espacio === "admin") {
    return (await verificarSesion(
      request.cookies.get(COOKIE_NAME)?.value
    ))
      ? { tipo: "admin", alcance: null }
      : null;
  }

  if (espacio === "agente") {
    const agente = await obtenerAgenteDeRequest(request);
    return agente
      ? { tipo: "agente", alcance: String(agente.id) }
      : null;
  }

  throw new Error("Espacio invalido");
}

export function responder(cuerpo, status = 200) {
  return NextResponse.json(cuerpo, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export function error(mensaje, status = 400) {
  return responder({ error: mensaje }, status);
}

// "Lead no encontrado" o, para el asesor, "... o no asignado".
export function noEncontrado(actor, que, asignado = "asignado") {
  return error(
    actor.alcance ? `${que} o no ${asignado}` : que,
    404
  );
}

const ID = /^[1-9]\d{0,18}$/;

export function idValido(...ids) {
  return ids.every(id => typeof id === "string" && ID.test(id));
}

// Convierte un id de la base (bigint) a texto para el JSON.
export const texto = valor => valor == null ? null : String(valor);

// Envuelve los manejadores de una ruta: verifica la sesion del
// espacio y entrega (actor, request, contexto) a cada uno.
export function rutasPanel(espacio, manejadores) {
  const rutas = {};

  for (const [metodo, manejar] of Object.entries(manejadores)) {
    rutas[metodo] = async (request, contexto) => {
      let actor;

      try {
        actor = await obtenerActor(request, espacio);
      } catch {
        return error("No se pudo verificar la sesión", 503);
      }

      if (!actor) return error("No autorizado", 401);

      return manejar(actor, request, contexto);
    };
  }

  return rutas;
}
