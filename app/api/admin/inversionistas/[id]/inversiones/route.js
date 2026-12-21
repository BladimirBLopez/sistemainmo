import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarInversion } from "@/lib/validacion-inversion";
import { COOKIE_NAME } from "@/lib/auth";
import { invitarSiCorresponde } from "@/lib/invitaciones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id)))
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const { respuesta, datos: p } =
    await leerAdminJson(request, validarInversion, "Datos de inversión inválidos");
  if (respuesta) return respuesta;

  try {
    const [r] = await sql`
      INSERT INTO public.inversiones (
        inversionista_id, proyecto_id, tipo, monto, moneda,
        porcentaje, fecha_contrato, notas
      )
      SELECT ${id}::bigint, ${p.proyecto_id}::bigint, ${p.tipo}::text,
        ${p.monto}::numeric, ${p.moneda}::text, ${p.porcentaje}::numeric,
        ${p.fecha_contrato}::date, ${p.notas}::text
      WHERE EXISTS (SELECT 1 FROM public.inversionistas WHERE id = ${id}::bigint)
        AND EXISTS (SELECT 1 FROM public.proyectos WHERE id = ${p.proyecto_id}::bigint)
      RETURNING id`;
    if (!r) return NextResponse.json({ error: "Inversionista o proyecto no encontrado" }, { status: 404 });

    // El inversionista queda listo para ver su inversion en su portal.
    const invitacion = await invitarSiCorresponde(
      request.cookies.get(COOKIE_NAME)?.value, "inversionista", id
    );

    return NextResponse.json(
      { ok: true, id: String(r.id), mensaje: "Inversión registrada correctamente", invitacion },
      { status: 201 });
  } catch {
    return NextResponse.json({ error: "No se pudo registrar la inversión" }, { status: 503 });
  }
}
