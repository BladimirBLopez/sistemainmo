import { NextResponse } from "next/server";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { leerJsonLimitado } from "@/lib/http-json";
import { prepararInvitacion } from "@/lib/invitaciones";
import { revocarInvitacion } from "@/lib/vinculacion-usuario";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El middleware ya exige un administrador en /api/admin.
// Las funciones SQL vuelven a validar sesion y permiso.

const ID_RE = /^[1-9][0-9]{0,17}$/;

const responder = (status, datos) =>
  NextResponse.json(datos, {
    status,
    headers: { "Cache-Control": "no-store" }
  });

const MENSAJES = {
  vinculado: [409, "Esta persona ya tiene acceso."],
  pendiente: [409, "Ya hay una invitación vigente. Anúlala para crear otra."],
  sin_correo: [400, "Agrega primero el correo (Gmail) de esta persona en su ficha."],
  inactivo: [409, "El perfil no está activo."],
  no_encontrado: [404, "No encontrado"],
  verificar: [403, "Vuelve a entrar y confirma tu huella o llave de seguridad."]
};

export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return responder(403, { error: "Origen no permitido" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return responder(415, { error: "Se requiere JSON" });
  }

  const token = request.cookies.get(USUARIO_COOKIE_NAME)?.value;

  if (!token) return responder(401, { error: "Sesión no válida" });

  const lectura = await leerJsonLimitado(request, 1024);

  if (!lectura.ok) return responder(lectura.status, { error: "Solicitud incorrecta" });

  const { accion, tipo, id } = lectura.datos ?? {};

  if (typeof id !== "string" || !ID_RE.test(id)) {
    return responder(400, { error: "Solicitud incorrecta" });
  }

  try {
    if (accion === "anular") {
      if (await revocarInvitacion(token, id)) {
        return responder(200, { ok: true });
      }

      const [status, error] = MENSAJES.verificar;
      return responder(status, { error });
    }

    if (accion !== "invitar") {
      return responder(400, { error: "Solicitud incorrecta" });
    }

    const r = await prepararInvitacion(token, tipo, id);

    if (r.estado !== "lista") {
      const [status, error] = MENSAJES[r.estado];
      return responder(status, { error });
    }

    return responder(200, { ok: true, invitacion: r });
  } catch (error) {
    console.error("admin accesos:", error?.code);
    return responder(503, { error: "No se pudo completar. Intenta de nuevo." });
  }
}
