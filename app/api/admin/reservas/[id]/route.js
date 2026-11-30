import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const motivo = z.union([
  z.string().trim().max(500),
  z.literal(""),
  z.null()
]).transform(v => v || null);

const validarAccion = z.object({
  accion: z.literal("cancelar"),
  motivo: motivo.default(null)
});

export async function PATCH(request, { params }) {
  const { id } = await params;

  if (!/^[1-9]\d{0,17}$/.test(String(id))) {
    return NextResponse.json(
      { error: "ID inválido" },
      { status: 400 }
    );
  }

  const { respuesta, datos: p } =
    await leerAdminJson(
      request,
      validarAccion,
      "Acción de reserva inválida"
    );

  if (respuesta) return respuesta;

  try {
    const [resultado] = await sql`
      WITH cancelada AS (
        UPDATE public.reservas
        SET
          estado = 'cancelada',
          motivo_cancelacion = ${p.motivo},
          estado_anticipo = CASE
            WHEN anticipo > 0 THEN 'devuelto'
            ELSE estado_anticipo
          END,
          actualizado_en = NOW()
        WHERE id = ${id}::bigint
          AND estado = 'activa'
          AND (
            anticipo = 0
            OR estado_anticipo = 'retenido'
          )
        RETURNING
          id, propiedad_id, anticipo,
          moneda, metodo_anticipo
      ),

      devolucion AS (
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
          id,
          'devolucion_anticipo',
          anticipo,
          moneda,
          metodo_anticipo,
          (NOW() AT TIME ZONE 'America/La_Paz')::date,
          'Devolución íntegra del anticipo al cliente por cancelación de la reserva'
        FROM cancelada
        WHERE anticipo > 0
        RETURNING reserva_id
      ),

      liberar AS (
        UPDATE public.propiedades pr
        SET
          estado_comercial = 'disponible',
          actualizado_en = NOW()
        FROM cancelada c
        WHERE pr.id = c.propiedad_id
          AND pr.estado_comercial = 'reservada'
          AND NOT EXISTS (
            SELECT 1
            FROM public.reservas r
            WHERE r.propiedad_id = pr.id
              AND r.estado = 'activa'
              AND r.id <> c.id
          )
        RETURNING pr.id
      )

      SELECT c.id
      FROM cancelada c
      LEFT JOIN devolucion d ON d.reserva_id = c.id
      LEFT JOIN liberar l ON l.id = c.propiedad_id
    `;

    if (!resultado) {
      const [r] = await sql`
        SELECT estado, estado_anticipo, anticipo::text AS anticipo
        FROM public.reservas
        WHERE id = ${id}::bigint
      `;

      if (!r) {
        return NextResponse.json(
          { error: "La reserva no existe" },
          { status: 404 }
        );
      }

      if (r.estado !== "activa") {
        return NextResponse.json(
          { error: "La reserva ya no está activa" },
          { status: 409 }
        );
      }

      if (Number(r.anticipo) > 0 && r.estado_anticipo !== "retenido") {
        return NextResponse.json(
          { error: "El anticipo no está retenido y no puede devolverse nuevamente" },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "No se pudo cancelar la reserva" },
        { status: 409 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: String(resultado.id),
      mensaje: "Reserva cancelada y devolución del anticipo registrada correctamente"
    });

  } catch (e) {
    console.error("Error al cancelar reserva:", e);

    if (e?.code === "23505") {
      return NextResponse.json(
        { error: "Ya existe un movimiento de devolución para esta reserva" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "No se pudo cancelar la reserva" },
      { status: 503 }
    );
  }
}
