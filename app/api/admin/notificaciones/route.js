import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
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
