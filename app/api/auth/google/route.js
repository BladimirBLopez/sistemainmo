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
  GOOGLE_OAUTH_COOKIE,
  GOOGLE_OAUTH_COOKIE_OPTIONS,
  DESTINOS_GOOGLE,
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  prepararGoogleOAuth
} from "@/lib/oauth-google";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/limites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function volver(codigo) {
  const respuesta = NextResponse.redirect(
    new URL("/acceso?error=" + codigo, GOOGLE_OAUTH_ORIGEN)
  );

  respuesta.headers.set("Cache-Control", "no-store");
  respuesta.headers.set("Referrer-Policy", "no-referrer");

  return respuesta;
}

// Inicia "Continuar con Google" desde /acceso o desde una
// pagina publica (?destino=publicar | trabaja | invertir).
export async function GET(request) {
  try {
    if (!origenGoogleValido(request)) {
      return volver("google");
    }

    const clave = obtenerClaveIpUsuario(
      request,
      "google_inicio_ip"
    );

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return volver("intentos");
    }

    const destino = new URL(request.url).searchParams.get("destino");

    const flujo = prepararGoogleOAuth(
      request,
      Object.hasOwn(DESTINOS_GOOGLE, destino) ? destino : "usuario"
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
