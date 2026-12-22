import { sql } from "@/lib/db";
import { calcularCompatibilidad, tieneCriteriosMatching } from "@/lib/matching-leads";
import { responder, error, noEncontrado, idValido } from "@/lib/panel/actor";

// Inmuebles que encajan con lo que busca un interesado.
// Admin: todos los publicados. Asesor: solo sus leads y sus inmuebles.
export async function verCoincidencias(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  try {
    const [lead] = await sql`
      SELECT id, propiedad_id, tipo_operacion, tipo_inmueble,
             departamento, ciudad, zona,
             presupuesto_min, presupuesto_max, moneda
      FROM public.leads
      WHERE id = ${id}
        AND (${actor.alcance}::bigint IS NULL OR agente_id = ${actor.alcance}::bigint)
      LIMIT 1
    `;

    if (!lead) return noEncontrado(actor, "Lead no encontrado");

    const propiedades = await sql`
      SELECT
        p.id, p.titulo, p.tipo,
        o.tipo_operacion, o.precio, o.moneda, o.es_principal,
        p.departamento, p.ciudad, p.zona,
        p.dormitorios, p.banos, p.parqueos,
        p.superficie_terreno_m2, p.superficie_construida_m2,
        foto.secure_url AS foto_url
      FROM public.propiedades p
      LEFT JOIN LATERAL (
        SELECT pi.secure_url
        FROM public.propiedad_imagenes pi
        WHERE pi.propiedad_id = p.id
        ORDER BY pi.es_portada DESC, pi.id DESC
        LIMIT 1
      ) foto ON TRUE
      INNER JOIN public.propiedad_operaciones o
        ON o.propiedad_id = p.id AND o.activa
      WHERE p.estado_publicacion = 'publicada'
        AND p.estado_comercial = 'disponible'
        AND (
          ${actor.alcance}::bigint IS NULL
          OR EXISTS (
            SELECT 1 FROM public.agente_propiedades ap
            WHERE ap.propiedad_id = p.id AND ap.agente_id = ${actor.alcance}::bigint
          )
        )
      ORDER BY p.id DESC, o.es_principal DESC
    `;

    // Una fila por inmueble: la operación que mejor encaja.
    const mejores = new Map();
    for (const p of propiedades) {
      const c = calcularCompatibilidad(lead, p);
      const k = String(p.id);
      const actual = mejores.get(k);
      if (!actual || (c.compatibilidad ?? -1) > (actual.compatibilidad ?? -1)) {
        mejores.set(k, {
          ...p,
          ...c,
          id: k,
          vinculada: k === String(lead.propiedad_id)
        });
      }
    }

    const resultados = [...mejores.values()]
      .sort((a, b) => (b.compatibilidad ?? -1) - (a.compatibilidad ?? -1));

    return responder({
      ok: true,
      total: resultados.length,
      sin_criterios: !tieneCriteriosMatching(lead),
      resultados: resultados.slice(0, 30)
    });
  } catch (e) {
    console.error("coincidencias:", actor.tipo, e?.code, e?.message);
    return error("No se pudieron calcular las coincidencias", 503);
  }
}
