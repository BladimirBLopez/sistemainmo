import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarVenta } from "@/lib/validacion-venta";
import { liberarReservasVencidas } from "@/lib/liberar-reservas";
import { planCuotas } from "@/lib/plan-cuotas";
import { COOKIE_NAME } from "@/lib/auth";
import { invitarSiCorresponde } from "@/lib/invitaciones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request) {
  const { respuesta, datos: p } =
    await leerAdminJson(request, validarVenta, "Datos de venta inválidos");
  if (respuesta) return respuesta;

  try {
    await liberarReservasVencidas();
    const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
    const [prop] = await sql`
      SELECT precio::text AS precio, moneda, tipo_operacion, estado_comercial
      FROM public.propiedades WHERE id = ${p.propiedad_id}::bigint`;
    if (!prop) return fallo("La propiedad no existe", 404);
    if (prop.tipo_operacion !== "venta")
      return fallo("Solo se venden propiedades con operación de venta", 409);
    const esperado = p.reserva_id ? "reservada" : "disponible";
    if (prop.estado_comercial !== esperado)
      return fallo(p.reserva_id
        ? "La propiedad no está reservada"
        : "La propiedad no está disponible (si está reservada, usa su reserva)", 409);

    let anticipo = "0", fechaReserva = hoy, metodoAnticipo = "efectivo", agenteId = p.agente_id;
    if (p.reserva_id) {
      const [r] = await sql`
        SELECT propiedad_id::text AS propiedad_id, cliente_id::text AS cliente_id,
               anticipo::text AS anticipo, estado, agente_id::text AS agente_id,
               fecha_reserva::text AS fecha_reserva, metodo_anticipo
        FROM public.reservas WHERE id = ${p.reserva_id}::bigint`;
      if (!r || r.estado !== "activa" || r.propiedad_id !== p.propiedad_id
          || r.cliente_id !== p.cliente_id)
        return fallo("La reserva no está activa o no es de este cliente y propiedad", 409);
      anticipo = r.anticipo;
      fechaReserva = r.fecha_reserva;
      metodoAnticipo = r.metodo_anticipo;
      agenteId = p.agente_id || r.agente_id;
    }
    const precio = p.precio_total || prop.precio;
    const plan = planCuotas({
      modalidad: p.modalidad, precioTotal: precio, anticipo,
      inicial: p.inicial, numCuotas: p.num_cuotas,
      fechaVenta: hoy, primerVencimiento: p.primer_vencimiento
    });
    if (plan.error) return fallo(plan.error, 400);
    const items = JSON.stringify(plan.items.map(i =>
      i.concepto === "anticipo" ? { ...i, vence_en: fechaReserva } : i));

    const resultados = await sql.transaction([
      sql`
        SELECT 1 / (SELECT COUNT(*) FROM (
          SELECT 1 FROM public.propiedades
          WHERE id = ${p.propiedad_id}::bigint
            AND tipo_operacion = 'venta'
            AND estado_comercial = ${esperado}
            AND precio = ${prop.precio}::numeric
            AND moneda = ${prop.moneda}
            AND (${p.reserva_id}::bigint IS NULL OR EXISTS (
              SELECT 1 FROM public.reservas r
              WHERE r.id = ${p.reserva_id}::bigint AND r.estado = 'activa'
                AND r.propiedad_id = ${p.propiedad_id}::bigint
                AND r.cliente_id = ${p.cliente_id}::bigint
                AND r.anticipo = ${anticipo}::numeric))
          FOR UPDATE) q)::int AS ok`,
      sql`
        INSERT INTO public.ventas
          (propiedad_id, cliente_id, agente_id, reserva_id, modalidad,
           precio_total, moneda, fecha_venta, comision_porcentaje, notas)
        VALUES (${p.propiedad_id}::bigint, ${p.cliente_id}::bigint,
                ${agenteId}::bigint, ${p.reserva_id}::bigint, ${p.modalidad},
                ${precio}::numeric, ${prop.moneda}, ${hoy}::date,
                ${p.comision_porcentaje}::numeric, ${p.notas})
        RETURNING id`,
      sql`
        INSERT INTO public.cuotas (venta_id, numero, concepto, monto, vence_en)
        SELECT v.id, c.numero, c.concepto, c.monto::numeric, c.vence_en::date
        FROM jsonb_to_recordset(${items}::jsonb)
          AS c(numero int, concepto text, monto text, vence_en text),
          (SELECT id FROM public.ventas
           WHERE propiedad_id = ${p.propiedad_id}::bigint
             AND estado IN ('activa','completada')) v`,
      sql`
        INSERT INTO public.pagos
          (venta_id, cuota_id, monto, moneda, metodo, fecha_pago, notas)
        SELECT c.venta_id, c.id, c.monto, v.moneda, ${metodoAnticipo}::text,
               ${fechaReserva}::date, 'Anticipo de la reserva'
        FROM public.cuotas c JOIN public.ventas v ON v.id = c.venta_id
        WHERE v.propiedad_id = ${p.propiedad_id}::bigint
          AND v.estado IN ('activa','completada')
          AND c.concepto = 'anticipo'`,
      sql`
        UPDATE public.reservas SET estado = 'convertida', estado_anticipo = 'aplicado', actualizado_en = NOW()
        WHERE id = ${p.reserva_id}::bigint AND estado = 'activa'`,
      sql`
        UPDATE public.propiedades SET
          estado_comercial = 'vendida', actualizado_en = NOW()
        WHERE id = ${p.propiedad_id}::bigint`
    ]);
    try {
      const [lead] = await sql`
        SELECT id FROM public.leads
        WHERE cliente_id = ${p.cliente_id}::bigint
          AND estado IN ('negociacion', 'visita_programada')
        ORDER BY COALESCE(propiedad_id = ${p.propiedad_id}::bigint, false) DESC,
                 actualizado_en DESC
        LIMIT 1`;
      if (lead) {
        await sql`
          UPDATE public.leads SET
            estado = 'ganado',
            convertido_en = COALESCE(convertido_en, NOW()),
            actualizado_en = NOW()
          WHERE id = ${lead.id} AND estado IN ('negociacion', 'visita_programada')`;
        await sql`
          INSERT INTO public.lead_actividades
            (lead_id, tipo, titulo, descripcion, estado, completado_en, creado_por_tipo)
          VALUES (${lead.id}, 'nota', 'Venta registrada',
            'El prospecto pasó a Ganado porque se registró una venta.',
            'completada', NOW(), 'admin')`;
      }
    } catch (e) {
      console.error("venta -> lead ganado:", e?.code, e?.message);
    }
    // El comprador queda listo para ver sus cuotas en su portal.
    const invitacion = await invitarSiCorresponde(
      request.cookies.get(COOKIE_NAME)?.value, "cliente", p.cliente_id
    );

    return NextResponse.json(
      { ok: true, id: String(resultados[1][0].id), mensaje: "Venta registrada correctamente", invitacion },
      { status: 201 });
  } catch (e) {
    if (e?.code === "22012")
      return fallo("La propiedad cambió de estado, revisa y vuelve a intentar", 409);
    if (e?.code === "23505")
      return fallo("La propiedad o la reserva ya tiene una venta", 409);
    if (e?.code === "23503")
      return fallo("Cliente o agente no existe", 400);
    if (e?.code === "23514")
      return fallo("Los datos de la venta no cumplen las reglas", 400);
    return fallo("No se pudo registrar la venta", 503);
  }
}
