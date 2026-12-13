import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarInversionista } from "@/lib/validacion-inversionista";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } =
    await leerAdminJson(request, validarInversionista, "Datos de inversionista inválidos");
  if (respuesta) return respuesta;

  try {
    const [r] = await sql`
      INSERT INTO public.inversionistas (
        nombre, documento, telefono, email, notas, estado
      ) VALUES (
        ${p.nombre}, ${p.documento}, ${p.telefono}, ${p.email}, ${p.notas}, ${p.estado}
      ) RETURNING id`;
    return NextResponse.json(
      { ok: true, id: String(r.id), mensaje: "Inversionista registrado correctamente" },
      { status: 201 });
  } catch {
    return NextResponse.json({ error: "No se pudo registrar el inversionista" }, { status: 503 });
  }
}
