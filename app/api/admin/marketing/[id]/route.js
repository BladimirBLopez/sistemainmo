import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarCampana } from "@/lib/validacion-marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  const { respuesta, datos: p } = await leerAdminJson(request, validarCampana, "Datos de campaña inválidos");
  if (respuesta) return respuesta;

  const { id } = await params;

  if (!/^[1-9]\d{0,17}$/.test(String(id))) {
    return NextResponse.json(
      { error: "ID inválido" },
      { status: 400 }
    );
  }

  try {
    const [campana] = await sql`
      UPDATE public.marketing_campanas
      SET
        nombre = ${p.nombre},
        descripcion = ${p.descripcion},
        objetivo = ${p.objetivo},
        tipo = ${p.tipo},
        estado = ${p.estado},
        presupuesto = ${p.presupuesto},
        moneda = ${p.moneda},
        fecha_inicio = ${p.fecha_inicio},
        fecha_fin = ${p.fecha_fin}
      WHERE id = ${id}::bigint
      RETURNING id
    `;

    if (!campana) {
      return NextResponse.json(
        { error: "Campaña no encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: String(campana.id),
      mensaje: "Campaña actualizada correctamente"
    });

  } catch {
    return NextResponse.json(
      { error: "No se pudo actualizar la campaña" },
      { status: 503 }
    );
  }
}
