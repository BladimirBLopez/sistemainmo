import { NextResponse } from "next/server";
import {
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_OPTIONS,
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  prepararGoogleOAuth
} from "@/lib/oauth-google";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/login-limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function volver(codigo) {
  const respuesta = NextResponse.redirect(
    new URL(
      "/agente/login?error=" + codigo,
      GOOGLE_OAUTH_ORIGEN
    )
  );

  respuesta.headers.set("Cache-Control", "no-store");
  respuesta.headers.set("Referrer-Policy", "no-referrer");

  return respuesta;
}

export async function GET(request) {
  try {
    if (!origenGoogleValido(request)) {
      return volver("google");
    }

    const url = new URL(request.url);

    // El acceso central permanece deshabilitado.
    // La ruta existente conserva el modo agente.

    if (
      url.searchParams.getAll("modo").length > 1 ||
      (
        url.searchParams.has("modo") &&
        url.searchParams.get("modo") !== "agente"
      )
    ) {
      return volver("sinacceso");
    }

    const clave = obtenerClaveIpUsuario(
      request,
      "google_inicio_ip"
    );

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return volver("intentos");
    }

    const flujo = prepararGoogleOAuth(
      request,
      "agente"
    );

    const respuesta = NextResponse.redirect(
      flujo.destino
    );

    respuesta.cookies.set(
      GOOGLE_OAUTH_COOKIE,
      flujo.cookie,
      GOOGLE_OAUTH_COOKIE_OPTIONS
    );

    respuesta.headers.set("Cache-Control", "no-store");
    respuesta.headers.set("Referrer-Policy", "no-referrer");

    return respuesta;

  } catch {
    return volver("google");
  }
}
