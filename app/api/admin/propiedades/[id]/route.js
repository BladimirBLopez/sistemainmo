import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { editarPropiedad } from "@/lib/propiedades-servicio";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { prepararEdicion } from "@/lib/preparar-edicion";
import { eliminarPropiedad } from "@/lib/eliminar-propiedad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status = 400) =>
  NextResponse.json({ error }, { status });

export async function GET(request, { params }) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!(await verificarSesion(token))) return fallo("No autorizado", 401);

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) return fallo("ID invalido");

  try {
    const [propiedad] = await sql`
      SELECT id, titulo, tipo, descripcion,
        departamento, ciudad, zona, direccion_privada,
        geo_place_id, latitud, longitud,
        estado_publicacion, estado_comercial,
        tipo_operacion, precio, moneda,
        dormitorios, banos, parqueos,
        superficie_terreno_m2, superficie_construida_m2,
        proyecto_id, detalle_dinamico
      FROM public.propiedades
      WHERE id = ${id}
      LIMIT 1
    `;

    if (!propiedad) return fallo("Propiedad no encontrada", 404);

    const operaciones = await sql`
      SELECT tipo_operacion, precio, moneda, es_principal, activa, condiciones
      FROM public.propiedad_operaciones
      WHERE propiedad_id = ${id}
      ORDER BY es_principal DESC, tipo_operacion
    `;

    const fotos = await sql`
      SELECT id, secure_url, es_portada, ambiente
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
    console.error("Error al cargar propiedad:", e);
    return fallo("No se pudo cargar la ficha", 503);
  }
}

export async function PUT(request, { params }) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!(await verificarSesion(token))) return fallo("No autorizado", 401);

  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fallo("Origen no permitido", 403);

  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return fallo("Se requiere JSON", 415);

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) return fallo("ID invalido");

  let datos;

  try {
    const lector = request.body?.getReader();
    if (!lector) return fallo("Solicitud vacia");

    const partes = [];
    let total = 0;

    while (true) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      if (total > 65536) {
        await lector.cancel().catch(() => {});
        return fallo("Solicitud demasiado grande", 413);
      }
      partes.push(Buffer.from(value));
    }

    datos = JSON.parse(Buffer.concat(partes).toString("utf8"));
  } catch {
    return fallo("Datos incorrectos");
  }

  if (!datos || typeof datos !== "object" || Array.isArray(datos))
    return fallo("Datos incorrectos");

  const prep = prepararEdicion(datos);
  if (!prep.ok) return fallo(prep.error);
  const p = prep.p;

  try {
    const actualizada = await editarPropiedad(sql, id, p);
    if (!actualizada) return fallo("Propiedad no encontrada", 404);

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
    console.error("Error al actualizar propiedad:", e);
    if (e?.code === "23505")
      return fallo("La propiedad ya tiene otra operación de ese tipo", 409);
    if (bloqueo[e?.code]) return fallo(bloqueo[e.code], 409);
    return fallo("No se pudo actualizar la propiedad", 503);
  }
}

export async function DELETE(request, { params }) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!(await verificarSesion(token)))
    return fallo("No autorizado", 401);
  if (request.headers.get("origin") !==
      new URL(request.url).origin)
    return fallo("Origen no permitido", 403);
  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id))
    return fallo("ID invalido");
  return eliminarPropiedad(id);
}
