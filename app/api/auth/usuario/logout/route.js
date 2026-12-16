import { NextResponse } from "next/server";

import {
  validarPostUsuario,
  responderUsuario
} from "@/lib/http-usuario";

import {
  obtenerSecretoSesion
} from "@/lib/auth";

import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS,
  revocarSesionUsuario
} from "@/lib/auth-usuario";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  const rechazo = validarPostUsuario(request);

  if (rechazo) {
    return rechazo;
  }

  try {
    const token = request.cookies.get(
      USUARIO_COOKIE_NAME
    )?.value;

    if (token) {
      obtenerSecretoSesion();

      await revocarSesionUsuario(token);
    }

    const base = responderUsuario(200);

    const respuesta = new NextResponse(
      base.body,
      {
        status: base.status,
        headers: base.headers
      }
    );

    respuesta.cookies.set(
      USUARIO_COOKIE_NAME,
      "",
      {
        ...USUARIO_COOKIE_OPTIONS,
        maxAge: 0
      }
    );

    return respuesta;
  } catch {
    console.error(
      "logout_usuario: solicitud_fallida"
    );

    return responderUsuario(503);
  }
}
