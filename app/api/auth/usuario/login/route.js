import {
  cookiesComerciales,
  eliminarCookiesComerciales
} from "@/lib/auth-portal";
import { NextResponse } from "next/server";

import {
  authUsuarioHabilitado
} from "@/lib/activacion-usuario";

import {
  leerPostJsonUsuario,
  responderUsuario
} from "@/lib/http-usuario";

import {
  procesarLoginUsuario
} from "@/lib/acceso-usuario";

import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS
} from "@/lib/auth-usuario";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  try {
    if (!authUsuarioHabilitado()) {
      return responderUsuario(503);
    }

    const lectura = await leerPostJsonUsuario(
      request
    );

    if (lectura.respuesta) {
      return lectura.respuesta;
    }

    const resultado = await procesarLoginUsuario(
      request,
      lectura.datos
    );

    switch (resultado.estado) {
      case "credenciales_invalidas":
        return responderUsuario(401);

      case "limite_ip":
      case "limite_email":
        return responderUsuario(429);

      case "autorizado":
        break;

      default:
        return responderUsuario(503);
    }

    if (
      typeof resultado.token !== "string" ||
      !resultado.token
    ) {
      return responderUsuario(503);
    }

    const base = responderUsuario(200);

    const respuesta = new NextResponse(
      base.body,
      {
        status: base.status,
        headers: base.headers
      }
    );


    eliminarCookiesComerciales(respuesta, cookiesComerciales());

    respuesta.cookies.set(
      USUARIO_COOKIE_NAME,
      resultado.token,
      USUARIO_COOKIE_OPTIONS
    );

    return respuesta;
  } catch {
    console.error(
      "login_usuario: solicitud_fallida"
    );

    return responderUsuario(503);
  }
}
