import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    try {
      await sql`
        INSERT INTO public.notificaciones (destino, tipo, texto, lead_id)
        SELECT 'admin', 'sin_contactar',
               'Sin contactar hace más de 60 min: ' || COALESCE(l.nombre_contacto, 'sin nombre'),
               l.id
        FROM public.leads l
        JOIN public.lead_actividades a ON a.lead_id = l.id
        WHERE l.estado = 'nuevo'
          AND a.tipo = 'tarea' AND a.titulo = 'Contactar' AND a.estado = 'pendiente'
          AND a.programado_en < NOW() - INTERVAL '60 minutes'
          AND NOT EXISTS (
            SELECT 1 FROM public.notificaciones n
            WHERE n.destino = 'admin' AND n.tipo = 'sin_contactar' AND n.lead_id = l.id
          )
      `;
    } catch (e) {
      console.error("admin sin_contactar:", e);
    }
    const items = await sql`
      SELECT id, tipo, texto, lead_id, leida, creado_en
      FROM public.notificaciones
      WHERE destino = 'admin'
      ORDER BY creado_en DESC LIMIT 20
    `;
    const [c] = await sql`
      SELECT count(*)::int AS n FROM public.notificaciones
      WHERE destino = 'admin' AND leida = false
    `;
    return NextResponse.json({ items, no_leidas: c?.n || 0 });
  } catch (e) {
    console.error("admin/notificaciones GET:", e);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    if (request.headers.get("origin") !== new URL(request.url).origin)
      return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
    let body = {};
    try { body = await request.json(); } catch {}
    const id = /^[1-9]\d{0,18}$/.test(String(body?.id ?? "")) ? String(body.id) : null;
    if (id) {
      await sql`UPDATE public.notificaciones SET leida = true WHERE id = ${id} AND destino = 'admin'`;
    } else {
      await sql`UPDATE public.notificaciones SET leida = true WHERE destino = 'admin' AND leida = false`;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("admin/notificaciones POST:", e);
    return NextResponse.json({ error: "Error" }, { status: 500 });
  }
}
