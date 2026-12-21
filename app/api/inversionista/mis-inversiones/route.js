import {
  resolverPerfilComercial
} from "@/lib/autorizacion-usuario";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";

import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";

export async function GET() {
  const almacen = await cookies();

  const sesion = await resolverPerfilComercial(
    almacen.get(USUARIO_COOKIE_NAME)?.value,
    "inversionista"
  );

  const headers = { "Cache-Control": "no-store" };

  if (!sesion) {
    return R.json({
      error: "No autorizado",
      destino: "/acceso"
    }, { status: 401, headers });
  }

  const invId = sesion.id;

  const [inversiones, movimientos] = await Promise.all([
    sql`
      SELECT i.id, i.tipo, i.monto::text, i.moneda, i.porcentaje,
        i.fecha_contrato::text AS fecha_contrato, i.estado,
        p.nombre AS proyecto, p.estado AS proyecto_estado,
        p.avance_porcentaje AS avance,
        COALESCE((SELECT SUM(m.monto) FROM public.inversion_movimientos m
          WHERE m.inversion_id = i.id AND m.tipo = 'aporte' AND m.estado = 'registrado'), 0)::text AS aportado,
        COALESCE((SELECT SUM(m.monto) FROM public.inversion_movimientos m
          WHERE m.inversion_id = i.id AND m.tipo = 'ganancia' AND m.estado = 'registrado'), 0)::text AS ganancias,
        COALESCE((SELECT SUM(m.monto) FROM public.inversion_movimientos m
          WHERE m.inversion_id = i.id AND m.tipo = 'devolucion' AND m.estado = 'registrado'), 0)::text AS devuelto
      FROM public.inversiones i
      JOIN public.proyectos p ON p.id = i.proyecto_id
      WHERE i.inversionista_id = ${invId}::bigint
      ORDER BY i.creado_en DESC`,
    sql`
      SELECT m.id, m.tipo, m.monto::text, m.fecha::text, m.metodo, m.estado, m.notas,
        i.id AS inversion_id, p.nombre AS proyecto
      FROM public.inversion_movimientos m
      JOIN public.inversiones i ON i.id = m.inversion_id
      JOIN public.proyectos p ON p.id = i.proyecto_id
      WHERE i.inversionista_id = ${invId}::bigint
        AND m.estado = 'registrado'
      ORDER BY m.fecha DESC`
  ]);

  return R.json({
    inversiones, movimientos
  }, { headers });
}
