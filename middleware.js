import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { obtenerAgenteDeRequest } from "@/lib/autorizacion-agente";

// Una sola puerta: /acceso. El admin necesita rol admin y
// el dispositivo de seguridad verificado; el agente, una
// cuenta vinculada a un agente activo.
export async function middleware(request) {
  const ruta = request.nextUrl.pathname;
  const api = ruta.startsWith("/api/");

  const autorizado = ruta.startsWith("/admin") || ruta.startsWith("/api/admin/")
    ? await verificarSesion(request.cookies.get(COOKIE_NAME)?.value ?? null)
    : Boolean(await obtenerAgenteDeRequest(request));

  if (autorizado) return NextResponse.next();

  if (api) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  return NextResponse.redirect(new URL("/acceso?seleccionar=1", request.url));
}

export const config = {
  runtime: "nodejs",
  matcher: ["/admin/:path*", "/api/admin/:path*", "/agente/:path*", "/api/agente/:path*"]
};
