import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { avisar } from "@/lib/notificaciones";
import { limpiarLimitesVencidos } from "@/lib/limites";
import { limpiarSesionesUsuario } from "@/lib/auth-usuario";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const destinoDe = agenteId => (agenteId ? `agente:${agenteId}` : "admin");

async function yaAvisado(destino, tipo) {
  const r = await sql`
    SELECT 1 FROM public.notificaciones
    WHERE destino = ${destino} AND tipo = ${tipo}
    LIMIT 1`;
  return r.length > 0;
}

export async function GET(request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`)
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  try {
    // Limpieza diaria: contadores de uso y sesiones vencidas.
    await limpiarLimitesVencidos().catch(e =>
      console.error("cron leads: limpieza de limites", e?.code)
    );
    await limpiarSesionesUsuario().catch(e =>
      console.error("cron leads: limpieza de sesiones", e?.code)
    );

    let visitasAvisadas = 0;
    let tareasAvisadas = 0;

    const visitas = await sql`
      SELECT la.id::text AS id, la.lead_id, l.agente_id, l.nombre_contacto,
        to_char(la.programado_en AT TIME ZONE 'America/La_Paz', 'DD/MM HH24:MI') AS cuando,
        CASE WHEN la.programado_en <= NOW() + INTERVAL '2 hours'
          THEN '2h' ELSE '24h' END AS ventana
      FROM public.lead_actividades la
      JOIN public.leads l ON l.id = la.lead_id
      WHERE la.tipo = 'visita' AND la.estado = 'pendiente' AND l.estado NOT IN ('ganado','perdido','pausado')
        AND la.programado_en > NOW()
        AND la.programado_en <= NOW() + INTERVAL '24 hours'
      ORDER BY la.programado_en
      LIMIT 200`;

    for (const v of visitas) {
      const destino = destinoDe(v.agente_id);
      const tipo = `visita_${v.ventana}:${v.id}`;
      if (await yaAvisado(destino, tipo)) continue;
      const texto = v.ventana === "2h"
        ? `Visita en menos de 2 horas (${v.cuando}) con ${v.nombre_contacto}.`
        : `Visita próxima (${v.cuando}) con ${v.nombre_contacto}.`;
      await avisar(destino, tipo, texto, v.lead_id);
      visitasAvisadas++;
    }

    const tareas = await sql`
      SELECT la.id::text AS id, la.lead_id, la.titulo, l.agente_id, l.nombre_contacto
      FROM public.lead_actividades la
      JOIN public.leads l ON l.id = la.lead_id
      WHERE la.tipo = 'tarea' AND la.estado = 'pendiente' AND l.estado NOT IN ('ganado','perdido','pausado')
        AND la.programado_en < NOW()
        AND la.programado_en > NOW() - INTERVAL '3 days'
      ORDER BY la.programado_en
      LIMIT 200`;

    for (const t of tareas) {
      const destino = destinoDe(t.agente_id);
      const tipo = `tarea_vencida:${t.id}`;
      if (await yaAvisado(destino, tipo)) continue;
      await avisar(destino, tipo, `Tarea vencida: ${t.titulo} (${t.nombre_contacto}).`, t.lead_id);
      tareasAvisadas++;
    }

    return NextResponse.json({ ok: true, visitas: visitasAvisadas, tareas: tareasAvisadas });
  } catch (e) {
    console.error("cron leads:", e?.code, e?.message);
    return NextResponse.json({ error: "No se pudo ejecutar", codigo: e?.code || null }, { status: 503 });
  }
}
