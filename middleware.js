import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { adminCentralHabilitado } from "@/lib/activacion-usuario";

import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";

import {
  obtenerAgenteDeRequest
} from "@/lib/autorizacion-agente";

export async function middleware(request) {
  const ruta = request.nextUrl.pathname;

  if (
    ruta === "/admin/login" ||
    ruta === "/agente/login" ||
    ruta === "/api/agente/login" ||
    ruta === "/api/agente/logout"
  ) {
    return NextResponse.next();
  }

  if (ruta.startsWith("/admin") || ruta.startsWith("/api/admin/")) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const tokenCentral = request.cookies.get(
      USUARIO_COOKIE_NAME
    )?.value ?? null;

    const autorizado = await verificarSesion(
      token, tokenCentral
    );
    if (autorizado) return NextResponse.next();

    if (ruta.startsWith("/api/admin/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL(
      adminCentralHabilitado()
        ? "/acceso?seleccionar=1"
        : "/admin/login",
      request.url
    ));
  }

  if (ruta.startsWith("/agente") || ruta.startsWith("/api/agente/")) {
    const valido = await obtenerAgenteDeRequest(request);
    if (valido) return NextResponse.next();

    if (ruta.startsWith("/api/agente/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL(
      destinoAccesoComercial(request.cookies, "agente"),
      request.url
    ));
  }

  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  matcher: ["/admin/:path*", "/api/admin/:path*", "/agente/:path*", "/api/agente/:path*"]
};
