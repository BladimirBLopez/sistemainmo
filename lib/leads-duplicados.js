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

// Si la persona vuelve a escribir, se deja una nota en el lead que ya existe.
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
}
