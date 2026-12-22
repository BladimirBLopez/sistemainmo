import "server-only";
import { sql } from "@/lib/db";
import { DEPARTAMENTOS } from "@/lib/captacion-opciones";

const TIPOS = [
  "Casa", "Departamento", "Terreno",
  "Local comercial", "Oficina",
  "Galpon", "Quinta", "Otro"
];

const OPERACIONES = [
  "venta", "alquiler", "anticretico"
];

function texto(valor, max = 100) {
  return typeof valor === "string"
    ? valor.trim().slice(0, max)
    : "";
}

function numero(valor, minimo, maximo) {
  if (valor == null || String(valor).trim() === "") {
    return null;
  }

  const n = Number(valor);

  return Number.isFinite(n) &&
    n >= minimo && n <= maximo
      ? n : null;
}

function entero(valor, minimo, maximo) {
  const n = numero(valor, minimo, maximo);
  return Number.isInteger(n) ? n : null;
}

export function normalizarFiltros(entrada = {}) {
  const leer = k => entrada instanceof URLSearchParams
    ? entrada.get(k)
    : entrada[k];

  const tipo = texto(leer("tipo"));
  const departamento = texto(leer("departamento"));
  const operacion = texto(leer("operacion"));
  const moneda = texto(leer("moneda"));

  const monedaValida = ["BOB", "USD"].includes(moneda)
    ? moneda : "";

  const minimo = monedaValida
    ? numero(leer("min"), 0, 999999999999)
    : null;

  const maximo = monedaValida
    ? numero(leer("max"), 0, 999999999999)
    : null;

  return {
    q: texto(leer("q")),
    departamento: DEPARTAMENTOS.includes(departamento) ? departamento : "",
    tipo: TIPOS.includes(tipo) ? tipo : "",
    operacion: OPERACIONES.includes(operacion)
      ? operacion : "",
    moneda: monedaValida,
    min: minimo,
    max: maximo,
    dormitorios: entero(leer("dormitorios"), 0, 100),
    banos: entero(leer("banos"), 0, 100),
    superficie: numero(leer("superficie"), 0, 9999999999)
  };
}

