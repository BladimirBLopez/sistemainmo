import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIPOS = ["Casa", "Departamento", "Terreno", "Local comercial", "Oficina", "Galpon", "Quinta", "Otro"];
const OPS = ["venta", "alquiler", "anticretico"];

export async function GET(request) {
  const p = new URL(request.url).searchParams;
  const op = OPS.includes(p.get("operacion")) ? p.get("operacion") : "";
  const tipo = TIPOS.includes(p.get("tipo")) ? p.get("tipo") : "";
  const zona = (p.get("zona") || "").trim().slice(0, 80);
  const moneda = p.get("moneda") === "BOB" ? "BOB" : "USD";
  const maxTxt = p.get("max") || "";
  const max = /^\d{1,12}$/.test(maxTxt) ? maxTxt : "";
  const patron = `%${zona.replace(/[\\%_]/g, "\\$&")}%`;

  try {
    const filas = await sql`
      SELECT p.id, p.titulo, p.tipo, p.ciudad, p.zona, o.tipo_operacion,
        o.precio::text AS precio, o.moneda,
        (SELECT i.secure_url FROM public.propiedad_imagenes i
          WHERE i.propiedad_id = p.id
          ORDER BY i.es_portada DESC, i.orden, i.id LIMIT 1) AS portada_url
      FROM public.propiedades p
      INNER JOIN LATERAL (
        SELECT x.tipo_operacion, x.precio, x.moneda
        FROM public.propiedad_operaciones x
        WHERE x.propiedad_id = p.id AND x.activa
          AND (${op} = '' OR x.tipo_operacion = ${op})
          AND (${max} = '' OR (x.moneda = ${moneda}
               AND x.precio <= NULLIF(${max}, '')::numeric))
        ORDER BY x.es_principal DESC, x.id
        LIMIT 1
      ) o ON TRUE
      WHERE p.estado_publicacion = 'publicada'
        AND p.estado_comercial = 'disponible'
        AND (${tipo} = '' OR p.tipo = ${tipo})
        AND (${zona} = '' OR COALESCE(p.zona,'') ILIKE ${patron}
             OR COALESCE(p.ciudad,'') ILIKE ${patron}
             OR p.titulo ILIKE ${patron})
      ORDER BY p.creado_en DESC
      LIMIT 3
    `;
    return NextResponse.json(
      { resultados: filas.map(f => ({ ...f, id: String(f.id) })) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "No se pudo buscar." }, { status: 500 });
  }
}
