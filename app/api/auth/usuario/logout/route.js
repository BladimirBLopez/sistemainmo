import { NextResponse } from "next/server";

import {
  validarPostUsuario,
  responderUsuario
} from "@/lib/http-usuario";

import {
  borrarCookieSesion,
  revocarSesionDesdeCookies
} from "@/lib/auth-usuario";

export const runtime = "nodejs";
export const maxDuration = 60;

// Unico cierre de sesion del sistema (admin, agentes,
// clientes e inversionistas).
export async function POST(request) {
  const rechazo = validarPostUsuario(request);

  if (rechazo) return rechazo;

  try {
    await revocarSesionDesdeCookies(request.cookies);

    const base = responderUsuario(200);

    return borrarCookieSesion(
      new NextResponse(base.body, {
        status: base.status,
        headers: base.headers
      })
    );
  } catch {
    console.error("logout_usuario: solicitud_fallida");

    return responderUsuario(503);
  }
}
