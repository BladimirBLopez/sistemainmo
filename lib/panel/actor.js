import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { obtenerAgenteDeRequest } from "@/lib/autorizacion-agente";
import { leerJsonLimitado } from "@/lib/http-json";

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

// Lee el cuerpo JSON de un cambio (mismo origen, JSON, tamano
// limitado y objeto). Devuelve { datos } o { respuesta }.
export async function leerCambio(request, limite = 16384) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return { respuesta: error("Origen no permitido", 403) };
  }

  if (!/^application\/json(?:\s*;|$)/i.test(
    request.headers.get("content-type") || ""
  )) {
    return { respuesta: error("Se requiere JSON", 415) };
  }

  const lectura = await leerJsonLimitado(request, limite);

  if (!lectura.ok) {
    return { respuesta: error(lectura.error, lectura.status) };
  }

  const datos = lectura.datos;

  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return { respuesta: error("Datos incorrectos") };
  }

  return { datos };
}
