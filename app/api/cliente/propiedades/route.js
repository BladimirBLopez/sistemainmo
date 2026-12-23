import { NextResponse } from "next/server";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { enviarPropiedad } from "@/lib/captacion";
import { leerCambio } from "@/lib/http-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responder = (status, datos) =>
  NextResponse.json(datos, {
    status,
    headers: { "Cache-Control": "no-store" }
  });

// Un dueno envia su propiedad para revision.
export async function POST(request) {
  const token = request.cookies.get(USUARIO_COOKIE_NAME)?.value;
  if (!token) return responder(401, { error: "Inicia sesión para continuar." });

  const { datos, respuesta } = await leerCambio(request, 8192);
  if (respuesta) return respuesta;

  try {
    const r = await enviarPropiedad(token, datos);

    return r.ok
      ? responder(201, { ok: true, id: r.id })
      : responder(r.status, { error: r.error, campo: r.campo });
  } catch (error) {
    console.error("publicar propiedad:", error?.code, error?.message);
    return responder(503, { error: "No se pudo enviar. Intenta de nuevo." });
  }
}
