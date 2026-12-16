import { NextResponse } from "next/server";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
const AGENTE_COOKIE_NAME = "sistemainmo_agente_session";
import { jwtVerify } from "jose";

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

async function tokenAgenteValido(token) {
  if (!token) return false;
  const key = secretKey();
  if (!key) return false;
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: "sistemainmo",
      audience: "sistemainmo-agente"
    });
    return payload.rol === "agente" && typeof payload.agenteId === "string";
  } catch {
    return false;
  }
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
  matcher: ["/admin/:path*", "/api/admin/:path*", "/agente/:path*", "/api/agente/:path*"]
};
