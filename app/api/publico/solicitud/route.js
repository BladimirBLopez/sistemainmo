import { NextResponse } from "next/server";
import { leerJsonLimitado } from "@/lib/http-json";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";
import { crearSolicitud } from "@/lib/solicitudes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responder = (status, datos) =>
  NextResponse.json(datos, { status, headers: { "Cache-Control": "no-store" } });

// "Trabaja con nosotros" y "Quiero invertir". Requiere haber
// entrado con Google: el correo de la solicitud es el de la
// cuenta (verificado), no uno escrito a mano.
export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return responder(403, { error: "Origen no permitido" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return responder(415, { error: "Se requiere JSON" });
  }

  let usuario;
  try {
    usuario = await verificarSesionUsuario(request.cookies.get(USUARIO_COOKIE_NAME)?.value);
  } catch {
    return responder(503, { error: "No se pudo verificar tu sesión. Intenta de nuevo." });
  }

  if (!usuario) {
    return responder(401, { error: "Entra con tu cuenta de Google para enviar la solicitud." });
  }

  const lectura = await leerJsonLimitado(request, 4096);

  if (!lectura.ok) return responder(lectura.status, { error: "Solicitud incorrecta" });

  try {
    const r = await crearSolicitud(lectura.datos, usuario);
    return r.ok
      ? responder(201, { ok: true })
      : responder(r.status, { error: r.error, campo: r.campo });
  } catch (error) {
    console.error("solicitud:", error?.code, error?.message);
    return responder(503, { error: "No se pudo enviar. Intenta de nuevo." });
  }
}
