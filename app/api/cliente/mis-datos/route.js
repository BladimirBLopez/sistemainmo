import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import { cookies } from "next/headers";
import { autenticarPortalDesdeCookies } from "@/lib/auth-portal";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";

export async function GET() {
  const almacen = await cookies();

  const sesion = await autenticarPortalDesdeCookies(
    "cliente", almacen
  );

  const headers = { "Cache-Control": "no-store" };

  if (!sesion) {
    return R.json({
      error: "No autorizado",
      destino: destinoAccesoComercial(almacen, "cliente")
    }, { status: 401, headers });
  }

  const clienteId = sesion.id;

  const [ventas, pagos, cuotas] = await Promise.all([
    sql`
      SELECT v.id, v.fecha_venta::text AS fecha, v.precio_total::text AS precio,
        v.moneda, v.estado, v.modalidad,
        p.titulo AS propiedad, p.tipo,
        pr.nombre AS proyecto, pr.avance_porcentaje AS avance_proyecto
      FROM public.ventas v
      JOIN public.propiedades p ON p.id = v.propiedad_id
      LEFT JOIN public.proyectos pr ON pr.id = p.proyecto_id
      WHERE v.cliente_id = ${clienteId}::bigint
      ORDER BY v.fecha_venta DESC`,
    sql`
      SELECT pa.id, pa.monto::text, pa.moneda, pa.fecha_pago::text AS fecha,
        pa.metodo_pago, pa.estado, pa.referencia
      FROM public.pagos pa
      JOIN public.ventas v ON v.id = pa.venta_id
      WHERE v.cliente_id = ${clienteId}::bigint
      ORDER BY pa.fecha_pago DESC`,
    sql`
      SELECT c.id, c.numero, c.monto::text, c.moneda, c.vence_en::text AS vence,
        c.estado, v.id AS venta_id,
        p.titulo AS propiedad
      FROM public.cuotas c
      JOIN public.ventas v ON v.id = c.venta_id
      JOIN public.propiedades p ON p.id = v.propiedad_id
      WHERE v.cliente_id = ${clienteId}::bigint
      ORDER BY c.vence_en ASC`
  ]);

  const [cliente] = await sql`SELECT nombre_completo, email, telefono FROM public.clientes WHERE id = ${clienteId}::bigint`;
  return R.json({
    cliente, ventas, pagos, cuotas,
    accesoCentral: sesion.central === true
  }, { headers });
}
