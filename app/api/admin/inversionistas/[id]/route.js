import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarInversionista } from "@/lib/validacion-inversionista";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id)))
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const { respuesta, datos: p } =
    await leerAdminJson(request, validarInversionista, "Datos de inversionista inválidos");
  if (respuesta) return respuesta;

  try {
    const [r] = await sql`
      UPDATE public.inversionistas SET
        nombre = ${p.nombre}, documento = ${p.documento}, telefono = ${p.telefono},
        email = ${p.email}, notas = ${p.notas}, estado = ${p.estado},
        actualizado_en = NOW()
      WHERE id = ${id}::bigint
      RETURNING id`;
    if (!r) return NextResponse.json({ error: "Inversionista no encontrado" }, { status: 404 });
    return NextResponse.json({ ok: true, id: String(r.id), mensaje: "Inversionista actualizado correctamente" });
  } catch {
    return NextResponse.json({ error: "No se pudo actualizar el inversionista" }, { status: 503 });
  }
}
