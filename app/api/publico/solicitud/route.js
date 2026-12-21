import { NextResponse } from "next/server";
import { leerJsonLimitado } from "@/lib/http-json";
import { obtenerIpHash } from "@/lib/login-ip";
import { crearSolicitud } from "@/lib/solicitudes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responder = (status, datos) =>
  NextResponse.json(datos, { status, headers: { "Cache-Control": "no-store" } });

// "Quiero invertir" y "Trabaja con nosotros" (sin cuenta).
export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return responder(403, { error: "Origen no permitido" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return responder(415, { error: "Se requiere JSON" });
  }

  const lectura = await leerJsonLimitado(request, 4096);

  if (!lectura.ok) return responder(lectura.status, { error: "Solicitud incorrecta" });

  let ip;
  try { ip = obtenerIpHash(request); } catch { ip = "sin-ip"; }

  try {
    const r = await crearSolicitud(lectura.datos, ip);
    return r.ok
      ? responder(201, { ok: true })
      : responder(r.status, { error: r.error, campo: r.campo });
  } catch (error) {
    console.error("solicitud publica:", error?.code, error?.message);
    return responder(503, { error: "No se pudo enviar. Intenta de nuevo." });
  }
}
