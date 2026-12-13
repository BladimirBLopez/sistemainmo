import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET);
const COOKIE = "sistemainmo_inversionista_session";

async function authInv() {
  const s = await cookies();
  const token = s.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload.inversionistaId;
  } catch { return null; }
}

export async function GET() {
  const invId = await authInv();
  if (!invId) return R.json({ error: "No autorizado" }, { status: 401 });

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

  return R.json({ inversiones, movimientos });
}
