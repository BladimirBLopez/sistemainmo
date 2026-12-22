import { sql } from "@/lib/db";

const valor = v => (v == null ? "" : String(v));

// Datos que necesita el formulario de edicion, iguales para el
// administrador (agenteId = null) y el asesor (solo sus inmuebles).
// Incluye todas las operaciones y los detalles: si faltaran, al
// guardar se borrarian las operaciones no cargadas.
export async function cargarPropiedadParaEditar(id, agenteId = null) {
  const [p] = await sql`
    SELECT p.*
    FROM public.propiedades p
    WHERE p.id = ${id}
      AND (
        ${agenteId}::bigint IS NULL
        OR EXISTS (
          SELECT 1 FROM public.agente_propiedades ap
          WHERE ap.agente_id = ${agenteId}::bigint AND ap.propiedad_id = p.id
        )
      )
    LIMIT 1
  `;

  if (!p) return null;

  const [operaciones, fotos] = await Promise.all([
    sql`
      SELECT tipo_operacion, precio, moneda, es_principal, activa, condiciones
      FROM public.propiedad_operaciones
      WHERE propiedad_id = ${id}
      ORDER BY es_principal DESC, tipo_operacion
    `,
    sql`
      SELECT id, secure_url, es_portada, ambiente
      FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}
      ORDER BY es_portada DESC, orden, id
    `
  ]);

  const propiedad = {
    id: String(p.id),
    titulo: p.titulo,
    tipo: p.tipo,
    descripcion: valor(p.descripcion),
    departamento: valor(p.departamento),
    ciudad: valor(p.ciudad),
    zona: valor(p.zona),
    direccion_privada: valor(p.direccion_privada),
    geo_place_id: valor(p.geo_place_id),
    latitud: valor(p.latitud),
    longitud: valor(p.longitud),
    estado_publicacion: p.estado_publicacion,
    estado_comercial: p.estado_comercial,
    tipo_operacion: valor(p.tipo_operacion),
    precio: valor(p.precio),
    moneda: valor(p.moneda),
    dormitorios: valor(p.dormitorios),
    banos: valor(p.banos),
    parqueos: valor(p.parqueos),
    superficie_terreno_m2: valor(p.superficie_terreno_m2),
    superficie_construida_m2: valor(p.superficie_construida_m2),
    proyecto_id: valor(p.proyecto_id),
    operaciones: operaciones.map(o => ({
      tipo_operacion: o.tipo_operacion,
      precio: String(o.precio),
      moneda: o.moneda,
      es_principal: o.es_principal,
      activa: o.activa,
      condiciones: o.condiciones ?? {}
    })),
    detalle: p.detalle_dinamico ?? {}
  };

  return {
    propiedad,
    fotos: fotos.map(f => ({
      id: String(f.id),
      secure_url: f.secure_url,
      es_portada: f.es_portada,
      ambiente: f.ambiente
    }))
  };
}
