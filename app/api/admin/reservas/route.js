import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarReserva } from "@/lib/validacion-reserva";
import { liberarReservasVencidas } from "@/lib/liberar-reservas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } =
    await leerAdminJson(
      request,
      validarReserva,
      "Datos de reserva inválidos"
    );

  if (respuesta) return respuesta;

  try {
    await liberarReservasVencidas();

    const [r] = await sql`
      WITH propiedad AS (
        SELECT pr.id, pr.precio, pr.moneda
        FROM public.propiedades pr
        WHERE pr.id = ${p.propiedad_id}::bigint
          AND pr.estado_comercial = 'disponible'
          AND pr.tipo_operacion = 'venta'
          AND ${p.anticipo}::numeric <= pr.precio
        FOR UPDATE
      ),

      nueva_reserva AS (
        INSERT INTO public.reservas (
          propiedad_id,
          cliente_id,
          agente_id,
          anticipo,
          moneda,
          vence_en,
          notas,
          metodo_anticipo
        )
        SELECT
          pr.id,
          ${p.cliente_id}::bigint,
          ${p.agente_id}::bigint,
          ${p.anticipo}::numeric,
          pr.moneda,
          ${p.vence_en}::date,
          ${p.notas}::text,
          ${p.metodo_anticipo}::text
        FROM propiedad pr
        RETURNING
          id, propiedad_id, anticipo,
          moneda, metodo_anticipo
      ),

      marcar_propiedad AS (
        UPDATE public.propiedades pr
        SET
          estado_comercial = 'reservada',
          actualizado_en = NOW()
        FROM nueva_reserva r
        WHERE pr.id = r.propiedad_id
          AND pr.estado_comercial = 'disponible'
        RETURNING pr.id
      ),

      ingreso AS (
        INSERT INTO public.movimientos_reserva (
          reserva_id,
          tipo,
          monto,
          moneda,
          metodo,
          fecha_movimiento,
          notas
        )
        SELECT
          r.id,
          'ingreso_anticipo',
          r.anticipo,
          r.moneda,
          r.metodo_anticipo,
          (NOW() AT TIME ZONE 'America/La_Paz')::date,
          'Anticipo recibido al registrar la reserva'
        FROM nueva_reserva r
        WHERE r.anticipo > 0
        RETURNING reserva_id
      )

      SELECT r.id
      FROM nueva_reserva r
      JOIN marcar_propiedad mp
        ON mp.id = r.propiedad_id
      LEFT JOIN ingreso i
        ON i.reserva_id = r.id
    `;

    if (!r) {
      return NextResponse.json(
        {
          error: "La propiedad no está disponible o el anticipo supera su precio"
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        id: String(r.id),
        mensaje: "Reserva registrada y anticipo contabilizado correctamente"
      },
      { status: 201 }
    );

  } catch (e) {
    console.error("Error al registrar reserva:", e);

    if (e?.code === "23505") {
      return NextResponse.json(
        { error: "La propiedad ya tiene una reserva activa o el anticipo ya fue registrado" },
        { status: 409 }
      );
    }

    if (e?.code === "23503") {
      return NextResponse.json(
        { error: "Cliente o agente no existe" },
        { status: 400 }
      );
    }

    if (e?.code === "23514") {
      return NextResponse.json(
        { error: "La fecha o los datos de la reserva no son válidos" },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "No se pudo registrar la reserva" },
      { status: 503 }
    );
  }
}
