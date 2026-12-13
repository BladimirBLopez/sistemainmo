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
    // Los pagos de cada venta cubren primero la cuota más antigua.
    const cuotas = await sql`
      WITH hoy AS (
        SELECT (NOW() AT TIME ZONE 'America/La_Paz')::date AS dia
      ), pagado AS (
        SELECT venta_id, SUM(monto) AS total FROM public.pagos
        WHERE estado = 'registrado' GROUP BY venta_id
      ), orden AS (
        SELECT c.id, c.venta_id, c.numero, c.monto, c.vence_en, v.moneda,
          SUM(c.monto) OVER (PARTITION BY c.venta_id ORDER BY c.vence_en, c.numero) AS acumulado,
          COALESCE(p.total, 0) AS pagado
        FROM public.cuotas c
        JOIN public.ventas v ON v.id = c.venta_id
        LEFT JOIN pagado p ON p.venta_id = v.id
        WHERE v.estado <> 'anulada'
      ), pendientes AS (
        SELECT o.id::text AS id, o.venta_id::text AS venta_id, o.numero, o.moneda, o.vence_en,
          LEAST(o.monto, o.acumulado - o.pagado)::text AS saldo,
          to_char(o.vence_en, 'DD/MM/YYYY') AS fecha,
          CASE WHEN o.vence_en < h.dia THEN 'vencida' ELSE 'por_vencer' END AS caso
        FROM orden o CROSS JOIN hoy h
        WHERE o.acumulado > o.pagado AND o.vence_en <= h.dia + 3
      )
      SELECT * FROM pendientes x
      WHERE NOT EXISTS (
        SELECT 1 FROM public.notificaciones n
        WHERE n.destino = 'admin' AND n.tipo = 'cuota_' || x.caso || ':' || x.id)
      ORDER BY x.vence_en
      LIMIT 200`;

    for (const c of cuotas) {
      const moneda = c.moneda === "BOB" ? "Bs" : "USD";
      const estado = c.caso === "vencida" ? "vencida desde" : "vence el";
      await avisar("admin", `cuota_${c.caso}:${c.id}`,
        `Cuota ${c.numero} de la venta #${c.venta_id}: ${estado} ${c.fecha}. Saldo ${moneda} ${c.saldo}.`);
    }

    return NextResponse.json({ ok: true, avisos: cuotas.length });
  } catch (e) {
    console.error("cron cuotas:", e?.code, e?.message);
    return NextResponse.json({ error: "No se pudo ejecutar" }, { status: 503 });
  }
}
