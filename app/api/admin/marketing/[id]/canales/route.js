import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarCanal } from "@/lib/validacion-canal-marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request, context) {
  const { respuesta, datos: p } = await leerAdminJson(request, validarCanal, "Datos del canal inválidos");
  if (respuesta) return respuesta;

  const { id } = await context.params;

  if (!/^[1-9]\d{0,17}$/.test(String(id))) {
    return NextResponse.json(
      { error: "Identificador incorrecto" },
      { status: 400 }
    );
  }

  try {
    const [canal] = await sql`
      INSERT INTO public.marketing_campana_canales (
        campana_id,
        plataforma,
        id_externo,
        url_externa,
        estado
      )
      SELECT
        ${id}::bigint,
        ${p.plataforma},
        ${p.id_externo},
        ${p.url_externa},
        ${p.estado}
      WHERE EXISTS (
        SELECT 1
        FROM public.marketing_campanas
        WHERE id = ${id}::bigint
      )
      RETURNING id
    `;

    if (!canal) {
      return NextResponse.json(
        { error: "La campaña no existe" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: String(canal.id),
      mensaje: "Canal registrado correctamente"
    }, { status: 201 });

  } catch (error) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Este identificador ya está registrado en esta campaña y plataforma." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "No se pudo registrar el canal" },
      { status: 503 }
    );
  }
}
