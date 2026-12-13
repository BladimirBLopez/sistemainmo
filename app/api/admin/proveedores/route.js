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

export async function GET() {
  const e = await auth(); if (e) return e;
  const rows = await sql`
    SELECT id, nombre, tipo, telefono, email, nit, notas, estado,
      creado_en::text AS creado_en
    FROM public.proveedores ORDER BY nombre`;
  return R.json(rows);
}

export async function POST(req) {
  const e = await auth(); if (e) return e;
  const b = await req.json();
  const { nombre, tipo = "proveedor", telefono, email, nit, notas } = b;
  if (!nombre?.trim()) return R.json({ error: "Nombre requerido" }, { status: 400 });
  const [row] = await sql`
    INSERT INTO public.proveedores (nombre, tipo, telefono, email, nit, notas)
    VALUES (${nombre.trim()}, ${tipo}, ${telefono || null}, ${email || null},
            ${nit || null}, ${notas || null})
    RETURNING id`;
  return R.json(row, { status: 201 });
}

export async function PUT(req) {
  const e = await auth(); if (e) return e;
  const b = await req.json();
  const { id, nombre, tipo, telefono, email, nit, notas, estado } = b;
  if (!id) return R.json({ error: "ID requerido" }, { status: 400 });
  await sql`
    UPDATE public.proveedores SET
      nombre = COALESCE(${nombre || null}, nombre),
      tipo = COALESCE(${tipo || null}, tipo),
      telefono = ${telefono ?? null},
      email = ${email ?? null},
      nit = ${nit ?? null},
      notas = ${notas ?? null},
      estado = COALESCE(${estado || null}, estado),
      actualizado_en = now()
    WHERE id = ${id}::bigint`;
  return R.json({ ok: true });
}
