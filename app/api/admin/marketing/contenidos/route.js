import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarContenidoMarketing } from "@/lib/validacion-contenido-marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } = await leerAdminJson(request, validarContenidoMarketing, "Datos del contenido inválidos");
  if (respuesta) return respuesta;

  try {
    const [contenido] = await sql`
      INSERT INTO public.marketing_contenidos (
        campana_id,
        titulo,
        plataforma,
        formato,
        texto_publicacion,
        fecha_programada,
        estado,
        url_publicacion,
        recurso_url,
        publicado_en
      )
      SELECT
        ${p.campana_id}::bigint,
        ${p.titulo},
        ${p.plataforma},
        ${p.formato},
        ${p.texto_publicacion},
        ${p.fecha_programada}::timestamp AT TIME ZONE 'America/La_Paz',
        ${p.estado},
        ${p.url_publicacion},
        ${p.recurso_url},
        CASE
          WHEN ${p.estado} = 'publicado' THEN NOW()
          ELSE NULL
        END
      WHERE
        ${p.campana_id}::bigint IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.marketing_campanas
          WHERE id = ${p.campana_id}::bigint
        )
      RETURNING id
    `;

    if (!contenido) {
      return NextResponse.json(
        { error: "La campaña indicada no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: String(contenido.id),
      mensaje: "Contenido registrado correctamente."
    }, { status: 201 });

  } catch {
    return NextResponse.json(
      { error: "No se pudo registrar el contenido." },
      { status: 503 }
    );
  }
}
