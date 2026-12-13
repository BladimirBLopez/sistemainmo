import { cookies } from "next/headers";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";

async function auth() {
  const s = await cookies();
  if (!(await verificarSesion(s.get(COOKIE_NAME)?.value)))
    return R.json({ error: "No autorizado" }, { status: 401 });
  return null;
}

export async function GET(req) {
  const e = await auth(); if (e) return e;
  const url = new URL(req.url);
  const pid = url.searchParams.get("proyecto_id");
  const rows = pid
    ? await sql`
        SELECT g.*, p.nombre AS proveedor_nombre, e.nombre AS etapa_nombre
        FROM public.proyecto_gastos g
        LEFT JOIN public.proveedores p ON p.id = g.proveedor_id
        LEFT JOIN public.proyecto_etapas e ON e.id = g.etapa_id
        WHERE g.proyecto_id = ${pid}::bigint
        ORDER BY g.fecha DESC`
    : await sql`
        SELECT g.*, pr.nombre AS proyecto_nombre, p.nombre AS proveedor_nombre
        FROM public.proyecto_gastos g
        JOIN public.proyectos pr ON pr.id = g.proyecto_id
        LEFT JOIN public.proveedores p ON p.id = g.proveedor_id
        ORDER BY g.fecha DESC LIMIT 100`;
  return R.json(rows);
}

export async function POST(req) {
  const e = await auth(); if (e) return e;
  const b = await req.json();
  const { proyecto_id, etapa_id, proveedor_id, fecha, categoria, concepto, monto, moneda, comprobante_url } = b;
  if (!proyecto_id || !fecha || !categoria || !concepto?.trim() || !monto)
    return R.json({ error: "Campos requeridos: proyecto, fecha, categoría, concepto, monto" }, { status: 400 });
  const [row] = await sql`
    INSERT INTO public.proyecto_gastos
      (proyecto_id, etapa_id, proveedor_id, fecha, categoria, concepto, monto, moneda, comprobante_url)
    VALUES (${proyecto_id}::bigint, ${etapa_id || null}, ${proveedor_id || null},
            ${fecha}::date, ${categoria}, ${concepto.trim()}, ${monto}::numeric,
            ${moneda || "BOB"}, ${comprobante_url || null})
    RETURNING id`;
  return R.json(row, { status: 201 });
}

export async function DELETE(req) {
  const e = await auth(); if (e) return e;
  const { id } = await req.json();
  if (!id) return R.json({ error: "ID requerido" }, { status: 400 });
  await sql`DELETE FROM public.proyecto_gastos WHERE id = ${id}::bigint`;
  return R.json({ ok: true });
}
