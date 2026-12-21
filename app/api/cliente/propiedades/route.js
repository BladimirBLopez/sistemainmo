import { NextResponse } from "next/server";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { enviarPropiedad } from "@/lib/captacion";
import { leerJsonLimitado } from "@/lib/http-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responder = (status, datos) =>
  NextResponse.json(datos, {
    status,
    headers: { "Cache-Control": "no-store" }
  });

// Un dueno envia su propiedad para revision.
export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return responder(403, { error: "Origen no permitido" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return responder(415, { error: "Se requiere JSON" });
  }

  const token = request.cookies.get(USUARIO_COOKIE_NAME)?.value;

  if (!token) return responder(401, { error: "Inicia sesión para continuar." });

  const lectura = await leerJsonLimitado(request, 8192);

  if (!lectura.ok) return responder(lectura.status, { error: "Solicitud incorrecta" });

  try {
    const r = await enviarPropiedad(token, lectura.datos);

    return r.ok
      ? responder(201, { ok: true, id: r.id })
      : responder(r.status, { error: r.error, campo: r.campo });
  } catch (error) {
    console.error("publicar propiedad:", error?.code, error?.message);
    return responder(503, { error: "No se pudo enviar. Intenta de nuevo." });
  }
}
