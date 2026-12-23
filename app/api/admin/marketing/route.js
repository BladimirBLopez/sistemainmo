import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarCampana } from "@/lib/validacion-marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } = await leerAdminJson(request, validarCampana, "Datos de campaña inválidos");
  if (respuesta) return respuesta;

  try {
    const [campana] = await sql`
      INSERT INTO public.marketing_campanas (
        nombre,
        descripcion,
        objetivo,
        tipo,
        estado,
        presupuesto,
        moneda,
        fecha_inicio,
        fecha_fin
      )
      VALUES (
        ${p.nombre},
        ${p.descripcion},
        ${p.objetivo},
        ${p.tipo},
        ${p.estado},
        ${p.presupuesto},
        ${p.moneda},
        ${p.fecha_inicio},
        ${p.fecha_fin}
      )
      RETURNING id
    `;

    return NextResponse.json({
      ok: true,
      id: String(campana.id),
      mensaje: "Campaña registrada correctamente"
    }, { status: 201 });

  } catch {
    return NextResponse.json(
      { error: "No se pudo registrar la campaña" },
      { status: 503 }
    );
  }
}
