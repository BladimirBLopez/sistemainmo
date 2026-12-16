import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIPOS = ["Casa", "Departamento", "Terreno", "Local comercial", "Oficina", "Galpon", "Quinta", "Otro"];
const OPERACIONES = ["venta", "alquiler", "anticretico"];

function numero(sp, clave, min, max, defecto) {
  const crudo = sp.get(clave);
  if (crudo === null || crudo === "") return defecto;
  const v = Number(crudo);
  return Number.isFinite(v) && v >= min && v <= max ? v : defecto;
}

function desvio(id, sal) {
  const n = Math.sin(Number(id) * 12.9898 + sal) * 43758.5453;
  return (n - Math.floor(n)) - 0.5;
}

export async function GET(request) {
  const sp = new URL(request.url).searchParams;

  const norte = numero(sp, "norte", -90, 90, -9);
  const sur = numero(sp, "sur", -90, 90, -23);
  const este = numero(sp, "este", -180, 180, -57);
  const oeste = numero(sp, "oeste", -180, 180, -70);

  const tipoPedido = sp.get("tipo") || "";
  const operacionPedida = sp.get("operacion") || "";
  const tipo = TIPOS.includes(tipoPedido) ? tipoPedido : "";
  const operacion = OPERACIONES.includes(operacionPedida) ? operacionPedida : "";
  const busqueda = (sp.get("q") || "").trim().slice(0, 100);
  const patron = "%" + busqueda.replace(/[\\%_]/g, "\\$&") + "%";

  try {
    const [filas, conteo] = await Promise.all([
      sql`
        SELECT p.id::text AS id, p.titulo, p.tipo, p.ciudad, p.zona,
          p.latitud::float8 AS lat, p.longitud::float8 AS lng,
          p.dormitorios, p.banos,
          o.tipo_operacion, o.precio::text AS precio, o.moneda,
          (SELECT i.secure_url FROM public.propiedad_imagenes i
            WHERE i.propiedad_id = p.id
            ORDER BY i.es_portada DESC, i.orden, i.id LIMIT 1) AS portada_url
        FROM public.propiedades p
        INNER JOIN LATERAL (
          SELECT x.tipo_operacion, x.precio, x.moneda
          FROM public.propiedad_operaciones x
          WHERE x.propiedad_id = p.id AND x.activa
            AND x.tipo_operacion IN ('venta', 'alquiler', 'anticretico')
            AND (${operacion} = '' OR x.tipo_operacion = ${operacion})
          ORDER BY x.es_principal DESC, x.id LIMIT 1
        ) o ON TRUE
        WHERE p.estado_publicacion = 'publicada'
          AND p.estado_comercial = 'disponible'
          AND p.latitud IS NOT NULL AND p.longitud IS NOT NULL
          AND p.latitud::float8 BETWEEN ${sur}::float8 AND ${norte}::float8
          AND p.longitud::float8 BETWEEN ${oeste}::float8 AND ${este}::float8
          AND (${tipo} = '' OR p.tipo = ${tipo})
          AND (${busqueda} = '' OR p.titulo ILIKE ${patron} OR COALESCE(p.departamento, '') ILIKE ${patron} OR COALESCE(p.ciudad, '') ILIKE ${patron} OR COALESCE(p.zona, '') ILIKE ${patron})
        ORDER BY p.creado_en DESC
        LIMIT 100`,
      sql`
        SELECT COUNT(*)::int AS n
        FROM public.propiedades p
        WHERE p.estado_publicacion = 'publicada'
          AND p.estado_comercial = 'disponible'
          AND p.latitud IS NOT NULL AND p.longitud IS NOT NULL
          AND p.latitud::float8 BETWEEN ${sur}::float8 AND ${norte}::float8
          AND p.longitud::float8 BETWEEN ${oeste}::float8 AND ${este}::float8
          AND (${tipo} = '' OR p.tipo = ${tipo})
          AND (${busqueda} = '' OR p.titulo ILIKE ${patron} OR COALESCE(p.departamento, '') ILIKE ${patron} OR COALESCE(p.ciudad, '') ILIKE ${patron} OR COALESCE(p.zona, '') ILIKE ${patron})
          AND EXISTS (
            SELECT 1 FROM public.propiedad_operaciones x
            WHERE x.propiedad_id = p.id AND x.activa
              AND x.tipo_operacion IN ('venta', 'alquiler', 'anticretico')
              AND (${operacion} = '' OR x.tipo_operacion = ${operacion}))`
    ]);

    const items = filas.map(f => ({
      id: f.id,
      titulo: f.titulo,
      tipo: f.tipo,
      ciudad: f.ciudad,
      zona: f.zona,
      lat: Math.round((f.lat + desvio(f.id, 1) * 0.0018) * 10000) / 10000,
      lng: Math.round((f.lng + desvio(f.id, 2) * 0.0018) * 10000) / 10000,
      dormitorios: f.dormitorios,
      banos: f.banos,
      operacion: f.tipo_operacion,
      precio: f.precio == null ? null : Number(f.precio),
      moneda: f.moneda,
      portada_url: f.portada_url
    }));

    return NextResponse.json(
      { total: conteo[0]?.n || 0, mostrando: items.length, items },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } }
    );
  } catch (e) {
    console.error("mapa publico:", e?.code, e?.message);
    return NextResponse.json({ error: "No se pudo cargar el mapa" }, { status: 503 });
  }
}
