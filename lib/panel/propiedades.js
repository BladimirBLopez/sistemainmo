import { sql } from "@/lib/db";
import { editarPropiedad } from "@/lib/propiedades-servicio";
import { prepararEdicion } from "@/lib/preparar-edicion";
import {
  error, idValido, noEncontrado, responder
} from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";

// Ficha de una propiedad: el admin ve y edita cualquiera; el
// asesor solo las asignadas a el (y si sigue activo).

const BLOQUEOS = {
  PG010: "No se puede marcar reservada sin una reserva activa",
  PG011: "No se puede marcar vendida sin una venta vigente",
  PG012: "Cancela la reserva antes de cambiar el estado",
  PG013: "Anula la venta antes de cambiar el estado",
  PG014: "Operaciones bloqueadas por una reserva o venta vigente"
};

export async function verPropiedad(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  try {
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
        AND (
          ${actor.alcance}::bigint IS NULL
          OR EXISTS (
            SELECT 1
            FROM public.agente_propiedades ap
            JOIN public.agentes a ON a.id = ap.agente_id
            WHERE ap.agente_id = ${actor.alcance}::bigint
              AND ap.propiedad_id = p.id
              AND a.estado = 'activo'
          )
        )
      LIMIT 1
    `;

    if (!propiedad) {
      return noEncontrado(actor, "Propiedad no encontrada", "asignada");
    }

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

    return responder({ propiedad, operaciones, fotos });
  } catch (e) {
    console.error("Error al cargar propiedad:", actor.tipo, e?.code);
    return error("No se pudo cargar la ficha", 503);
  }
}

export async function guardarPropiedad(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  const { datos, respuesta } = await leerCambio(request, 65536);
  if (respuesta) return respuesta;

  const prep = prepararEdicion(datos);
  if (!prep.ok) return error(prep.error);

  try {
    const actualizada = await editarPropiedad(sql, id, prep.p, actor.alcance);

    if (!actualizada) {
      return noEncontrado(actor, "Propiedad no encontrada", "asignada");
    }

    return responder({
      ok: true,
      id: String(actualizada.id),
      mensaje: "Propiedad actualizada correctamente"
    });
  } catch (e) {
    console.error("Error al actualizar propiedad:", actor.tipo, e?.code);

    if (e?.code === "23505") {
      return error("La propiedad ya tiene otra operación de ese tipo", 409);
    }

    if (BLOQUEOS[e?.code]) return error(BLOQUEOS[e.code], 409);

    return error("No se pudo actualizar la propiedad", 503);
  }
}
