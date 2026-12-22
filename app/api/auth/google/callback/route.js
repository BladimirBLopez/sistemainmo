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
  iniciarSesionUsuario,
  hashSesionAnterior,
  leerTokenUsuario
} from "@/lib/auth-usuario";
import {
  DESTINOS_GOOGLE,
  GOOGLE_OAUTH_ORIGEN,
  origenGoogleValido,
  leerRetornoGoogle,
  verificarIdentidadGoogle,
  limpiarCookieGoogle
} from "@/lib/oauth-google";
import { obtenerClaveIpUsuario } from "@/lib/login-ip";
import { hashDispositivoDe } from "@/lib/dispositivo-confiable";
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
  trabaja: "/trabaja?error=",
  invertir: "/invertir?error=",
  vincular: "/acceso?seleccionar=1&vinculacion=error&error="
};

// Estado de la cuenta -> codigo de error que ve el usuario
// (los mensajes estan en lib/errores-acceso.js).
const ERROR_POR_ESTADO = {
  requiere_verificacion: "verificacion",
  requiere_nombre: "nombre",
  requiere_vinculacion: "vincular",
  sin_acceso: "sinacceso"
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
      console.warn("google_callback: origen_invalido");
      return volver("google");
    }

    const retorno = leerRetornoGoogle(request);

    if (!retorno) {
      // Cookie de Google vencida (mas de unos minutos) o
      // ingreso iniciado en otra pestana.
      console.warn("google_callback: retorno_invalido");
      return volver("google");
    }

    modo = retorno.modo;

    if (retorno.cancelado) {
      return volver("cancelado", modo);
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
      console.warn("google_callback: identidad_invalida", modo);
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

    const destino = Object.hasOwn(DESTINOS_GOOGLE, modo) ? DESTINOS_GOOGLE[modo] : null;

    if (modo !== "usuario" && !destino) {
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
      return volver(
        ERROR_POR_ESTADO[acceso.estado] ?? "google",
        modo
      );
    }

    const { token, vinculados } = await iniciarSesionUsuario(
      acceso.usuarioId,
      acceso.sessionVersion,
      await hashSesionAnterior(request.cookies),
      hashDispositivoDe(request.cookies)
    );

    // Si al entrar se conecto a fichas ya existentes (cliente,
    // asesor, inversionista), Mi cuenta muestra un aviso.
    return entrar(
      token,
      destino ? destino
        : vinculados > 0 ? "/acceso?bienvenida=1"
        : "/acceso"
    );
  } catch (error) {
    console.error(
      "google_callback:",
      modo,
      error?.code ?? error?.name ?? "error"
    );

    return volver("google", modo);
  }
}
