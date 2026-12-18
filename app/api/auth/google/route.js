import {
  consultarVinculacionGoogle
} from "@/lib/identidad-google";
import {
  USUARIO_COOKIE_NAME,
  leerTokenUsuario,
  verificarSesionUsuario
} from "@/lib/auth-usuario";
import {
  autenticarUsuarioPassword
} from "@/lib/login-usuario";
import {
  obtenerClaveIntentoUsuario
} from "@/lib/login-ip";
import {
  leerJsonLimitado
} from "@/lib/http-json";
import { NextResponse } from "next/server";
import {
  authUsuarioHabilitado
} from "@/lib/activacion-usuario";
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

function volver(codigo, modo = "agente") {
  const respuesta = NextResponse.redirect(
    new URL(
      (modo === "usuario" ? "/acceso" : "/agente/login")
        + "?error=" + codigo,
      GOOGLE_OAUTH_ORIGEN
    )
  );

  respuesta.headers.set("Cache-Control", "no-store");
  respuesta.headers.set("Referrer-Policy", "no-referrer");

  return respuesta;
}

export async function GET(request) {
  let modo = "agente";

  try {
    if (!origenGoogleValido(request)) {
      return volver("google");
    }

    const url = new URL(request.url);

    const modos = url.searchParams.getAll("modo");

    if (
      modos.length > 1 ||
      (modos.length === 1 &&
        !["agente", "usuario"].includes(modos[0]))
    ) {
      return volver("sinacceso");
    }

    modo = modos[0] ?? "agente";

    if (
      modo === "usuario" &&
      !authUsuarioHabilitado()
    ) {
      return volver("sinacceso", modo);
    }

    const clave = obtenerClaveIpUsuario(
      request,
      "google_inicio_ip"
    );

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return volver("intentos", modo);
    }

    const flujo = prepararGoogleOAuth(
      request,
      modo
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
    return volver("google", modo);
  }
}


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
      return responder(503);
    }

    if (
      !origenGoogleValido(request) ||
      request.headers.get("origin") !== GOOGLE_OAUTH_ORIGEN
    ) return responder(403);

    if (!/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") || ""
    )) return responder(415);

    const claveIp = obtenerClaveIpUsuario(
      request, "google_vinculacion_ip"
    );

    if (!(await reservarIntentoUsuario(claveIp, 20))) {
      return responder(429);
    }

    const token = request.cookies.get(
      USUARIO_COOKIE_NAME
    )?.value;

    if (!token) return responder(401);

    const sesion = await leerTokenUsuario(token);
    const usuario = await verificarSesionUsuario(token);

    if (!sesion || !usuario) return responder(401);

    const claveUsuario = obtenerClaveIntentoUsuario(
      "google_vinculacion_usuario",
      usuario.id
    );

    if (!(await reservarIntentoUsuario(claveUsuario, 5))) {
      return responder(429);
    }

    const lectura = await leerJsonLimitado(request, 4096);

    if (!lectura.ok) return responder(lectura.status);

    const datos = lectura.datos;

    if (
      !datos ||
      typeof datos !== "object" ||
      Array.isArray(datos) ||
      typeof datos.password !== "string"
    ) return responder(400);

    const autenticada = await autenticarUsuarioPassword({
      email: usuario.email,
      password: datos.password
    });

    if (
      !autenticada ||
      autenticada.usuarioId !== sesion.id ||
      autenticada.sessionVersion !== sesion.version
    ) return responder(401);

    const vinculacion = await consultarVinculacionGoogle(sesion);

    if (!vinculacion.disponible) {
      return responder(403);
    }

    const flujo = prepararGoogleOAuth(
      request, "vincular", sesion.hash
    );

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
    return responder(503);
  }
}
