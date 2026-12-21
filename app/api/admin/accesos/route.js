import { NextResponse } from "next/server";
import { leerJsonLimitado } from "@/lib/http-json";
import { aprobarSolicitud, rechazarSolicitud } from "@/lib/solicitudes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Aprobar o rechazar solicitudes (inversionista / asesor).
// El middleware ya exige un administrador en /api/admin.

const responder = (status, datos) =>
  NextResponse.json(datos, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return responder(403, { error: "Origen no permitido" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return responder(415, { error: "Se requiere JSON" });
  }

  const lectura = await leerJsonLimitado(request, 1024);

  if (!lectura.ok) return responder(lectura.status, { error: "Solicitud incorrecta" });

  const { accion, id } = lectura.datos ?? {};

  if (typeof id !== "string" || !/^[1-9][0-9]{0,17}$/.test(id)) {
    return responder(400, { error: "Solicitud incorrecta" });
  }

  try {
    const r = accion === "aprobar"
      ? await aprobarSolicitud(id)
      : accion === "rechazar"
        ? await rechazarSolicitud(id)
        : { error: "Solicitud incorrecta", status: 400 };

    return r.ok ? responder(200, r) : responder(r.status, { error: r.error });
  } catch (error) {
    console.error("admin accesos:", error?.code, error?.message);
    return responder(503, { error: "No se pudo completar. Intenta de nuevo." });
  }
}
