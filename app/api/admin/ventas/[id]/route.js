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

const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function PATCH(request, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id)))
    return fallo("ID inválido", 400);

  const { respuesta, datos: p } =
    await leerAdminJson(request, validarAccion, "Indica el motivo de la anulación");
  if (respuesta) return respuesta;

  try {
    const resultados = await sql.transaction([
      sql`
        UPDATE public.ventas SET
          estado = 'anulada', motivo_anulacion = ${p.motivo},
          anulada_en = NOW(), actualizado_en = NOW()
        WHERE id = ${id}::bigint
          AND estado IN ('activa','completada')
          AND NOT EXISTS (
            SELECT 1 FROM public.pagos pg
            WHERE pg.venta_id = ${id}::bigint AND pg.estado = 'registrado')
        RETURNING id`,
      sql`
        UPDATE public.propiedades SET
          estado_comercial = 'disponible', actualizado_en = NOW()
        WHERE id = (SELECT propiedad_id FROM public.ventas WHERE id = ${id}::bigint)
          AND estado_comercial = 'vendida'
          AND EXISTS (
            SELECT 1 FROM public.ventas WHERE id = ${id}::bigint AND estado = 'anulada')
          AND NOT EXISTS (
            SELECT 1 FROM public.ventas v2
            WHERE v2.propiedad_id = propiedades.id
              AND v2.estado IN ('activa','completada'))`
    ]);
    if (!resultados[0][0]) {
      const [d] = await sql`
        SELECT v.estado,
          (SELECT COUNT(*) FROM public.pagos pg
           WHERE pg.venta_id = v.id AND pg.estado = 'registrado')::int AS pagos
        FROM public.ventas v WHERE v.id = ${id}::bigint`;
      if (!d) return fallo("La venta no existe", 404);
      if (d.estado === "anulada") return fallo("La venta ya está anulada", 409);
      if (d.pagos > 0)
        return fallo("Anula primero los pagos registrados de esta venta", 409);
      return fallo("No se pudo anular la venta", 409);
    }
    return NextResponse.json(
      { ok: true, id: String(id), mensaje: "Venta anulada" });
  } catch {
    return fallo("No se pudo anular la venta", 503);
  }
}
