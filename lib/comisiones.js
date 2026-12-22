import "server-only";

import { sql } from "@/lib/db";

// Comision de cada venta vigente (activa o completada):
// precio total por el porcentaje pactado con el asesor.
// agenteId: null para el administrador (todas), o el id del
// asesor para ver solo las suyas.
export async function listarComisiones(agenteId = null) {
  return sql`
    SELECT v.id::text AS id, v.fecha_venta::text AS fecha, v.moneda,
      v.precio_total::text AS precio,
      COALESCE(v.comision_porcentaje, 0)::text AS porcentaje,
      ROUND(v.precio_total * COALESCE(v.comision_porcentaje, 0) / 100, 2)::text AS comision,
      v.comision_pagada_en::text AS pagada_en,
      a.id::text AS agente_id, a.nombre_completo AS asesor,
      p.titulo AS propiedad
    FROM public.ventas v
    JOIN public.agentes a ON a.id = v.agente_id
    JOIN public.propiedades p ON p.id = v.propiedad_id
    WHERE v.estado IN ('activa', 'completada')
      AND COALESCE(v.comision_porcentaje, 0) > 0
      AND (${agenteId}::bigint IS NULL OR v.agente_id = ${agenteId}::bigint)
    ORDER BY (v.comision_pagada_en IS NOT NULL), v.fecha_venta DESC
  `;
}

// Suma por moneda: { USD: 0, BOB: 0 }.
export function totalesComision(filas) {
  const t = { pendiente: { USD: 0, BOB: 0 }, pagado: { USD: 0, BOB: 0 } };
  for (const f of filas) {
    t[f.pagada_en ? "pagado" : "pendiente"][f.moneda] += Number(f.comision);
  }
  return t;
}

export async function marcarComision(ventaId, pagada) {
  const filas = await sql`
    UPDATE public.ventas
    SET comision_pagada_en = CASE WHEN ${pagada}::boolean
          THEN (now() AT TIME ZONE 'America/La_Paz')::date END,
        actualizado_en = now()
    WHERE id = ${ventaId}::bigint
      AND estado IN ('activa', 'completada')
      AND COALESCE(comision_porcentaje, 0) > 0
    RETURNING comision_pagada_en::text AS pagada_en
  `;
  return filas[0] ?? null;
}
