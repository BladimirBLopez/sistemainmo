import { NextResponse } from "next/server";

import {
  validarPostUsuario,
  responderUsuario
} from "@/lib/http-usuario";

import {
  adminCentralHabilitado
} from "@/lib/activacion-usuario";

import {
  cerrarAccesosComerciales,
  eliminarCookiesComerciales
} from "@/lib/auth-portal";

export const runtime = "nodejs";

export async function POST(request) {
  const central = adminCentralHabilitado();

  if (central) {
    const rechazo = validarPostUsuario(request);
    if (rechazo) return rechazo;
  }

  const responder = (datos, status) =>
    NextResponse.json(datos, {
      status,
      headers: { "Cache-Control": "no-store" }
    });

  if (
    !central &&
    request.headers.get("origin") !==
    new URL(request.url).origin
  ) {
    return responder(
      { error: "Origen no permitido" },
      403
    );
  }

  try {
    const sesiones = await cerrarAccesosComerciales(
      request.cookies,
      central ? "integral" : "admin"
    );

    const base = central ? responderUsuario(200) : null;

    const respuesta = base
      ? new NextResponse(base.body, {
          status: base.status,
          headers: base.headers
        })
      : responder({ ok: true }, 200);

    eliminarCookiesComerciales(respuesta, sesiones);

    return respuesta;

  } catch (error) {
    console.error("logout admin:", error?.code);

    if (central) return responderUsuario(503);

    return responder(
      { error: "No se pudo cerrar la sesion" },
      503
    );
  }
}
