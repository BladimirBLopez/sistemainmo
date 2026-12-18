import { NextResponse } from "next/server";

import {
  validarPostUsuario,
  responderUsuario
} from "@/lib/http-usuario";

import {
  cerrarAccesosComerciales,
  eliminarCookiesComerciales
} from "@/lib/auth-portal";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  const rechazo = validarPostUsuario(request);

  if (rechazo) return rechazo;

  try {
    const sesiones = await cerrarAccesosComerciales(
      request.cookies
    );

    const base = responderUsuario(200);

    const respuesta = new NextResponse(
      base.body,
      {
        status: base.status,
        headers: base.headers
      }
    );

    eliminarCookiesComerciales(respuesta, sesiones);

    return respuesta;
  } catch {
    console.error("logout_usuario: solicitud_fallida");

    return responderUsuario(503);
  }
}
