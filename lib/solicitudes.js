import "server-only";

import { z } from "zod";
import { sql, sqlAuth } from "@/lib/db";
import { consumirLimite } from "@/lib/limites";
import { avisar } from "@/lib/notificaciones";

// Solicitudes "Trabaja con nosotros" (asesor) y "Quiero
// invertir" (inversionista). La persona entra antes con Google,
// asi su correo llega verificado y queda unida a su cuenta.
// El administrador las aprueba en Equipo con un toque: la base
// crea la ficha, le da el rol y la persona solo vuelve a entrar.

export const TIPOS_SOLICITUD = {
  asesor: { titulo: "Quiere ser asesor", rol: "agente" },
  inversionista: { titulo: "Quiere invertir", rol: "inversionista" }
};

const base = {
  nombre: z.string().trim().min(3).max(150),
  telefono: z.string().trim().regex(/^\+?[0-9\s().-]{7,25}$/),
  mensaje: z.string().trim().max(600).nullish()
};

const esquemas = {
  inversionista: z.object({
    ...base,
    tipo: z.literal("inversionista"),
    monto: z.number().positive().max(1e10).nullish(),
    moneda: z.enum(["BOB", "USD"]).nullish()
  }).strict(),
  asesor: z.object({
    ...base,
    tipo: z.literal("asesor"),
    zona: z.string().trim().max(120).nullish(),
    experiencia: z.string().trim().max(300).nullish()
  }).strict()
};

function detalleDe(d) {
  const partes = d.tipo === "inversionista"
    ? [d.monto ? `Monto aproximado: ${d.monto} ${d.moneda || "USD"}` : null]
    : [d.zona && `Zona: ${d.zona}`, d.experiencia && `Experiencia: ${d.experiencia}`];

  return [...partes, d.mensaje].filter(Boolean).join(" | ").slice(0, 1000) || null;
}

// usuario: { id, nombre, email } de la sesion (Google verificado).
export async function crearSolicitud(entrada, usuario) {
  const esquema = esquemas[entrada?.tipo];

  if (!esquema) return { error: "Solicitud incorrecta", status: 400 };

  const v = esquema.safeParse(entrada);

  if (!v.success) {
    return { error: "Revisa los datos marcados.", campo: v.error.issues[0]?.path?.[0], status: 400 };
  }

  const d = v.data;
  const cfg = TIPOS_SOLICITUD[d.tipo];

  // Si ya tiene ese espacio, no hace falta pedirlo.
  const [yaTiene] = await sqlAuth`
    SELECT 1 FROM public.usuario_roles ur
    JOIN public.roles r ON r.id = ur.rol_id
    WHERE ur.usuario_id = ${usuario.id}::bigint AND r.codigo = ${cfg.rol}
  `;

  if (yaTiene) {
    return { error: "Tu cuenta ya tiene este acceso. Entra desde Mi cuenta.", status: 409 };
  }

  const limite = await consumirLimite({
    ambito: "solicitud", clave: `u:${usuario.id}`, maximo: 5, segundos: 3600
  });

  if (!limite.permitido) {
    return { error: "Demasiados envíos. Intenta más tarde o escríbenos por WhatsApp.", status: 429 };
  }

  // Una sola pendiente por persona y tipo: si ya habia una, se
  // actualizan sus datos (no se duplica).
  const [fila] = await sql`
    INSERT INTO public.solicitudes (tipo, usuario_id, nombre, telefono, email, detalle)
    VALUES (
      ${d.tipo}, ${usuario.id}::bigint, ${d.nombre}, ${d.telefono},
      ${String(usuario.email).trim().toLowerCase()}, ${detalleDe(d)}
    )
    ON CONFLICT (usuario_id, tipo) WHERE estado = 'pendiente'
    DO UPDATE SET nombre = excluded.nombre, telefono = excluded.telefono,
                  detalle = excluded.detalle
    RETURNING (xmax = 0) AS nueva
  `;

  if (fila?.nueva) {
    await avisar("admin", "solicitud_" + d.tipo, `${cfg.titulo}: ${d.nombre}.`);
  }

  return { ok: true };
}

// Lo que ve la persona en Mi cuenta y en el formulario.
export async function misSolicitudes(usuarioId) {
  return sql`
    SELECT DISTINCT ON (tipo) tipo, estado, creado_en::date::text AS fecha
    FROM public.solicitudes
    WHERE usuario_id = ${usuarioId}::bigint
    ORDER BY tipo, creado_en DESC
  `;
}

export async function listarSolicitudes() {
  return sql`
    SELECT id::text, tipo, nombre, telefono, email, detalle,
           creado_en::date::text AS fecha
    FROM public.solicitudes
    WHERE estado = 'pendiente'
    ORDER BY creado_en
    LIMIT 100
  `;
}

// identidad: { id, version, hash } de la sesion del administrador.
// Devuelve { aviso } para avisarle por WhatsApp.
export async function aprobarSolicitud(identidad, id) {
  const [s] = await sql`
    SELECT nombre, telefono, email, tipo FROM public.solicitudes
    WHERE id = ${id}::bigint AND estado = 'pendiente'
  `;

  if (!s) return { error: "La solicitud ya no está pendiente.", status: 404 };

  const [r] = await sqlAuth`
    SELECT public.aprobar_solicitud(
      ${identidad.id}::bigint, ${identidad.version}::bigint,
      ${identidad.hash}::text, ${id}::bigint
    ) AS resultado
  `;

  if (r?.resultado === "no_existe") return { error: "La solicitud ya no está pendiente.", status: 404 };
  if (r?.resultado !== "ok") return { error: "No autorizado", status: 403 };

  return {
    ok: true,
    aviso: { nombre: s.nombre, email: s.email, telefono: s.telefono, tipo: s.tipo }
  };
}

export async function rechazarSolicitud(actorId, id) {
  const filas = await sql`
    UPDATE public.solicitudes
    SET estado = 'rechazada', resuelto_en = now(), resuelto_por = ${actorId}::bigint
    WHERE id = ${id}::bigint AND estado = 'pendiente'
    RETURNING id
  `;

  return filas.length
    ? { ok: true }
    : { error: "La solicitud ya no está pendiente.", status: 404 };
}
