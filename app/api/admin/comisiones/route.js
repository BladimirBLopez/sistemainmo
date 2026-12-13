import { cookies } from "next/headers";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";

export async function GET() {
  const s = await cookies();
  if (!(await verificarSesion(s.get(COOKIE_NAME)?.value)))
    return R.json({ error: "No autorizado" }, { status: 401 });

  const rows = await sql`
    SELECT
      a.id AS agente_id,
      a.nombre_completo,
      a.email,
      a.estado,
      COUNT(v.id)::int AS total_ventas,
      COALESCE(SUM(
        CASE WHEN v.moneda = 'BOB' THEN v.precio_total * COALESCE(v.comision_porcentaje,0) / 100 END
      ), 0)::text AS comision_bob,
      COALESCE(SUM(
        CASE WHEN v.moneda = 'USD' THEN v.precio_total * COALESCE(v.comision_porcentaje,0) / 100 END
      ), 0)::text AS comision_usd,
      COALESCE(SUM(
        CASE WHEN v.moneda = 'BOB' THEN v.precio_total END
      ), 0)::text AS ventas_bob,
      COALESCE(SUM(
        CASE WHEN v.moneda = 'USD' THEN v.precio_total END
      ), 0)::text AS ventas_usd,
      json_agg(json_build_object(
        'venta_id', v.id,
        'propiedad', p.titulo,
        'precio', v.precio_total::text,
        'moneda', v.moneda,
        'comision_pct', v.comision_porcentaje,
        'estado', v.estado,
        'fecha', v.fecha_venta::text
      ) ORDER BY v.fecha_venta DESC) FILTER (WHERE v.id IS NOT NULL) AS ventas
    FROM public.agentes a
    LEFT JOIN public.ventas v ON v.agente_id = a.id
      AND v.estado IN ('activa','completada')
    LEFT JOIN public.propiedades p ON p.id = v.propiedad_id
    GROUP BY a.id, a.nombre_completo, a.email, a.estado
    ORDER BY comision_bob DESC NULLS LAST, comision_usd DESC NULLS LAST`;
  return R.json(rows);
}
