import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { avisar } from "@/lib/notificaciones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`)
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  try {
    let avisos = 0;

    const sinAportes = await sql`
      SELECT v.id::text AS id, i.nombre, p.nombre AS proyecto,
        v.moneda, v.monto::text AS monto,
        COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'aporte' AND m.estado = 'registrado'), 0)::text AS aportado
      FROM public.inversiones v
      JOIN public.inversionistas i ON i.id = v.inversionista_id
      JOIN public.proyectos p ON p.id = v.proyecto_id
      LEFT JOIN public.inversion_movimientos m ON m.inversion_id = v.id
      WHERE v.estado = 'vigente'
      GROUP BY v.id, i.nombre, p.nombre, v.moneda, v.monto
      HAVING COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'aporte' AND m.estado = 'registrado'), 0) < v.monto
      ORDER BY v.creado_en
      LIMIT 100`;

    for (const r of sinAportes) {
      const tipo = `inversion_pendiente:${r.id}`;
      const [ya] = await sql`
        SELECT 1 FROM public.notificaciones
        WHERE destino = 'admin' AND tipo = ${tipo} LIMIT 1`;
      if (ya) continue;

      const mon = r.moneda === "BOB" ? "Bs" : "USD";
      const falta = (Number(r.monto) - Number(r.aportado)).toLocaleString("es-BO", {
        minimumFractionDigits: 2, maximumFractionDigits: 2 });
      await avisar("admin", tipo,
        `${r.nombre}: faltan ${mon} ${falta} de aporte en "${r.proyecto}".`);
      avisos++;
    }

    return NextResponse.json({ ok: true, avisos });
  } catch (e) {
    console.error("cron inversionistas:", e?.code, e?.message);
    return NextResponse.json({ error: "No se pudo ejecutar" }, { status: 503 });
  }
}
