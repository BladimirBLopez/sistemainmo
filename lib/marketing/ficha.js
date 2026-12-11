import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { contactoDePropiedad, enlacePropiedad } from "@/lib/marketing-datos";
import { generarFichaPdf } from "@/lib/generar-ficha-pdf";


const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function responderFicha(request, id, { agenteId }) {

  try {
    const [p] = await sql`
      SELECT id::text AS id, titulo, tipo, descripcion, departamento, ciudad, zona,
             dormitorios, banos, parqueos,
             superficie_terreno_m2::text AS terreno,
             superficie_construida_m2::text AS construida,
             tipo_operacion, precio::text AS precio, moneda,
             detalle_dinamico AS detalle
      FROM public.propiedades WHERE id = ${id}::bigint`;
    if (!p) return fallo("La propiedad no existe", 404);

    const operaciones = await sql`
      SELECT tipo_operacion, precio::text AS precio, moneda
      FROM public.propiedad_operaciones
      WHERE propiedad_id = ${id}::bigint AND activa
      ORDER BY es_principal DESC, tipo_operacion
      LIMIT 3`;

    const fotos = await sql`
      SELECT secure_url FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}::bigint
      ORDER BY es_portada DESC, orden ASC, id ASC
      LIMIT 4`;

    const ct = await contactoDePropiedad(id, agenteId);

    const buffer = await generarFichaPdf({
      ...p,
      operaciones,
      fotos: fotos.map(f => f.secure_url),
      contacto: ct.telefono,
      asesor: ct.nombre.slice(0, 40),
      enlace: enlacePropiedad(new URL(request.url).origin, id, {
        plataforma: "ficha", medio: "pdf", contenido: "ficha-pdf"
      }),
      enlaceQr: enlacePropiedad(new URL(request.url).origin, id, {
        plataforma: "ficha", medio: "qr", contenido: "ficha-qr"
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
