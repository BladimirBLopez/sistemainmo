import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarReserva } from "@/lib/validacion-reserva";
import { liberarReservasVencidas } from "@/lib/liberar-reservas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } =
    await leerAdminJson(request, validarReserva, "Datos de reserva inválidos");
  if (respuesta) return respuesta;

  try {
    await liberarReservasVencidas();
    const resultados = await sql.transaction([
      sql`
        INSERT INTO public.reservas
          (propiedad_id, cliente_id, agente_id, anticipo, moneda, vence_en, notas, metodo_anticipo)
        SELECT p.id, ${p.cliente_id}::bigint, ${p.agente_id}::bigint,
               ${p.anticipo}::numeric, p.moneda, ${p.vence_en}::date, ${p.notas}, ${p.metodo_anticipo}
        FROM public.propiedades p
        WHERE p.id = ${p.propiedad_id}::bigint
          AND p.estado_comercial = 'disponible'
          AND ${p.anticipo}::numeric <= p.precio
        RETURNING id`,
      sql`
        UPDATE public.propiedades SET
          estado_comercial = 'reservada', actualizado_en = NOW()
        WHERE id = ${p.propiedad_id}::bigint
          AND estado_comercial = 'disponible'
          AND EXISTS (
            SELECT 1 FROM public.reservas
            WHERE propiedad_id = ${p.propiedad_id}::bigint AND estado = 'activa')`
    ]);
    const r = resultados[0][0];
    if (!r) {
      return NextResponse.json(
        { error: "La propiedad no está disponible o el anticipo supera el precio" },
        { status: 409 });
    }
    return NextResponse.json(
      { ok: true, id: String(r.id), mensaje: "Reserva registrada correctamente" },
      { status: 201 });
  } catch (e) {
    if (e?.code === "23505")
      return NextResponse.json({ error: "La propiedad ya tiene una reserva activa" }, { status: 409 });
    if (e?.code === "23503")
      return NextResponse.json({ error: "Cliente o agente no existe" }, { status: 400 });
    if (e?.code === "23514")
      return NextResponse.json({ error: "La fecha de vencimiento no es válida" }, { status: 400 });
    return NextResponse.json({ error: "No se pudo registrar la reserva" }, { status: 503 });
  }
}
