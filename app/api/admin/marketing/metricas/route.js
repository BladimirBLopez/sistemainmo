import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarMetricasMarketing } from "@/lib/validacion-metricas-marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } = await leerAdminJson(request, validarMetricasMarketing, "Datos de rendimiento inválidos");
  if (respuesta) return respuesta;

  try {
    const [registro] = await sql`
      INSERT INTO public.marketing_metricas_diarias (
        campana_id,
        fecha,
        plataforma,
        alcance,
        impresiones,
        clics,
        interacciones,
        mensajes,
        leads_reportados,
        conversiones_reportadas,
        gasto_reportado,
        moneda
      )
      VALUES (
        ${p.campana_id}::bigint,
        ${p.fecha}::date,
        ${p.plataforma},
        ${p.alcance},
        ${p.impresiones},
        ${p.clics},
        ${p.interacciones},
        ${p.mensajes},
        ${p.leads_reportados},
        ${p.conversiones_reportadas},
        ${p.gasto_reportado}::numeric,
        ${p.moneda}
      )
      ON CONFLICT (campana_id, fecha, plataforma)
      DO UPDATE SET
        alcance = EXCLUDED.alcance,
        impresiones = EXCLUDED.impresiones,
        clics = EXCLUDED.clics,
        interacciones = EXCLUDED.interacciones,
        mensajes = EXCLUDED.mensajes,
        leads_reportados = EXCLUDED.leads_reportados,
        conversiones_reportadas = EXCLUDED.conversiones_reportadas,
        gasto_reportado = EXCLUDED.gasto_reportado,
        moneda = EXCLUDED.moneda,
        actualizado_en = NOW()
      RETURNING id
    `;

    return NextResponse.json({
      ok: true,
      id: String(registro.id),
      mensaje: "Métricas registradas correctamente."
    }, { status: 200 });

  } catch (error) {
    if (error?.code === "23503") {
      return NextResponse.json(
        { error: "La campaña indicada no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "No se pudieron guardar las métricas." },
      { status: 503 }
    );
  }
}
