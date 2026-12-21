import { NextResponse } from "next/server";
import { authUsuarioHabilitado } from "@/lib/activacion-usuario";
import { leerJsonLimitado } from "@/lib/http-json";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/login-limite";
import { hashTokenUsuario } from "@/lib/tokens-usuario";
import { consultarInvitacionPendiente } from "@/lib/vinculacion-usuario";
import {
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_OPTIONS,
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  prepararGoogleOAuth
} from "@/lib/oauth-google";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Inicia "Continuar con Google" para aceptar una invitacion.
// El token viaja en el cuerpo (nunca en la URL) y solo su
// hash queda en la cookie firmada del flujo OAuth.
export async function POST(request) {
  const responder = (status, datos = {}) =>
    NextResponse.json(datos, {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer"
      }
    });

  try {
    if (!authUsuarioHabilitado()) {
      return responder(503, { error: "Acceso no disponible" });
    }

    if (
      !origenGoogleValido(request) ||
      request.headers.get("origin") !== GOOGLE_OAUTH_ORIGEN
    ) return responder(403, { error: "Solicitud no permitida" });

    if (!/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") || ""
    )) return responder(415, { error: "Solicitud incorrecta" });

    const clave = obtenerClaveIpUsuario(request, "google_inicio_ip");

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return responder(429, { error: "Demasiados intentos. Espera unos minutos." });
    }

    const lectura = await leerJsonLimitado(request, 1024);

    if (!lectura.ok) {
      return responder(lectura.status, { error: "Solicitud incorrecta" });
    }

    const hash = hashTokenUsuario(lectura.datos?.token);

    if (!hash) {
      return responder(400, { error: "Enlace de invitación inválido" });
    }

    if (!(await consultarInvitacionPendiente(hash))) {
      return responder(404, {
        error: "La invitación venció o ya fue usada. Pide una nueva."
      });
    }

    const flujo = prepararGoogleOAuth(request, "invitacion", hash);

    const respuesta = responder(200, {
      destino: flujo.destino.toString()
    });

    respuesta.cookies.set(
      GOOGLE_OAUTH_COOKIE,
      flujo.cookie,
      GOOGLE_OAUTH_COOKIE_OPTIONS
    );

    return respuesta;
  } catch {
    return responder(503, { error: "Servicio no disponible" });
  }
}
