import {
  resolverPerfilComercial
} from "@/lib/autorizacion-usuario";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";
import { listarPropiedadesPropietario } from "@/lib/captacion";

import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const almacen = await cookies();

  const sesion = await resolverPerfilComercial(
    almacen.get(USUARIO_COOKIE_NAME)?.value,
    "cliente"
  );

  const headers = { "Cache-Control": "no-store" };

  if (!sesion) {
    return R.json({
      error: "No autorizado",
      destino: "/acceso"
    }, { status: 401, headers });
  }

  const clienteId = sesion.id;

  try {

  // Cada cuota con lo pagado y su estado: pagada, vencida o
  // pendiente (los pagos anulados no cuentan).
  const [ventas, pagos, cuotas] = await Promise.all([
    sql`
      SELECT v.id::text AS id, v.fecha_venta::text AS fecha, v.precio_total::text AS precio,
        v.moneda, v.estado, v.modalidad,
        p.titulo AS propiedad, p.tipo,
        pr.nombre AS proyecto, pr.avance_porcentaje AS avance_proyecto
      FROM public.ventas v
      JOIN public.propiedades p ON p.id = v.propiedad_id
      LEFT JOIN public.proyectos pr ON pr.id = p.proyecto_id
      WHERE v.cliente_id = ${clienteId}::bigint
        AND v.estado <> 'anulada'
      ORDER BY v.fecha_venta DESC`,
    sql`
      SELECT pa.id::text AS id, pa.monto::text AS monto, pa.moneda,
        pa.fecha_pago::text AS fecha, pa.metodo, pa.estado,
        p.titulo AS propiedad
      FROM public.pagos pa
      JOIN public.ventas v ON v.id = pa.venta_id
      JOIN public.propiedades p ON p.id = v.propiedad_id
      WHERE v.cliente_id = ${clienteId}::bigint
        AND v.estado <> 'anulada'
      ORDER BY pa.fecha_pago DESC, pa.id DESC`,
    sql`
      SELECT c.id::text AS id, c.numero, c.concepto,
        c.monto::text AS monto, v.moneda, c.vence_en::text AS vence,
        v.id::text AS venta_id, p.titulo AS propiedad,
        LEAST(c.monto, COALESCE(pg.pagado, 0))::text AS pagado,
        CASE
          WHEN COALESCE(pg.pagado, 0) >= c.monto THEN 'pagada'
          WHEN c.vence_en < (now() AT TIME ZONE 'America/La_Paz')::date THEN 'vencida'
          ELSE 'pendiente'
        END AS estado
      FROM public.cuotas c
      JOIN public.ventas v ON v.id = c.venta_id
      JOIN public.propiedades p ON p.id = v.propiedad_id
      LEFT JOIN LATERAL (
        SELECT SUM(x.monto) AS pagado
        FROM public.pagos x
        WHERE x.cuota_id = c.id AND x.estado = 'registrado'
      ) pg ON true
      WHERE v.cliente_id = ${clienteId}::bigint
        AND v.estado = 'activa'
      ORDER BY c.vence_en ASC, c.numero ASC`
  ]);

  const [cliente] = await sql`SELECT nombre_completo, email, telefono FROM public.clientes WHERE id = ${clienteId}::bigint`;
  const propiedades = await listarPropiedadesPropietario(clienteId);

  return R.json({
    cliente, ventas, pagos, cuotas, propiedades
  }, { headers });
  } catch (error) {
    console.error("Mi portal:", error?.code);
    return R.json({ error: "No se pudieron cargar tus datos" }, { status: 503, headers });
  }
}
