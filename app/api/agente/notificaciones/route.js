import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { obtenerAgenteDeRequest } from "@/lib/autorizacion-agente";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function destinoDe(agente) {
  const id = String(agente?.id ?? agente?.agenteId ?? "");
  return /^[1-9]\d{0,18}$/.test(id) ? `agente:${id}` : null;
}

export async function GET(request) {
  try {
    const agente = await obtenerAgenteDeRequest(request);
    const destino = agente && destinoDe(agente);
    if (!destino) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    const items = await sql`
      SELECT id, tipo, texto, lead_id, leida, creado_en
      FROM public.notificaciones
      WHERE destino = ${destino}
      ORDER BY creado_en DESC LIMIT 20
    `;
    const [c] = await sql`
      SELECT count(*)::int AS n FROM public.notificaciones
      WHERE destino = ${destino} AND leida = false
    `;
    return NextResponse.json({ items, no_leidas: c?.n || 0 });
  } catch (e) {
    console.error("agente/notificaciones GET:", e);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const agente = await obtenerAgenteDeRequest(request);
    const destino = agente && destinoDe(agente);
    if (!destino) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    if (request.headers.get("origin") !== new URL(request.url).origin)
      return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    let body = {};
    try { body = await request.json(); } catch {}
    const id = /^[1-9]\d{0,18}$/.test(String(body?.id ?? "")) ? String(body.id) : null;
    if (id) {
      await sql`UPDATE public.notificaciones SET leida = true WHERE id = ${id} AND destino = ${destino}`;
    } else {
      await sql`UPDATE public.notificaciones SET leida = true WHERE destino = ${destino} AND leida = false`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("agente/notificaciones POST:", e);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}
