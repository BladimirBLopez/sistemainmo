import { sql } from "@/lib/db";

// Proyectos de la constructora en la web publica. Un proyecto
// aparece cuando tiene al menos una unidad publicada (no hace
// falta marcarlo aparte: se publica al publicar sus unidades).



export async function listarProyectosPublicos(limite = 12) {
  return sql`
    SELECT p.id::text AS id, p.nombre, p.tipo, p.ciudad, p.zona, p.estado,
      p.avance_porcentaje AS avance, p.fecha_fin_estimada::text AS entrega,
      COUNT(u.id)::int AS unidades,
      COUNT(u.id) FILTER (WHERE u.estado_comercial = 'disponible')::int AS disponibles,
      (ARRAY_AGG(u.precio ORDER BY u.precio) FILTER (WHERE u.estado_comercial = 'disponible'))[1]::text AS desde,
      (ARRAY_AGG(u.moneda ORDER BY u.precio) FILTER (WHERE u.estado_comercial = 'disponible'))[1] AS moneda,
      (SELECT i.secure_url FROM public.propiedad_imagenes i
       JOIN public.propiedades x ON x.id = i.propiedad_id
       WHERE x.proyecto_id = p.id AND x.estado_publicacion = 'publicada'
       ORDER BY i.es_portada DESC, i.orden, i.id LIMIT 1) AS foto
    FROM public.proyectos p
    JOIN public.propiedades u
      ON u.proyecto_id = p.id AND u.estado_publicacion = 'publicada'
    WHERE p.estado <> 'cancelado'
    GROUP BY p.id
    ORDER BY (p.estado = 'terminado'), p.actualizado_en DESC
    LIMIT ${limite}
  `;
}

export async function obtenerProyectoPublico(id) {
  if (!/^[1-9]\d{0,18}$/.test(String(id))) return null;

  const [proyecto] = await sql`
    SELECT p.id::text AS id, p.nombre, p.descripcion, p.tipo,
      p.departamento, p.ciudad, p.zona, p.estado,
      p.avance_porcentaje AS avance,
      p.fecha_inicio::text AS inicio, p.fecha_fin_estimada::text AS entrega,
      p.fecha_fin_real::text AS entregado
    FROM public.proyectos p
    WHERE p.id = ${id}::bigint
      AND p.estado <> 'cancelado'
      AND EXISTS (
        SELECT 1 FROM public.propiedades u
        WHERE u.proyecto_id = p.id AND u.estado_publicacion = 'publicada'
      )
  `;

  if (!proyecto) return null;

  const [unidades, etapas] = await Promise.all([
    sql`
      SELECT u.id::text AS id, u.titulo, u.tipo, u.tipo_operacion,
        u.precio::text AS precio, u.moneda, u.estado_comercial AS estado,
        u.dormitorios, u.banos,
        COALESCE(u.superficie_construida_m2, u.superficie_terreno_m2)::text AS superficie,
        (SELECT i.secure_url FROM public.propiedad_imagenes i
         WHERE i.propiedad_id = u.id
         ORDER BY i.es_portada DESC, i.orden, i.id LIMIT 1) AS foto
      FROM public.propiedades u
      WHERE u.proyecto_id = ${id}::bigint
        AND u.estado_publicacion = 'publicada'
        AND u.estado_comercial IN ('disponible', 'reservada', 'vendida')
      ORDER BY (u.estado_comercial <> 'disponible'), u.precio
    `,
    sql`
      SELECT nombre, estado, avance_porcentaje AS avance
      FROM public.proyecto_etapas
      WHERE proyecto_id = ${id}::bigint
      ORDER BY orden, id
    `
  ]);

  return { ...proyecto, unidades, etapas };
}
