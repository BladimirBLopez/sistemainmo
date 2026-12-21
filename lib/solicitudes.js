import "server-only";

import { z } from "zod";
import { sql, sqlAuth } from "@/lib/db";
import { consumirLimite } from "@/lib/limites";
import { avisar } from "@/lib/notificaciones";
import { buscarLeadAbierto, sumarContactoRepetido } from "@/lib/leads-duplicados";

// Solicitudes publicas "Quiero invertir" y "Trabaja con
// nosotros". Se guardan como leads (sin tablas nuevas) y
// el administrador las aprueba en un toque desde Accesos:
// aprobar crea la ficha con su Gmail y la persona entra
// sola con Google.

export const TIPOS_SOLICITUD = {
  inversion: { detalle: "inversion", titulo: "Quiere invertir" },
  asesor: { detalle: "postulacion", titulo: "Quiere ser asesor" }
};

const base = {
  nombre: z.string().trim().min(3).max(150),
  telefono: z.string().trim().regex(/^\+?[0-9\s().-]{7,25}$/),
  email: z.string().trim().toLowerCase().email().max(254),
  mensaje: z.string().trim().max(1000).optional().default(""),
  web: z.string().max(0).optional()
};

const esquemas = {
  inversion: z.object({
    ...base,
    tipo: z.literal("inversion"),
    monto: z.number().positive().max(1e10).nullish(),
    moneda: z.enum(["BOB", "USD"]).default("USD")
  }).strict(),
  asesor: z.object({
    ...base,
    tipo: z.literal("asesor"),
    zona: z.string().trim().max(120).optional().default(""),
    experiencia: z.string().trim().max(300).optional().default("")
  }).strict()
};

export async function crearSolicitud(entrada, ipHash) {
  // Campo trampa: los bots lo llenan; se responde "ok".
  if (typeof entrada?.web === "string" && entrada.web.length > 0) {
    return { ok: true };
  }

  const esquema = esquemas[entrada?.tipo];

  if (!esquema) return { error: "Solicitud incorrecta", status: 400 };

  const v = esquema.safeParse(entrada);

  if (!v.success) {
    return { error: "Revisa los datos marcados.", campo: v.error.issues[0]?.path?.[0], status: 400 };
  }

  const d = v.data;

  const limite = await consumirLimite({
    ambito: "solicitud", clave: ipHash, maximo: 5, segundos: 3600
  });

  if (!limite.permitido) {
    return { error: "Demasiados envíos. Intenta más tarde o escríbenos por WhatsApp.", status: 429 };
  }

  const cfg = TIPOS_SOLICITUD[d.tipo];
  const partes = d.tipo === "inversion"
    ? [d.monto ? `Monto aproximado: ${d.monto} ${d.moneda}` : null]
    : [d.zona && `Zona: ${d.zona}`, d.experiencia && `Experiencia: ${d.experiencia}`];
  const mensaje = [cfg.titulo, ...partes, d.mensaje].filter(Boolean).join(" | ").slice(0, 1000);

  // Si ya escribio antes con el mismo telefono, se suma una nota.
  const existente = await buscarLeadAbierto(d.telefono);

  if (existente) {
    await sumarContactoRepetido(existente.id, mensaje);
    return { ok: true };
  }

  const [lead] = await sql`
    INSERT INTO public.leads (
      nombre_contacto, telefono, email, origen, origen_detalle,
      estado, prioridad, presupuesto_max, moneda, mensaje, creado_por_tipo
    )
    VALUES (
      ${d.nombre}, ${d.telefono}, ${d.email}, 'web', ${cfg.detalle},
      'nuevo', 'alta',
      ${d.tipo === "inversion" ? d.monto ?? null : null},
      ${d.tipo === "inversion" ? d.moneda : "USD"},
      ${mensaje}, 'sistema'
    )
    RETURNING id
  `;

  await avisar("admin", "solicitud_" + d.tipo, `${cfg.titulo}: ${d.nombre}.`, lead.id);

  return { ok: true };
}

export async function listarSolicitudes() {
  return sql`
    SELECT id::text, origen_detalle, nombre_contacto AS nombre, telefono,
           email, mensaje, creado_en::date::text AS fecha
    FROM public.leads
    WHERE origen_detalle IN ('inversion', 'postulacion')
      AND estado NOT IN ('ganado', 'perdido')
    ORDER BY creado_en DESC
    LIMIT 100
  `;
}

// Aprobar: crea (o reutiliza) la ficha con su Gmail.
// Devuelve { aviso } para avisarle por WhatsApp.
export async function aprobarSolicitud(leadId) {
  const [lead] = await sql`
    SELECT id, origen_detalle, nombre_contacto, telefono, lower(btrim(email)) AS email
    FROM public.leads
    WHERE id = ${leadId}::bigint
      AND origen_detalle IN ('inversion', 'postulacion')
      AND estado NOT IN ('ganado', 'perdido')
  `;

  if (!lead) return { error: "Solicitud no encontrada", status: 404 };
  if (!lead.email) return { error: "La solicitud no tiene correo.", status: 400 };

  if (lead.origen_detalle === "inversion") {
    const [ya] = await sql`
      SELECT id FROM public.inversionistas
      WHERE lower(btrim(email)) = ${lead.email} LIMIT 1
    `;

    if (!ya) {
      await sql`
        INSERT INTO public.inversionistas (nombre, telefono, email, notas, estado)
        VALUES (${lead.nombre_contacto}, ${lead.telefono}, ${lead.email},
                'Aprobado desde la solicitud web', 'activo')
      `;
    }
  } else {
    const [ya] = await sqlAuth`
      SELECT id, estado FROM public.agentes
      WHERE lower(email) = ${lead.email} LIMIT 1
    `;

    if (ya && ya.estado !== "activo") {
      await sqlAuth`
        UPDATE public.agentes SET estado = 'activo', actualizado_en = now()
        WHERE id = ${ya.id}
      `;
    } else if (!ya) {
      await sqlAuth`
        INSERT INTO public.agentes (nombre_completo, email, telefono, estado)
        VALUES (${lead.nombre_contacto}, ${lead.email}, ${lead.telefono}, 'activo')
      `;
    }
  }

  await cerrarSolicitud(lead.id, "ganado", "Solicitud aprobada");

  return {
    ok: true,
    aviso: { nombre: lead.nombre_contacto, email: lead.email, telefono: lead.telefono }
  };
}

export async function rechazarSolicitud(leadId) {
  const [lead] = await sql`
    SELECT id FROM public.leads
    WHERE id = ${leadId}::bigint
      AND origen_detalle IN ('inversion', 'postulacion')
      AND estado NOT IN ('ganado', 'perdido')
  `;

  if (!lead) return { error: "Solicitud no encontrada", status: 404 };

  await cerrarSolicitud(lead.id, "perdido", "Solicitud no aprobada");

  return { ok: true };
}

async function cerrarSolicitud(id, estado, titulo) {
  await sql.transaction([
    sql`
      UPDATE public.leads
      SET estado = ${estado},
          motivo_perdida = CASE WHEN ${estado} = 'perdido' THEN 'No aprobada' END,
          convertido_en = CASE WHEN ${estado} = 'ganado' THEN now() END,
          actualizado_en = now()
      WHERE id = ${id}
    `,
    sql`
      INSERT INTO public.lead_actividades
        (lead_id, tipo, titulo, estado, completado_en, creado_por_tipo)
      VALUES (${id}, 'nota', ${titulo}, 'completada', now(), 'admin')
    `
  ]);
}
