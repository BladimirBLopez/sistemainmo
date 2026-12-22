import "server-only";

import { sql } from "@/lib/db";

// Lo que ve el inversionista en su portal: sus inversiones (con
// lo aportado, ganancias y devoluciones) y sus movimientos.
export async function datosPortalInversionista(inversionistaId) {
  const [[ficha], inversiones, movimientos] = await Promise.all([
    sql`SELECT nombre FROM public.inversionistas WHERE id = ${inversionistaId}::bigint`,
    sql`
      SELECT i.id::text AS id, i.tipo, i.monto::text AS monto, i.moneda,
        i.porcentaje::text AS porcentaje, i.fecha_contrato::text AS fecha_contrato, i.estado,
        p.nombre AS proyecto, p.estado AS proyecto_estado, p.avance_porcentaje AS avance,
        p.fecha_fin_estimada::text AS entrega,
        COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'aporte'), 0)::text AS aportado,
        COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'ganancia'), 0)::text AS ganancias,
        COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'devolucion'), 0)::text AS devuelto
      FROM public.inversiones i
      JOIN public.proyectos p ON p.id = i.proyecto_id
      LEFT JOIN public.inversion_movimientos m
        ON m.inversion_id = i.id AND m.estado = 'registrado'
      WHERE i.inversionista_id = ${inversionistaId}::bigint
        AND i.estado <> 'anulada'
      GROUP BY i.id, p.id
      ORDER BY (i.estado = 'liquidada'), i.creado_en DESC
    `,
    sql`
      SELECT m.id::text AS id, m.tipo, m.monto::text AS monto, m.fecha::text AS fecha,
        i.moneda, p.nombre AS proyecto
      FROM public.inversion_movimientos m
      JOIN public.inversiones i ON i.id = m.inversion_id
      JOIN public.proyectos p ON p.id = i.proyecto_id
      WHERE i.inversionista_id = ${inversionistaId}::bigint
        AND m.estado = 'registrado' AND i.estado <> 'anulada'
      ORDER BY m.fecha DESC, m.id DESC
      LIMIT 50
    `
  ]);

  return { nombre: ficha?.nombre ?? "", inversiones, movimientos };
}
