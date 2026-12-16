import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  verificarIdentidadGoogle,
  limpiarCookieGoogle
} from "@/lib/oauth-google";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/login-limite";
import {
  AGENTE_COOKIE_NAME,
  AGENTE_COOKIE_OPTIONS,
  crearSesionAgente
} from "@/lib/auth-agente";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function finalizar(respuesta) {
  respuesta.headers.set("Cache-Control", "no-store");
  respuesta.headers.set("Referrer-Policy", "no-referrer");

  return limpiarCookieGoogle(respuesta);
}

function volver(codigo) {
  return finalizar(
    NextResponse.redirect(
      new URL(
        "/agente/login?error=" + codigo,
        GOOGLE_OAUTH_ORIGEN
      )
    )
  );
}

export async function GET(request) {
  try {
    if (!origenGoogleValido(request)) {
      return volver("google");
    }

    const clave = obtenerClaveIpUsuario(
      request,
      "google_callback_ip"
    );

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return volver("intentos");
    }

    const identidad = await verificarIdentidadGoogle(
      request
    );

    if (!identidad) {
      return volver("google");
    }

    // El modo central se habilitara posteriormente.
    if (identidad.modo !== "agente") {
      return volver("sinacceso");
    }

    // Identificacion exclusiva por Google sub.
    // Nunca vincular automaticamente por correo.

    const [agente] = await sql`
      SELECT
        id::text AS id,
        session_version::text AS session_version
      FROM public.agentes
      WHERE google_sub = ${identidad.sub}
        AND estado = 'activo'
      LIMIT 1
    `;

    if (!agente) {
      return volver("sinacceso");
    }

    const token = await crearSesionAgente(
      agente.id,
      agente.session_version
    );

    const respuesta = NextResponse.redirect(
      new URL("/agente", GOOGLE_OAUTH_ORIGEN)
    );

    respuesta.cookies.set(
      AGENTE_COOKIE_NAME,
      token,
      AGENTE_COOKIE_OPTIONS
    );

    return finalizar(respuesta);

  } catch {
    return volver("google");
  }
}
