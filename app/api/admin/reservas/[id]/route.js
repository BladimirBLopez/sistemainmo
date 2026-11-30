import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const motivo = z.union([z.string().trim().max(500), z.literal(""), z.null()])
  .transform(v => v || null);
const validarAccion = z.object({ accion: z.literal("cancelar"), motivo: motivo.default(null) });

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id)))
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const { respuesta, datos: p } =
    await leerAdminJson(request, validarAccion, "Acción de reserva inválida");
  if (respuesta) return respuesta;

  try {
    const resultados = await sql.transaction([
      sql`
        UPDATE public.reservas SET
          estado = 'cancelada', motivo_cancelacion = ${p.motivo}, actualizado_en = NOW()
        WHERE id = ${id}::bigint AND estado = 'activa'
        RETURNING id`,
      sql`
        UPDATE public.propiedades SET
          estado_comercial = 'disponible', actualizado_en = NOW()
        WHERE id = (SELECT propiedad_id FROM public.reservas WHERE id = ${id}::bigint)
          AND estado_comercial = 'reservada'
          AND NOT EXISTS (
            SELECT 1 FROM public.reservas r
            WHERE r.propiedad_id = propiedades.id AND r.estado = 'activa')`
    ]);
    if (!resultados[0][0]) {
      return NextResponse.json(
        { error: "La reserva no existe o ya no está activa" }, { status: 409 });
    }
    return NextResponse.json({ ok: true, id: String(id), mensaje: "Reserva cancelada" });
  } catch {
    return NextResponse.json({ error: "No se pudo cancelar la reserva" }, { status: 503 });
  }
}
