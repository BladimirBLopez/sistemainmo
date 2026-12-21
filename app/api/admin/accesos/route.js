import { NextResponse } from "next/server";
import { adminCentralHabilitado } from "@/lib/activacion-usuario";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { sqlAuth as sql } from "@/lib/db";
import { leerJsonLimitado } from "@/lib/http-json";
import { ORIGEN_PUBLICO } from "@/lib/origen-publico";
import {
  emitirInvitacion,
  revocarInvitacion
} from "@/lib/vinculacion-usuario";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// La ruta esta bajo /api/admin: el middleware ya exige
// un administrador. Las funciones SQL vuelven a validar
// la sesion, el permiso y una verificacion reciente del
// dispositivo de seguridad.

const PERFILES = {
  cliente: { tabla: "clientes", nombre: "nombre_completo" },
  agente: { tabla: "agentes", nombre: "nombre_completo" },
  inversionista: { tabla: "inversionistas", nombre: "nombre" }
};

const ID_RE = /^[1-9][0-9]{0,17}$/;

const responder = (status, datos) =>
  NextResponse.json(datos, {
    status,
    headers: { "Cache-Control": "no-store" }
  });

const VERIFICAR = {
  codigo: "verificar",
  error: "Por seguridad, confirma tu huella o llave en \"Mi acceso\" y vuelve a intentarlo (vale 15 minutos)."
};

export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return responder(403, { error: "Origen no permitido" });
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return responder(415, { error: "Se requiere JSON" });
  }

  if (!adminCentralHabilitado()) {
    return responder(409, { error: "Activa primero el acceso central del administrador." });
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
      const anulada = await revocarInvitacion(token, id);
      return anulada
        ? responder(200, { ok: true })
        : responder(403, VERIFICAR);
    }

    if (accion !== "invitar" || !Object.hasOwn(PERFILES, tipo)) {
      return responder(400, { error: "Solicitud incorrecta" });
    }

    const cfg = PERFILES[tipo];

    // Nombres de tabla y columna fijos (nunca del request).
    const [perfil] = await sql.query(`
      SELECT ${cfg.nombre} AS nombre, lower(btrim(email)) AS email,
             estado, usuario_id IS NOT NULL AS vinculado
      FROM public.${cfg.tabla}
      WHERE id = $1::bigint
    `, [id]);

    if (!perfil) return responder(404, { error: "No encontrado" });
    if (perfil.vinculado) return responder(409, { error: "Esta persona ya tiene acceso." });
    if (perfil.estado !== "activo") return responder(409, { error: "El perfil no está activo." });
    if (!perfil.email) {
      return responder(400, { error: "Agrega primero el correo (Gmail) de esta persona en su ficha." });
    }

    const emision = await emitirInvitacion(token, {
      tipo,
      destinoId: id,
      email: perfil.email
    });

    if (!emision) {
      const [pendiente] = await sql.query(`
        SELECT 1 FROM public.invitaciones
        WHERE ${tipo}_id = $1::bigint
          AND utilizada_en IS NULL
          AND revocada_en IS NULL
          AND expira_en > now()
        LIMIT 1
      `, [id]);

      return pendiente
        ? responder(409, { error: "Ya hay una invitación vigente. Anúlala para crear otra." })
        : responder(403, VERIFICAR);
    }

    // El enlace solo sirve a quien entre con Google usando
    // el mismo correo: por eso puede compartirse por WhatsApp.
    const enlace = new URL("/invitacion", ORIGEN_PUBLICO);
    enlace.hash = new URLSearchParams({ token: emision.token }).toString();

    return responder(200, {
      ok: true,
      nombre: perfil.nombre,
      email: perfil.email,
      enlace: enlace.toString()
    });
  } catch (error) {
    console.error("admin accesos:", error?.code);
    return responder(503, { error: "No se pudo completar. Intenta de nuevo." });
  }
}