export async function buscarPropiedadesPublicas(
  entrada = {},
  opciones = {}
) {
  const f = normalizarFiltros(entrada);

  if (
    f.min !== null &&
    f.max !== null &&
    f.min > f.max
  ) {
    return {
      total: 0,
      mostrando: 0,
      items: [],
      siguiente: null
    };
  }

  const limite = Math.min(
    200,
    Math.max(1, Math.trunc(Number(opciones.limite) || 24))
  );

  const offset = Math.min(
    100000,
    Math.max(0, Math.trunc(Number(opciones.offset) || 0))
  );

  const mapa = opciones.mapa === true;

  const id = opciones.id == null
    ? null
    : String(opciones.id);

  if (id !== null && (
    !/^[1-9][0-9]{0,18}$/.test(id) ||
    BigInt(id) > 9223372036854775807n
  )) {
    return {
      total: 0,
      mostrando: 0,
      items: [],
      siguiente: null
    };
  }
  const b = opciones.bounds || {};

  const norte = numero(b.norte, -90, 90) ?? 90;
  const sur = numero(b.sur, -90, 90) ?? -90;
  const este = numero(b.este, -180, 180) ?? 180;
  const oeste = numero(b.oeste, -180, 180) ?? -180;

  if (mapa && (sur > norte || oeste > este)) {
    return {
      total: 0,
      mostrando: 0,
      items: [],
      siguiente: null
    };
  }

  const patron =
    "%" + f.q.replace(/[\\%_]/g, "\\$&") + "%";

  const filas = await sql`
    WITH elegibles AS (
      SELECT
        p.id,
        p.titulo,
        p.tipo,
        p.departamento,
        p.ciudad,
        p.zona,
        p.dormitorios,
        p.banos,
        p.parqueos,
        p.superficie_terreno_m2,
        p.superficie_construida_m2,
        ROUND(p.latitud / 0.005) * 0.005 AS latitud,
        ROUND(p.longitud / 0.005) * 0.005 AS longitud,
        p.creado_en,
        o.tipo_operacion,
        o.precio,
        o.moneda
      FROM public.propiedades p
      INNER JOIN LATERAL (
        SELECT
          x.tipo_operacion,
          x.precio,
          x.moneda
        FROM public.propiedad_operaciones x
        WHERE x.propiedad_id = p.id
          AND x.activa
          AND x.tipo_operacion IN (
            'venta', 'alquiler', 'anticretico'
          )
          AND (
            ${f.operacion} = ''
            OR x.tipo_operacion = ${f.operacion}
          )
          AND (
            ${f.moneda} = ''
            OR x.moneda = ${f.moneda}
          )
          AND (
            ${f.min}::numeric IS NULL
            OR x.precio >= ${f.min}::numeric
          )
          AND (
            ${f.max}::numeric IS NULL
            OR x.precio <= ${f.max}::numeric
          )
        ORDER BY x.es_principal DESC, x.id
        LIMIT 1
      ) o ON TRUE
      WHERE (
        ${id}::bigint IS NULL
        OR p.id = ${id}::bigint
      )
        AND p.estado_publicacion = 'publicada'
        AND p.estado_comercial = 'disponible'
        AND (${f.tipo} = '' OR p.tipo = ${f.tipo})
        AND (
          ${f.departamento} = ''
          OR lower(translate(btrim(COALESCE(p.departamento, '')), 'áéíóú', 'aeiou'))
           = lower(translate(${f.departamento}, 'áéíóú', 'aeiou'))
        )
        AND (
          ${f.q} = ''
          OR p.titulo ILIKE ${patron}
          OR COALESCE(p.departamento, '') ILIKE ${patron}
          OR COALESCE(p.ciudad, '') ILIKE ${patron}
          OR COALESCE(p.zona, '') ILIKE ${patron}
        )
        AND (
          ${f.dormitorios}::numeric IS NULL
          OR p.dormitorios >= ${f.dormitorios}::numeric
        )
        AND (
          ${f.banos}::numeric IS NULL
          OR p.banos >= ${f.banos}::numeric
        )
        AND (
          ${f.superficie}::numeric IS NULL
          OR (
            CASE
              WHEN p.tipo IN ('Terreno', 'Quinta')
                THEN p.superficie_terreno_m2
              ELSE COALESCE(
                p.superficie_construida_m2,
                p.superficie_terreno_m2
              )
            END
          ) >= ${f.superficie}::numeric
        )
        AND (
          NOT ${mapa}::boolean
          OR (
            ROUND(p.latitud / 0.005) * 0.005 BETWEEN
              ${sur}::numeric AND ${norte}::numeric
            AND ROUND(p.longitud / 0.005) * 0.005 BETWEEN
              ${oeste}::numeric AND ${este}::numeric
          )
        )
    ),
    pagina AS (
      SELECT *
      FROM elegibles
      ORDER BY creado_en DESC, id DESC
      LIMIT ${limite} OFFSET ${offset}
    )
    SELECT
      (SELECT COUNT(*)::int FROM elegibles) AS total,
      COALESCE(
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'id', p.id::text,
              'titulo', p.titulo,
              'tipo', p.tipo,
              'departamento', p.departamento,
              'ciudad', p.ciudad,
              'zona', p.zona,
              'dormitorios', p.dormitorios,
              'banos', p.banos,
              'parqueos', p.parqueos,
              'superficie_terreno_m2',
                p.superficie_terreno_m2,
              'superficie_construida_m2',
                p.superficie_construida_m2,
              'lat', p.latitud,
              'lng', p.longitud,
              'tipo_operacion', p.tipo_operacion,
              'operacion', p.tipo_operacion,
              'precio', p.precio::text,
              'moneda', p.moneda,
              'portada_url', (
                SELECT i.secure_url
                FROM public.propiedad_imagenes i
                WHERE i.propiedad_id = p.id
                ORDER BY i.es_portada DESC, i.orden, i.id
                LIMIT 1
              )
            )
            ORDER BY p.creado_en DESC, p.id DESC
          )
          FROM pagina p
        ),
        '[]'::jsonb
      ) AS items
  `;

  const resultado = filas[0] || {};

  const items = (resultado.items || []).map(p => ({
    ...p,
    lat: p.lat == null ? null : Number(p.lat),
    lng: p.lng == null ? null : Number(p.lng),
    precio: p.precio == null ? null : Number(p.precio)
  }));

  return {
    total: Number(resultado.total || 0),
    mostrando: items.length,
    items,
    siguiente: items.length > 0 &&
      offset + items.length <= 100000 &&
      offset + items.length <
      Number(resultado.total || 0)
        ? offset + items.length
        : null
  };
}


