import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { contactoDePropiedad, enlacePropiedad } from "@/lib/marketing-datos";
import { generarFichaPdf } from "@/lib/generar-ficha-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function GET(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Propiedad inválida", 400);

  try {
    const [p] = await sql`
      SELECT id::text AS id, titulo, tipo, descripcion, departamento, ciudad, zona,
             dormitorios, banos, parqueos,
             superficie_terreno_m2::text AS terreno,
             superficie_construida_m2::text AS construida,
             tipo_operacion, precio::text AS precio, moneda
      FROM public.propiedades WHERE id = ${id}::bigint`;
    if (!p) return fallo("La propiedad no existe", 404);

    const [op] = await sql`
      SELECT tipo_operacion, precio::text AS precio, moneda
      FROM public.propiedad_operaciones
      WHERE propiedad_id = ${id}::bigint AND activa
      ORDER BY es_principal DESC, tipo_operacion
      LIMIT 1`;

    const fotos = await sql`
      SELECT secure_url FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}::bigint
      ORDER BY es_portada DESC, orden ASC, id ASC
      LIMIT 4`;

    const ct = await contactoDePropiedad(id);

    const buffer = await generarFichaPdf({
      ...p,
      tipo_operacion: op?.tipo_operacion ?? p.tipo_operacion,
      precio: op?.precio ?? p.precio,
      moneda: op?.moneda ?? p.moneda,
      fotos: fotos.map(f => f.secure_url),
      contacto: ct.telefono,
      asesor: ct.nombre.slice(0, 40),
      enlace: enlacePropiedad(new URL(request.url).origin, id, {
        plataforma: "ficha", medio: "pdf", contenido: "ficha-pdf"
      })
    });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="ficha-propiedad-${p.id}.pdf"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (e) {
    console.error("ficha pdf:", e?.code, e?.message);
    return fallo("No se pudo generar la ficha", 503);
  }
}
