import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { editarPropiedad } from "@/lib/propiedades-servicio";
import {
  obtenerAgenteDeRequest,
  agenteTienePropiedad,
  leerJsonLimitado
} from "@/lib/autorizacion-agente";
import {
  validarEdicionPropiedad,
  esquemaDatosDinamicos,
  completarDatosDinamicos
} from "@/lib/validacion-propiedad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status = 400) =>
  NextResponse.json({ error }, { status });

export async function GET(request, { params }) {
  try {
    const agente = await obtenerAgenteDeRequest(request);
    if (!agente) return fallo("No autorizado", 401);

    const { id } = await params;
    if (typeof id !== "string" || !/^[1-9]\d{0,18}$/.test(id))
      return fallo("ID invalido");

    const [propiedad] = await sql`
      SELECT
        p.id, p.titulo, p.tipo, p.descripcion,
        p.departamento, p.ciudad, p.zona, p.direccion_privada,
        p.geo_place_id, p.latitud, p.longitud,
        p.estado_publicacion, p.estado_comercial,
        p.tipo_operacion, p.precio, p.moneda,
        p.dormitorios, p.banos, p.parqueos,
        p.superficie_terreno_m2, p.superficie_construida_m2,
        p.proyecto_id, p.detalle_dinamico
      FROM public.propiedades p
      WHERE p.id = ${id}
        AND EXISTS (
          SELECT 1
          FROM public.agente_propiedades ap
          JOIN public.agentes a ON a.id = ap.agente_id
          WHERE ap.agente_id = ${agente.id}
            AND ap.propiedad_id = p.id
            AND a.estado = 'activo'
        )
      LIMIT 1
    `;

    if (!propiedad)
      return fallo("Propiedad no encontrada o no asignada", 404);

    const operaciones = await sql`
      SELECT tipo_operacion, precio, moneda, es_principal, activa, condiciones
      FROM public.propiedad_operaciones
      WHERE propiedad_id = ${id}
      ORDER BY es_principal DESC, tipo_operacion
    `;

    const fotos = await sql`
      SELECT id, secure_url, es_portada
      FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}
      ORDER BY es_portada DESC, orden, id
      LIMIT 30
    `;

    return NextResponse.json(
      { propiedad, operaciones, fotos },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    console.error("Error al cargar propiedad (agente):", e);
    return fallo("No se pudo cargar la ficha", 503);
  }
}

export async function PUT(request, { params }) {
  try {
    const agente = await obtenerAgenteDeRequest(request);
    if (!agente) return fallo("No autorizado", 401);

    if (request.headers.get("origin") !== new URL(request.url).origin)
      return fallo("Origen no permitido", 403);

    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return fallo("Se requiere JSON", 415);

    const { id } = await params;
    if (typeof id !== "string" || !/^[1-9]\d{0,18}$/.test(id))
      return fallo("ID invalido");

    if (!(await agenteTienePropiedad(agente.id, id)))
      return fallo("Propiedad no encontrada o no asignada", 404);

    const lectura = await leerJsonLimitado(request);
    if (!lectura.ok) return fallo(lectura.error, lectura.status);

    const datos = lectura.datos;
    if (!datos || typeof datos !== "object" || Array.isArray(datos))
      return fallo("Datos incorrectos");

    const tipoEd = typeof datos.tipo === "string" ? datos.tipo.trim() : "";

    const dinamica = esquemaDatosDinamicos(tipoEd).safeParse(
      completarDatosDinamicos(tipoEd, {
        operaciones: datos.operaciones,
        detalle: datos.detalle ?? {}
      })
    );

    if (!dinamica.success) {
      const i = dinamica.error.issues[0];
      return fallo(
        "Dato dinámico inválido: " +
        (i?.path?.join(".") || "datos") + ". " + (i?.message || "")
      );
    }

    const { operaciones, detalle } = dinamica.data;
    const principal = operaciones.find(o => o.es_principal);

    const validacion = validarEdicionPropiedad.safeParse({
      ...datos,
      tipo_operacion: principal.tipo_operacion,
      precio: String(principal.precio),
      moneda: principal.moneda
    });

    if (!validacion.success) {
      const campo = validacion.error.issues[0]?.path?.[0] || "datos";
      return fallo("Dato invalido: " + campo);
    }

    const p = { ...validacion.data, operaciones, detalle };

    const actualizada = await editarPropiedad(sql, id, p, agente.id);
    if (!actualizada)
      return fallo("Propiedad no encontrada o no asignada", 404);

    return NextResponse.json({
      ok: true,
      id: String(actualizada.id),
      mensaje: "Propiedad actualizada correctamente"
    });

  } catch (e) {
    const bloqueo = {
      PG010: "No se puede marcar reservada sin una reserva activa",
      PG011: "No se puede marcar vendida sin una venta vigente",
      PG012: "Cancela la reserva antes de cambiar el estado",
      PG013: "Anula la venta antes de cambiar el estado",
      PG014: "Operaciones bloqueadas por una reserva o venta vigente"
    };
    console.error("Error al actualizar propiedad (agente):", e);
    if (e?.code === "23505")
      return fallo("La propiedad ya tiene otra operación de ese tipo", 409);
    if (bloqueo[e?.code]) return fallo(bloqueo[e.code], 409);
    return fallo("No se pudo actualizar la propiedad", 503);
  }
}