// Inmuebles disponibles por departamento (para "Explora por
// ciudad" del inicio). Solo los que tienen al menos uno.
export async function contarPorDepartamento() {
  // foto: la portada del inmueble mas reciente de ese departamento.
  const filas = await sql`
    SELECT btrim(p.departamento) AS departamento, COUNT(DISTINCT p.id)::int AS n,
      (array_agg(img.url ORDER BY p.creado_en DESC) FILTER (WHERE img.url IS NOT NULL))[1] AS foto
    FROM public.propiedades p
    JOIN public.propiedad_operaciones o ON o.propiedad_id = p.id AND o.activa
      AND o.tipo_operacion IN ('venta', 'alquiler', 'anticretico')
    LEFT JOIN LATERAL (
      SELECT i.secure_url AS url FROM public.propiedad_imagenes i
      WHERE i.propiedad_id = p.id
      ORDER BY i.es_portada DESC, i.orden, i.id
      LIMIT 1
    ) img ON true
    WHERE p.estado_publicacion = 'publicada'
      AND p.estado_comercial = 'disponible'
      AND COALESCE(btrim(p.departamento), '') <> ''
    GROUP BY 1
    ORDER BY 2 DESC
  `;
  const norm = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // Solo los nombres oficiales (el filtro del buscador los acepta).
  const total = new Map();
  for (const f of filas) {
    const d = DEPARTAMENTOS.find(x => norm(x) === norm(f.departamento));
    if (!d) continue;
    const previo = total.get(d);
    total.set(d, { n: (previo?.n || 0) + f.n, foto: previo?.foto || f.foto || null });
  }
  return [...total].map(([departamento, { n, foto }]) => ({ departamento, n, foto })).sort((a, b) => b.n - a.n);
}

export async function catalogoPropiedadesPublicas() {
  return sql`
    SELECT
      p.tipo,
      o.tipo_operacion AS operacion,
      COUNT(DISTINCT p.id)::int AS n
    FROM public.propiedades p
    INNER JOIN public.propiedad_operaciones o
      ON o.propiedad_id = p.id
    WHERE p.estado_publicacion = 'publicada'
      AND p.estado_comercial = 'disponible'
      AND o.activa
      AND o.tipo_operacion IN (
        'venta', 'alquiler', 'anticretico'
      )
    GROUP BY p.tipo, o.tipo_operacion
    ORDER BY p.tipo, o.tipo_operacion
  `;
}

export function fichaPublicaResumen(p) {
  return {
    id: String(p.id),
    titulo: p.titulo,
    tipo: p.tipo,
    ciudad: p.ciudad,
    zona: p.zona,
    tipo_operacion: p.tipo_operacion,
    precio: p.precio == null ? null : String(p.precio),
    moneda: p.moneda,
    portada_url: p.portada_url
  };
}
