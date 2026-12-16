import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { cloudinary } from "@/lib/cloudinary";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Contrato inválido", 400);

  const tipo = new URL(request.url).searchParams.get("tipo") === "firmado"
    ? "pdf_firmado" : "pdf_generado";

  try {
    const [d] = await sql`
      SELECT d.public_id, d.version
      FROM public.contrato_documentos d
      WHERE d.contrato_id = ${id}::bigint AND d.tipo = ${tipo} AND d.es_actual = true`;
    if (!d) return fallo("El contrato no tiene ese documento", 404);

    const url = cloudinary.utils.private_download_url(d.public_id, undefined, {
      resource_type: "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 300
    });

    await sql`
      INSERT INTO public.contrato_eventos (contrato_id, evento, actor_tipo, detalle)
      VALUES (${id}::bigint, 'observacion', 'admin',
              ${JSON.stringify({ accion: "descarga", tipo, version: d.version })}::jsonb)`;

    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("contratos descargar:", e?.code, e?.message);
    return fallo("No se pudo preparar la descarga", 503);
  }
}
