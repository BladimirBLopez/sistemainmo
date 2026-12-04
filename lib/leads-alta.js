import { sql } from "@/lib/db";
import { avisar } from "@/lib/notificaciones";

// Agente activo con menos leads abiertos (no ganado ni perdido).
export async function elegirAgenteReparto() {
  const [a] = await sql`
    SELECT ag.id
    FROM public.agentes ag
    WHERE ag.estado = 'activo'
    ORDER BY (
      SELECT count(*) FROM public.leads l
      WHERE l.agente_id = ag.id
        AND l.estado NOT IN ('ganado', 'perdido', 'pausado')
    ), ag.id
    LIMIT 1
  `;
  return a ? a.id : null;
}

// Crea la tarea "Contactar" y la deja como próximo seguimiento del lead.
export async function programarPrimerContacto(leadId, minutos = 1440) {
  const [ya] = await sql`
    SELECT 1 FROM public.lead_actividades
    WHERE lead_id = ${leadId} AND tipo = 'tarea'
      AND titulo = 'Contactar' AND estado = 'pendiente'
    LIMIT 1
  `;
  if (ya) return;
  await sql`
    WITH t AS (
      INSERT INTO public.lead_actividades
        (lead_id, tipo, titulo, estado, programado_en, creado_por_tipo)
      VALUES (
        ${leadId}, 'tarea', 'Contactar', 'pendiente',
        NOW() + make_interval(mins => ${minutos}::int), 'sistema'
      )
      RETURNING lead_id, programado_en
    )
    UPDATE public.leads l
    SET proximo_seguimiento_en = LEAST(COALESCE(l.proximo_seguimiento_en, t.programado_en), t.programado_en),
        actualizado_en = NOW()
    FROM t
    WHERE l.id = t.lead_id
  `;
  if (minutos <= 120) {
    try {
      const [l] = await sql`
        SELECT agente_id, nombre_contacto FROM public.leads WHERE id = ${leadId}
      `;
      if (l?.agente_id) {
        await avisar(
          `agente:${l.agente_id}`,
          "lead_nuevo",
          `Nuevo prospecto: ${l.nombre_contacto || "sin nombre"}. Contáctalo en ${minutos} min.`,
          leadId
        );
      }
      await avisar(
        "admin",
        "lead_nuevo",
        `Nuevo prospecto: ${l?.nombre_contacto || "sin nombre"}.`,
        leadId
      );
    } catch (e) {
      console.error("aviso lead nuevo:", e);
    }
  }
}
