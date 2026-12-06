// Edicion unica de propiedades: operacion principal y ficha en una sola transaccion.
// agenteId null/undefined = admin. Con agenteId solo edita si esta asignada y el agente esta activo.
export async function editarPropiedad(sql, id, p, agenteId = null) {
  const esAdmin = agenteId === null || agenteId === undefined;
  const ag = esAdmin ? null : agenteId;

  const [, [actualizada]] = await sql.transaction([
    sql`
      UPDATE public.propiedad_operaciones po
      SET
        tipo_operacion = ${p.tipo_operacion},
        precio = ${p.precio}::numeric,
        moneda = ${p.moneda},
        actualizado_en = NOW()
      WHERE po.propiedad_id = ${id}
        AND po.es_principal = true
        AND (
          po.tipo_operacion IS DISTINCT FROM ${p.tipo_operacion}
          OR po.precio IS DISTINCT FROM ${p.precio}::numeric
          OR po.moneda IS DISTINCT FROM ${p.moneda}
        )
        AND (
          ${esAdmin}::boolean
          OR (
            EXISTS (
              SELECT 1 FROM public.agente_propiedades ap
              WHERE ap.agente_id = ${ag} AND ap.propiedad_id = po.propiedad_id
            )
            AND EXISTS (
              SELECT 1 FROM public.agentes a
              WHERE a.id = ${ag} AND a.estado = 'activo'
            )
          )
        )
    `,
    sql`
      UPDATE public.propiedades pr
      SET
        titulo = ${p.titulo},
        tipo = ${p.tipo},
        descripcion = ${p.descripcion},
        departamento = ${p.departamento},
        ciudad = ${p.ciudad},
        zona = ${p.zona},
        direccion_privada = ${p.direccion_privada},
        geo_place_id = ${p.geo_place_id},
        latitud = ${p.latitud},
        longitud = ${p.longitud},
        estado_publicacion = ${p.estado_publicacion},
        estado_comercial = ${p.estado_comercial},
        dormitorios = ${p.dormitorios},
        banos = ${p.banos},
        parqueos = ${p.parqueos},
        superficie_terreno_m2 = ${p.superficie_terreno_m2},
        superficie_construida_m2 = ${p.superficie_construida_m2},
        proyecto_id = CASE WHEN ${esAdmin}::boolean THEN ${p.proyecto_id ?? null} ELSE pr.proyecto_id END,
        actualizado_en = NOW()
      WHERE pr.id = ${id}
        AND (
          ${esAdmin}::boolean
          OR (
            EXISTS (
              SELECT 1 FROM public.agente_propiedades ap
              WHERE ap.agente_id = ${ag} AND ap.propiedad_id = pr.id
            )
            AND EXISTS (
              SELECT 1 FROM public.agentes a
              WHERE a.id = ${ag} AND a.estado = 'activo'
            )
          )
        )
      RETURNING pr.id
    `
  ]);

  return actualizada;
}
