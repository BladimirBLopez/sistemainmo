import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fallo("Origen no permitido", 403);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Contrato inválido", 400);

  let cuerpo;
  try { cuerpo = await request.json(); } catch { return fallo("Solicitud inválida", 400); }
  const motivo = String(cuerpo?.motivo || "").trim();
  if (motivo.length < 3 || motivo.length > 500)
    return fallo("Escribe el motivo (3 a 500 caracteres)", 400);

  try {
    const [c] = await sql`
      SELECT codigo, estado FROM public.contratos WHERE id = ${id}::bigint`;
    if (!c) return fallo("El contrato no existe", 404);
    if (c.estado === "anulado") return fallo("El contrato ya está anulado", 409);

    const det = JSON.stringify({ motivo });
    await sql.transaction([
      sql`
        SELECT 1 / (SELECT COUNT(*) FROM (
          SELECT 1 FROM public.contratos
          WHERE id = ${id}::bigint AND estado = ${c.estado} FOR UPDATE) q)::int AS ok`,
      sql`
        UPDATE public.contratos
        SET estado = 'anulado', motivo_anulacion = ${motivo}, anulado_en = now()
        WHERE id = ${id}::bigint AND estado = ${c.estado}`,
      sql`
        INSERT INTO public.contrato_eventos
          (contrato_id, evento, estado_anterior, estado_nuevo, actor_tipo, detalle)
        VALUES (${id}::bigint, 'anulado', ${c.estado}, 'anulado', 'admin', ${det}::jsonb)`
    ]);

    return NextResponse.json({ ok: true, codigo: c.codigo, mensaje: "Contrato anulado" });
  } catch (e) {
    if (e?.code === "22012") return fallo("El contrato cambió de estado, revisa y reintenta", 409);
    if (e?.code === "P0001") return fallo(String(e.message).slice(0, 200), 409);
    console.error("contratos anular:", e?.code, e?.message);
    return fallo("No se pudo anular el contrato", 503);
  }
}
