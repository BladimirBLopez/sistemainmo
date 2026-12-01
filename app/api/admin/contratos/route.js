import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarContrato } from "@/lib/validacion-contrato";
import { armarContenidoContrato } from "@/lib/contenido-contrato";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status) => NextResponse.json({ error }, { status });

const clientePorId = async id => {
  if (!id) return null;
  const [c] = await sql`
    SELECT id::text AS id, nombre_completo, tipo_documento, numero_documento,
           telefono, email, ciudad, direccion
    FROM public.clientes WHERE id = ${id}::bigint`;
  return c || null;
};

export async function POST(request) {
  const { respuesta, datos: p } =
    await leerAdminJson(request, validarContrato, "Datos de contrato inválidos");
  if (respuesta) return respuesta;

  try {
    let o;
    if (p.tipo === "contrato_reserva") {
      const [r] = await sql`
        SELECT r.id::text AS origen_id, r.estado, r.moneda AS moneda_reserva,
               r.anticipo::text AS anticipo, r.metodo_anticipo,
               r.fecha_reserva::text AS fecha_reserva, r.vence_en::text AS vence_en,
               r.cliente_id::text AS comprador_id, r.agente_id::text AS agente_id,
               (pr.precio - r.anticipo)::text AS saldo, pr.precio::text AS precio,
               pr.moneda, pr.tipo_operacion, pr.id::text AS propiedad_id,
               pr.titulo, pr.tipo AS tipo_propiedad, pr.departamento, pr.ciudad, pr.zona,
               pr.direccion_privada, pr.superficie_terreno_m2::text AS terreno,
               pr.superficie_construida_m2::text AS construida,
               pr.propietario_id::text AS vendedor_id
        FROM public.reservas r JOIN public.propiedades pr ON pr.id = r.propiedad_id
        WHERE r.id = ${p.reserva_id}::bigint`;
      if (!r) return fallo("La reserva no existe", 404);
      if (!["activa", "convertida"].includes(r.estado))
        return fallo("Solo se genera contrato de reservas activas o convertidas", 409);
      if (r.moneda_reserva !== r.moneda)
        return fallo("La moneda del anticipo no coincide con la de la propiedad", 409);
      if (Number(r.saldo) < 0)
        return fallo("El anticipo supera el precio de la propiedad", 409);
      o = { ...r, cuotas: [], modalidad: null, venta_id: null, reserva_id: r.origen_id };
    } else {
      const [v] = await sql`
        SELECT v.id::text AS origen_id, v.estado, v.modalidad, v.fecha_venta::text AS fecha_venta,
               v.cliente_id::text AS comprador_id, v.agente_id::text AS agente_id,
               v.reserva_id::text AS reserva_id,
               v.precio_total::text AS precio, v.moneda,
               COALESCE((SELECT SUM(c.monto) FROM public.cuotas c
                         WHERE c.venta_id = v.id AND c.concepto IN ('anticipo','inicial')), 0)::text AS anticipo,
               (v.precio_total - COALESCE((SELECT SUM(c.monto) FROM public.cuotas c
                         WHERE c.venta_id = v.id AND c.concepto IN ('anticipo','inicial')), 0))::text AS saldo,
               pr.id::text AS propiedad_id, pr.titulo, pr.tipo AS tipo_propiedad,
               pr.departamento, pr.ciudad, pr.zona, pr.direccion_privada,
               pr.superficie_terreno_m2::text AS terreno,
               pr.superficie_construida_m2::text AS construida,
               pr.propietario_id::text AS vendedor_id
        FROM public.ventas v JOIN public.propiedades pr ON pr.id = v.propiedad_id
        WHERE v.id = ${p.venta_id}::bigint`;
      if (!v) return fallo("La venta no existe", 404);
      if (!["activa", "completada"].includes(v.estado))
        return fallo("Solo se genera contrato de ventas activas o completadas", 409);
      const cuotas = await sql`
        SELECT numero, concepto, monto::text AS monto, vence_en::text AS vence_en
        FROM public.cuotas WHERE venta_id = ${p.venta_id}::bigint ORDER BY numero`;
      o = { ...v, cuotas, venta_id: v.origen_id };
    }

    const [comprador, vendedor] = await Promise.all([
      clientePorId(o.comprador_id), clientePorId(o.vendedor_id)
    ]);
    if (!comprador) return fallo("El comprador no existe", 409);

    const lugar = p.lugar_firma || o.ciudad || null;
    const propiedad = {
      id: o.propiedad_id, titulo: o.titulo, tipo_propiedad: o.tipo_propiedad,
      departamento: o.departamento, ciudad: o.ciudad, zona: o.zona,
      direccion_privada: o.direccion_privada, terreno: o.terreno, construida: o.construida
    };
    const contenido = armarContenidoContrato({
      tipo: p.tipo, lugar, observaciones: p.observaciones,
      comprador, vendedor, propiedad,
      moneda: o.moneda, precio: o.precio, anticipo: o.anticipo, saldo: o.saldo,
      metodo_anticipo: o.metodo_anticipo, fecha_reserva: o.fecha_reserva, vence_en: o.vence_en,
      modalidad: o.modalidad, cuotas: o.cuotas
    });
    const formaPago = JSON.stringify({
      modalidad: o.modalidad, moneda: o.moneda, precio_total: o.precio,
      anticipo: o.anticipo, saldo: o.saldo, metodo_anticipo: o.metodo_anticipo || null,
      cuotas: o.cuotas
    });
    const datos = JSON.stringify({ comprador, vendedor, propiedad, agente_id: o.agente_id });

    const [fila] = await sql`
      WITH nuevo AS (
        INSERT INTO public.contratos
          (tipo, propiedad_id, comprador_id, vendedor_id, agente_id, venta_id, reserva_id,
           moneda, precio_total, anticipo, saldo, forma_pago_snapshot, datos_snapshot,
           contenido_snapshot, lugar_firma, observaciones)
        SELECT ${p.tipo}::text, ${o.propiedad_id}::bigint, ${o.comprador_id}::bigint,
               ${o.vendedor_id}::bigint, ${o.agente_id}::bigint,
               ${p.tipo === "contrato_reserva" ? null : o.venta_id}::bigint,
               ${p.tipo === "contrato_reserva" ? o.reserva_id : null}::bigint,
               ${o.moneda}::text, ${o.precio}::numeric, ${o.anticipo}::numeric, ${o.saldo}::numeric,
               ${formaPago}::jsonb, ${datos}::jsonb, ${contenido}::text,
               ${lugar}::text, ${p.observaciones}::text
        WHERE NOT EXISTS (
          SELECT 1 FROM public.contratos c
          WHERE c.tipo = ${p.tipo}::text AND c.estado <> 'anulado'
            AND ((${p.reserva_id}::bigint IS NOT NULL AND c.reserva_id = ${p.reserva_id}::bigint)
              OR (${p.venta_id}::bigint IS NOT NULL AND c.venta_id = ${p.venta_id}::bigint)))
        RETURNING id, codigo, estado)
      INSERT INTO public.contrato_eventos (contrato_id, evento, estado_nuevo, actor_tipo, detalle)
      SELECT id, 'creado', estado, 'admin',
             jsonb_build_object('codigo', codigo, 'tipo', ${p.tipo}::text)
      FROM nuevo
      RETURNING contrato_id::text AS id, detalle->>'codigo' AS codigo`;

    if (!fila) return fallo("Ya existe un contrato vigente de este tipo para ese origen", 409);
    return NextResponse.json(
      { ok: true, id: fila.id, codigo: fila.codigo, mensaje: "Contrato registrado como borrador" },
      { status: 201 });
  } catch (e) {
    if (e?.code === "23505") return fallo("El contrato ya existe", 409);
    if (e?.code === "23503") return fallo("Alguna referencia del contrato no existe", 400);
    if (e?.code === "23514") return fallo("Los datos del contrato no cumplen las reglas", 400);
    if (e?.code === "P0001") return fallo(String(e.message).slice(0, 200), 409);
    console.error("contratos POST:", e?.code, e?.message);
    return fallo("No se pudo registrar el contrato", 503);
  }
}
