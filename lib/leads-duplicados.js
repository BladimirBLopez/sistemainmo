import { sql } from "@/lib/db";

// Busca un lead abierto (no ganado ni perdido) con el mismo teléfono normalizado.
export async function buscarLeadAbierto(telefono) {
  const [lead] = await sql`
    SELECT id, agente_id
    FROM public.leads
    WHERE telefono_norm = public.normalizar_telefono_bo(${telefono})
      AND estado NOT IN ('ganado', 'perdido')
    ORDER BY id DESC
    LIMIT 1
  `;
  return lead || null;
}

// Si la persona vuelve a escribir, se deja una nota, se reactiva si estaba pausado,
// sube la prioridad y se crea la tarea "Responder" a 30 min.
export async function sumarContactoRepetido(leadId, detalle) {
  await sql`
    INSERT INTO public.lead_actividades
      (lead_id, tipo, titulo, descripcion, estado, creado_por_tipo)
    VALUES (
      ${leadId}, 'nota', 'Volvió a escribir',
      ${String(detalle || "").slice(0, 1000) || null},
      'completada', 'sistema'
    )
  `;
  await sql`
    UPDATE public.leads
    SET estado = CASE WHEN estado = 'pausado' THEN 'nuevo' ELSE estado END,
        prioridad = CASE WHEN prioridad IN ('baja', 'media') THEN 'alta' ELSE prioridad END,
        ultimo_contacto_en = NOW(),
        proximo_seguimiento_en = LEAST(
          COALESCE(proximo_seguimiento_en, NOW() + INTERVAL '30 minutes'),
          NOW() + INTERVAL '30 minutes'
        ),
        actualizado_en = NOW()
    WHERE id = ${leadId}
  `;
  await sql`
    INSERT INTO public.lead_actividades
      (lead_id, tipo, titulo, estado, programado_en, creado_por_tipo)
    SELECT ${leadId}::bigint, 'tarea', 'Responder', 'pendiente',
           NOW() + INTERVAL '30 minutes', 'sistema'
    WHERE NOT EXISTS (
      SELECT 1 FROM public.lead_actividades
      WHERE lead_id = ${leadId}::bigint AND tipo = 'tarea'
        AND titulo = 'Responder' AND estado = 'pendiente'
    )
  `;
}
