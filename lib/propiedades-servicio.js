export async function editarPropiedad(sql, id, p, agenteId = null) {
  const esAdmin = agenteId === null || agenteId === undefined;
  const ag = esAdmin ? null : agenteId;

  const [permitida] = await sql`
    SELECT 1 FROM public.propiedades pr
    WHERE pr.id = ${id} AND (
      ${esAdmin}::boolean OR (
        EXISTS (SELECT 1 FROM public.agente_propiedades ap
                WHERE ap.agente_id = ${ag} AND ap.propiedad_id = pr.id)
        AND EXISTS (SELECT 1 FROM public.agentes a
                WHERE a.id = ${ag} AND a.estado = 'activo')))`;
  if (!permitida) return null;

  const opsJson = JSON.stringify(p.operaciones);
  const detalleJson = JSON.stringify(p.detalle ?? {});
  const tipos = p.operaciones.map(o => o.tipo_operacion);
  const principal = p.operaciones.find(o => o.es_principal).tipo_operacion;

  const r = await sql.transaction([
    sql`DELETE FROM public.propiedad_operaciones
        WHERE propiedad_id = ${id}
          AND NOT (tipo_operacion = ANY(${tipos}::text[]))`,
    sql`UPDATE public.propiedad_operaciones
        SET es_principal = false, actualizado_en = NOW()
        WHERE propiedad_id = ${id} AND es_principal
          AND tipo_operacion <> ${principal}`,
    sql`INSERT INTO public.propiedad_operaciones AS po
          (propiedad_id, tipo_operacion, precio, moneda,
           es_principal, activa, condiciones)
        SELECT ${id}::bigint, op.tipo_operacion, op.precio, op.moneda,
               op.es_principal, op.activa, op.condiciones
        FROM jsonb_to_recordset(${opsJson}::jsonb) AS op(
          tipo_operacion text, precio numeric, moneda text,
          es_principal boolean, activa boolean, condiciones jsonb)
        ON CONFLICT (propiedad_id, tipo_operacion) DO UPDATE SET
          precio = EXCLUDED.precio, moneda = EXCLUDED.moneda,
          es_principal = EXCLUDED.es_principal, activa = EXCLUDED.activa,
          condiciones = EXCLUDED.condiciones, actualizado_en = NOW()
        WHERE (po.precio, po.moneda, po.es_principal, po.activa, po.condiciones)
          IS DISTINCT FROM
          (EXCLUDED.precio, EXCLUDED.moneda, EXCLUDED.es_principal,
           EXCLUDED.activa, EXCLUDED.condiciones)`,
    sql`UPDATE public.propiedades pr SET
          titulo = ${p.titulo}, tipo = ${p.tipo},
          descripcion = ${p.descripcion}, departamento = ${p.departamento},
          ciudad = ${p.ciudad}, zona = ${p.zona},
          direccion_privada = ${p.direccion_privada},
          geo_place_id = ${p.geo_place_id},
          latitud = ${p.latitud}, longitud = ${p.longitud},
          estado_publicacion = ${p.estado_publicacion},
          estado_comercial = ${p.estado_comercial},
          dormitorios = ${p.dormitorios}, banos = ${p.banos},
          parqueos = ${p.parqueos},
          superficie_terreno_m2 = ${p.superficie_terreno_m2},
          superficie_construida_m2 = ${p.superficie_construida_m2},
          detalle_dinamico = ${detalleJson}::jsonb,
          proyecto_id = CASE WHEN ${esAdmin}::boolean
                        THEN ${p.proyecto_id ?? null} ELSE pr.proyecto_id END,
          actualizado_en = NOW()
        WHERE pr.id = ${id}
        RETURNING pr.id`
  ]);

  return r[3][0] ?? null;
}
