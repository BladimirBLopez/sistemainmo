import "server-only";

import { sql } from "@/lib/db";
import { ETIQUETAS_CONTACTO } from "@/lib/contactos-opciones";

// Contactos: una ficha por persona. Lo que es cada una
// (interesado, cliente, propietario) lo calcula la base con
// etiquetas_contacto, segun lo que hizo.
//
// alcance: null para el administrador (todos), o el id del
// asesor: ve los asignados y los de sus consultas
// (agente_ve_contacto).


export async function listarContactos({ alcance = null, q = "", etiqueta = "" }) {
  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const sinActividad = etiqueta === "sin_actividad";
  const filtro = Object.hasOwn(ETIQUETAS_CONTACTO, etiqueta) ? etiqueta : "";

  return sql`
    SELECT * FROM (
      SELECT c.id::text AS id, c.nombre_completo AS nombre, c.telefono, c.email,
             c.ciudad, c.estado, c.creado_en,
             public.etiquetas_contacto(c.id) AS etiquetas,
             (SELECT a.nombre_completo FROM public.leads l
              JOIN public.agentes a ON a.id = l.agente_id
              WHERE l.cliente_id = c.id
              ORDER BY (l.estado NOT IN ('ganado', 'perdido')) DESC, l.creado_en DESC
              LIMIT 1) AS asesor
      FROM public.clientes c
      WHERE (${alcance}::bigint IS NULL OR public.agente_ve_contacto(${alcance}::bigint, c.id))
        AND (
          ${q} = ''
          OR c.nombre_completo ILIKE ${patron}
          OR c.telefono ILIKE ${patron}
          OR COALESCE(c.email, '') ILIKE ${patron}
          OR COALESCE(c.numero_documento, '') ILIKE ${patron}
        )
    ) x
    WHERE (${filtro} = '' OR ${filtro} = ANY(x.etiquetas))
      AND (NOT ${sinActividad}::boolean OR cardinality(x.etiquetas) = 0)
    ORDER BY x.creado_en DESC
    LIMIT 200
  `;
}

export async function resumenContactos(alcance = null) {
  const [r] = await sql`
    SELECT count(*)::int AS total,
      count(*) FILTER (WHERE 'interesado' = ANY(e))::int AS interesados,
      count(*) FILTER (WHERE 'cliente' = ANY(e))::int AS clientes,
      count(*) FILTER (WHERE 'propietario' = ANY(e))::int AS propietarios
    FROM (
      SELECT public.etiquetas_contacto(c.id) AS e
      FROM public.clientes c
      WHERE ${alcance}::bigint IS NULL OR public.agente_ve_contacto(${alcance}::bigint, c.id)
    ) x
  `;
  return r;
}

// Ficha completa: datos, etiquetas, consultas e inmuebles.
export async function obtenerContacto(id, alcance = null) {
  const [contacto] = await sql`
    SELECT c.id::text AS id, c.nombre_completo, c.telefono, c.telefono_secundario, c.email,
           c.tipo_documento, c.numero_documento, c.departamento, c.ciudad, c.zona,
           c.direccion, c.notas, c.estado, c.creado_en,
           public.etiquetas_contacto(c.id) AS etiquetas
    FROM public.clientes c
    WHERE c.id = ${id}::bigint
      AND (${alcance}::bigint IS NULL OR public.agente_ve_contacto(${alcance}::bigint, c.id))
  `;

  if (!contacto) return null;

  const [consultas, inmuebles] = await Promise.all([
    sql`
      SELECT l.id::text AS id, l.estado, l.tipo_operacion, l.tipo_inmueble,
             l.departamento, l.ciudad, l.zona, l.presupuesto_max::text AS presupuesto, l.moneda,
             l.origen, l.creado_en, p.titulo AS propiedad, a.nombre_completo AS asesor,
             (${alcance}::bigint IS NULL OR l.agente_id = ${alcance}::bigint) AS propia
      FROM public.leads l
      LEFT JOIN public.propiedades p ON p.id = l.propiedad_id
      LEFT JOIN public.agentes a ON a.id = l.agente_id
      WHERE l.cliente_id = ${id}::bigint
      ORDER BY (l.estado NOT IN ('ganado', 'perdido')) DESC, l.creado_en DESC
      LIMIT 50
    `,
    // propia: el asesor puede abrir ese inmueble (lo tiene asignado).
    sql`
      SELECT t.*,
        (${alcance}::bigint IS NULL OR EXISTS (
          SELECT 1 FROM public.agente_propiedades ap
          WHERE ap.propiedad_id = t.id::bigint AND ap.agente_id = ${alcance}::bigint
        )) AS propia
      FROM (
        SELECT p.id::text AS id, p.titulo, p.tipo, p.precio::text AS precio, p.moneda,
               'propietario' AS relacion
        FROM public.cliente_propiedades cp
        JOIN public.propiedades p ON p.id = cp.propiedad_id
        WHERE cp.cliente_id = ${id}::bigint AND cp.relacion = 'propietario'
        UNION ALL
        SELECT p.id::text, p.titulo, p.tipo, v.precio_total::text, v.moneda, 'compra'
        FROM public.ventas v
        JOIN public.propiedades p ON p.id = v.propiedad_id
        WHERE v.cliente_id = ${id}::bigint AND v.estado IN ('activa', 'completada')
        UNION ALL
        SELECT p.id::text, p.titulo, p.tipo, p.precio::text, p.moneda, 'reserva'
        FROM public.reservas r
        JOIN public.propiedades p ON p.id = r.propiedad_id
        WHERE r.cliente_id = ${id}::bigint AND r.estado = 'activa'
      ) t
    `
  ]);

  return { ...contacto, consultas, inmuebles };
}
