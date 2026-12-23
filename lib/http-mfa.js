import "server-only";

import { NextResponse } from "next/server";
import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS,
  verificarSesionUsuario
} from "@/lib/auth-usuario";
import { leerJsonLimitado } from "@/lib/http-json";
import {
  DISPOSITIVO_COOKIE,
  DISPOSITIVO_COOKIE_OPTIONS,
  recordarDispositivo
} from "@/lib/dispositivo-confiable";

// Lo común de las rutas de verificación (huella y códigos):
// mismo origen, JSON, sesión vigente y, al confirmar, la cookie
// de sesión nueva y "recordar este equipo 30 días".

export function responderMfa(status, datos) {
  return NextResponse.json(datos, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    }
  });
}

// { token, datos } o { respuesta } con el error listo.
export async function leerSolicitudMfa(request, limite = 65536) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return { respuesta: responderMfa(403, { error: "Origen no permitido" }) };
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return { respuesta: responderMfa(415, { error: "Se requiere JSON" }) };
  }

  const token = request.cookies.get(USUARIO_COOKIE_NAME)?.value;

  if (!token || !await verificarSesionUsuario(token)) {
    return { respuesta: responderMfa(401, { error: "Sesion no autorizada" }) };
  }

  const lectura = await leerJsonLimitado(request, limite);

  if (!lectura.ok) {
    return { respuesta: responderMfa(lectura.status, { error: "Solicitud incorrecta" }) };
  }

  const datos = lectura.datos;

  if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
    return { respuesta: responderMfa(400, { error: "Solicitud incorrecta" }) };
  }

  return { token, datos };
}

// Guarda la sesión ya verificada y, si se pidió, recuerda este
// navegador por 30 días.
export async function ponerSesionVerificada(salida, nuevoToken, recordar) {
  salida.cookies.set(USUARIO_COOKIE_NAME, nuevoToken, USUARIO_COOKIE_OPTIONS);

  if (recordar === true) {
    const dispositivo = await recordarDispositivo(nuevoToken);
    if (dispositivo) {
      salida.cookies.set(DISPOSITIVO_COOKIE, dispositivo, DISPOSITIVO_COOKIE_OPTIONS);
    }
  }

  return salida;
}
