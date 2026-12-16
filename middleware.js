import { NextResponse } from "next/server";
import {
  COOKIE_NAME,
  verificarTokenSesion
} from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";

const AGENTE_COOKIE_NAME = "sistemainmo_agente_session";

async function tokenAgenteValido(token) {
  const payload = await verificarTokenSesion(
    token,
    "sistemainmo-agente"
  );

  return payload?.rol === "agente" &&
    typeof payload.agenteId === "string";
}

export async function middleware(request) {
  const ruta = request.nextUrl.pathname;

  if (
    ruta === "/admin/login" ||
    ruta === "/agente/login" ||
    ruta === "/api/agente/login"
  ) {
    return NextResponse.next();
  }

  if (ruta.startsWith("/admin") || ruta.startsWith("/api/admin/")) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const autorizado = await verificarSesion(token);
    if (autorizado) return NextResponse.next();

    if (ruta.startsWith("/api/admin/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (ruta.startsWith("/agente") || ruta.startsWith("/api/agente/")) {
    const token = request.cookies.get(AGENTE_COOKIE_NAME)?.value;
    const valido = await tokenAgenteValido(token);
    if (valido) return NextResponse.next();

    if (ruta.startsWith("/api/agente/")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/agente/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  matcher: ["/admin/:path*", "/api/admin/:path*", "/agente/:path*", "/api/agente/:path*"]
};
