import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { validarGastoMarketing } from "@/lib/validacion-gasto-marketing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos: p } = await leerAdminJson(request, validarGastoMarketing, "Datos del gasto inválidos");
  if (respuesta) return respuesta;

  try {
    const [gasto] = await sql`
      INSERT INTO public.marketing_gastos (
        campana_id,
        plataforma,
        fecha,
        categoria,
        concepto,
        monto,
        moneda,
        comprobante_url
      )
      SELECT
        ${p.campana_id}::bigint,
        ${p.plataforma},
        ${p.fecha}::date,
        ${p.categoria},
        ${p.concepto},
        ${p.monto}::numeric,
        ${p.moneda},
        ${p.comprobante_url}
      WHERE
        ${p.campana_id}::bigint IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.marketing_campanas
          WHERE id = ${p.campana_id}::bigint
        )
      RETURNING id
    `;

    if (!gasto) {
      return NextResponse.json(
        { error: "La campaña indicada no existe." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      id: String(gasto.id),
      mensaje: "Gasto registrado correctamente"
    }, { status: 201 });

  } catch {
    return NextResponse.json(
      { error: "No se pudo registrar el gasto." },
      { status: 503 }
    );
  }
}
