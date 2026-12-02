import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarPago } from "@/lib/validacion-pago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status, extra = {}) =>
  NextResponse.json({ error, ...extra }, { status });

export async function POST(request) {
  const { respuesta, datos: p } =
    await leerAdminJson(request, validarPago, "Datos de pago inválidos");
  if (respuesta) return respuesta;

  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
  if (p.fecha_pago && p.fecha_pago > hoy)
    return fallo("La fecha del pago no puede ser futura", 400, { campo: "fecha_pago" });

  try {
    const [pago] = await sql`
      INSERT INTO public.pagos
        (venta_id, cuota_id, monto, moneda, metodo, fecha_pago, notas)
      SELECT v.id, ${p.cuota_id}::bigint, ${p.monto}::numeric, v.moneda,
             ${p.metodo}::text, COALESCE(${p.fecha_pago}::date, ${hoy}::date),
             ${p.notas}::text
      FROM public.ventas v
      WHERE v.id = ${p.venta_id}::bigint
        AND v.estado = 'activa'
        AND (${p.cuota_id}::bigint IS NULL OR ${p.monto}::numeric <= (
          SELECT c.monto - COALESCE((
            SELECT SUM(pg.monto) FROM public.pagos pg
            WHERE pg.cuota_id = c.id AND pg.estado = 'registrado'), 0)
          FROM public.cuotas c
          WHERE c.id = ${p.cuota_id}::bigint AND c.venta_id = v.id))
      RETURNING id`;
    if (!pago) {
      const [d] = await sql`
        SELECT v.estado, c.id AS cuota_ok
        FROM public.ventas v
        LEFT JOIN public.cuotas c
          ON c.id = ${p.cuota_id}::bigint AND c.venta_id = v.id
        WHERE v.id = ${p.venta_id}::bigint`;
      if (!d) return fallo("La venta no existe", 404);
      if (d.estado !== "activa")
        return fallo("La venta no admite pagos (completada o anulada)", 409);
      if (p.cuota_id && !d.cuota_ok)
        return fallo("La cuota no es de esta venta", 400, { campo: "cuota_id" });
      return fallo("El monto supera el saldo de la cuota", 409, { campo: "monto" });
    }
    return NextResponse.json(
      { ok: true, id: String(pago.id), mensaje: "Pago registrado correctamente" },
      { status: 201 });
  } catch (e) {
    if (e?.code === "PG009") return fallo("El pago supera el saldo pendiente de la cuota", 409, { campo: "monto" });
    if (e?.code === "PG001") return fallo("La venta no admite pagos", 409);
    if (e?.code === "PG002") return fallo("La moneda del pago no coincide con la venta", 409);
    if (e?.code === "PG003") return fallo("El pago supera el saldo de la venta", 409, { campo: "monto" });
    if (e?.code === "PG004") return fallo("La cuota no es de esta venta", 400, { campo: "cuota_id" });
    if (e?.code === "23503") return fallo("Venta o cuota no existe", 400);
    if (e?.code === "23514") return fallo("Los datos del pago no cumplen las reglas", 400);
    return fallo("No se pudo registrar el pago", 503);
  }
}
