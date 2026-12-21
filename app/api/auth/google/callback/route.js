import { NextResponse } from "next/server";
import { sqlAuth as sql } from "@/lib/db";
import {
  identificarUsuarioGoogle,
  registrarUsuarioGoogle,
  vincularUsuarioGoogle
} from "@/lib/identidad-google";
import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS,
  crearSesionUsuario,
  hashSesionAnterior,
  leerTokenUsuario
} from "@/lib/auth-usuario";
import {
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  leerRetornoGoogle,
  verificarIdentidadGoogle,
  limpiarCookieGoogle
} from "@/lib/oauth-google";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/limites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function finalizar(respuesta) {
  respuesta.headers.set("Cache-Control", "no-store");
  respuesta.headers.set("Referrer-Policy", "no-referrer");

  return limpiarCookieGoogle(respuesta);
}

const RETORNO_ERROR = {
  usuario: "/acceso?error=",
  publicar: "/publicar?error=",
  vincular: "/acceso?seleccionar=1&vinculacion=error&error="
};

function volver(codigo, modo = "usuario") {
  return finalizar(
    NextResponse.redirect(
      new URL(
        (RETORNO_ERROR[modo] ?? RETORNO_ERROR.usuario) + codigo,
        GOOGLE_OAUTH_ORIGEN
      )
    )
  );
}

function entrar(token, ruta = "/acceso") {
  const respuesta = NextResponse.redirect(
    new URL(ruta, GOOGLE_OAUTH_ORIGEN)
  );

  respuesta.cookies.set(
    USUARIO_COOKIE_NAME,
    token,
    USUARIO_COOKIE_OPTIONS
  );

  return finalizar(respuesta);
}

export async function GET(request) {
  let modo = "usuario";

  try {
    if (!origenGoogleValido(request)) {
      return volver("google");
    }

    const retorno = leerRetornoGoogle(request);

    if (!retorno) {
      return volver("google");
    }

    modo = retorno.modo;

    if (retorno.cancelado) {
      return volver("google", modo);
    }

    const clave = obtenerClaveIpUsuario(
      request,
      "google_callback_ip"
    );

    if (!(await reservarIntentoUsuario(clave, 20))) {
      return volver("intentos", modo);
    }

    let sesionVinculacion = null;

    if (modo === "vincular") {
      sesionVinculacion = await leerTokenUsuario(
        request.cookies.get(USUARIO_COOKIE_NAME)?.value
      );

      if (
        !sesionVinculacion ||
        sesionVinculacion.hash !== retorno.vinculacion
      ) return volver("sinacceso", modo);
    }

    const identidad = await verificarIdentidadGoogle(
      request
    );

    if (!identidad || identidad.modo !== modo) {
      return volver("google", modo);
    }

    // Agregar Google a una cuenta con contrasena.
    if (modo === "vincular") {
      if (!(await vincularUsuarioGoogle(
        identidad, sesionVinculacion
      ))) return volver("sinacceso", modo);

      return finalizar(
        NextResponse.redirect(
          new URL(
            "/acceso?seleccionar=1&vinculacion=ok",
            GOOGLE_OAUTH_ORIGEN
          )
        )
      );
    }

    if (modo !== "usuario" && modo !== "publicar") {
      return volver("sinacceso");
    }

    // Entrar (o crear la cuenta) con Google. Al crear la
    // sesion, la cuenta se vincula a sus fichas por correo.
    let acceso = await identificarUsuarioGoogle(identidad);

    if (acceso.estado === "nueva") {
      acceso = await registrarUsuarioGoogle(identidad);
    }

    if (
      !["autorizada", "registrada"].includes(acceso.estado)
    ) {
      return volver("sinacceso", modo);
    }

    return entrar(await crearSesionUsuario(
      acceso.usuarioId,
      acceso.sessionVersion,
      await hashSesionAnterior(request.cookies)
    ), modo === "publicar" ? "/publicar" : "/acceso");
  } catch {
    return volver("google", modo);
  }
}
