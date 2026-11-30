import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const validarAccion = z.object({
  accion: z.literal("anular"),
  motivo: z.string().trim().min(3).max(500)
});

const fallo = (error, status, extra = {}) =>
  NextResponse.json({ error, ...extra }, { status });

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id)))
    return fallo("ID inválido", 400);

  const { respuesta, datos: p } =
    await leerAdminJson(request, validarAccion, "Indica el motivo de la anulación");
  if (respuesta) return respuesta;

  try {
    const [pago] = await sql`
      UPDATE public.pagos SET
        estado = 'anulado', motivo_anulacion = ${p.motivo}
      WHERE id = ${id}::bigint AND estado = 'registrado'
      RETURNING id`;
    if (!pago)
      return fallo("El pago no existe o ya está anulado", 409);
    return NextResponse.json(
      { ok: true, id: String(pago.id), mensaje: "Pago anulado" });
  } catch (e) {
    if (e?.code === "PG006" || e?.code === "PG007" || e?.code === "PG008")
      return fallo("No se puede anular este pago", 409);
    return fallo("No se pudo anular el pago", 503);
  }
}
