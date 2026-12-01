import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { sql } from "@/lib/db";
import { leerAdminJson } from "@/lib/api-admin";
import { generarContratoPdf } from "@/lib/generar-contrato-pdf";
import { subirContratoPdf, borrarContratoPdf } from "@/lib/subir-contrato";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request, { params }) {
  const { respuesta } = await leerAdminJson(request, z.object({}), "Solicitud inválida");
  if (respuesta) return respuesta;

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Contrato inválido", 400);

  let publicId = null;
  try {
    const [c] = await sql`
      SELECT id::text AS id, codigo, tipo, estado, fecha_emision::text AS fecha_emision,
             lugar_firma, contenido_snapshot
      FROM public.contratos WHERE id = ${id}::bigint`;
    if (!c) return fallo("El contrato no existe", 404);
    if (c.estado !== "borrador")
      return fallo("Solo se genera el PDF de contratos en borrador", 409);

    const buffer = await generarContratoPdf(c);
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const nombre = `${c.codigo}.pdf`;
    const subido = await subirContratoPdf(buffer, `sistemainmo/contratos/${c.codigo}-generado-v1.pdf`);
    publicId = subido.public_id;
    const detalle = JSON.stringify({ version: 1, sha256, bytes: buffer.length });

    await sql.transaction([
      sql`
        SELECT 1 / (SELECT COUNT(*) FROM (
          SELECT 1 FROM public.contratos
          WHERE id = ${id}::bigint AND estado = 'borrador' FOR UPDATE) q)::int AS ok`,
      sql`
        INSERT INTO public.contrato_documentos
          (contrato_id, tipo, version, nombre_archivo, mime_type, url, public_id,
           tamano_bytes, sha256, es_actual)
        VALUES (${id}::bigint, 'pdf_generado', 1, ${nombre}, 'application/pdf',
                ${subido.secure_url}, ${subido.public_id}, ${buffer.length}::bigint,
                ${sha256}, true)`,
      sql`
        UPDATE public.contratos SET estado = 'pendiente_firma'
        WHERE id = ${id}::bigint AND estado = 'borrador'`,
      sql`
        INSERT INTO public.contrato_eventos
          (contrato_id, evento, estado_anterior, estado_nuevo, actor_tipo, detalle)
        VALUES (${id}::bigint, 'pdf_generado', 'borrador', 'pendiente_firma', 'admin',
                ${detalle}::jsonb)`
    ]);

    return NextResponse.json(
      { ok: true, codigo: c.codigo, sha256, mensaje: "PDF generado. Contrato pendiente de firma" },
      { status: 201 });
  } catch (e) {
    if (publicId) await borrarContratoPdf(publicId);
    if (e?.code === "22012") return fallo("El contrato cambió de estado, revisa y reintenta", 409);
    if (e?.code === "23505") return fallo("Este contrato ya tiene PDF generado", 409);
    if (e?.code === "P0001") return fallo(String(e.message).slice(0, 200), 409);
    console.error("contratos pdf:", e?.code, e?.message);
    return fallo("No se pudo generar el PDF", 503);
  }
}
