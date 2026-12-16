import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { subirContratoPdf, borrarContratoPdf } from "@/lib/subir-contrato";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX = 4 * 1024 * 1024;
const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fallo("Origen no permitido", 403);
  if (!/^multipart\/form-data/i.test(request.headers.get("content-type") || ""))
    return fallo("Se requiere un archivo PDF", 415);
  if (Number(request.headers.get("content-length") || 0) > MAX + 65536)
    return fallo("El PDF supera 4 MB", 413);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Contrato inválido", 400);

  let form;
  try { form = await request.formData(); } catch { return fallo("Solicitud inválida", 400); }
  const file = form.get("archivo");
  if (!file || typeof file.arrayBuffer !== "function" || file.size < 1 || file.size > MAX)
    return fallo("Archivo inválido o mayor a 4 MB", 400);

  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
  const fecha = String(form.get("fecha_firma") || hoy).trim();
  const f = new Date(fecha + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(f.getTime())
      || f.toISOString().slice(0, 10) !== fecha || fecha > hoy)
    return fallo("Fecha de firma inválida", 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-")
    return fallo("El archivo no es un PDF válido", 400);

  let publicId = null;
  try {
    const [c] = await sql`
      SELECT codigo, estado, fecha_emision::text AS fecha_emision
      FROM public.contratos WHERE id = ${id}::bigint`;
    if (!c) return fallo("El contrato no existe", 404);
    if (c.estado !== "pendiente_firma")
      return fallo("Solo se sube el PDF firmado de contratos pendientes de firma", 409);
    if (fecha < c.fecha_emision)
      return fallo("La fecha de firma es anterior a la emisión", 400);

    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const subido = await subirContratoPdf(
      buffer, `sistemainmo/contratos/${c.codigo}-firmado-v1.pdf`);
    publicId = subido.public_id;
    const nombre = `${c.codigo}-firmado.pdf`;
    const det1 = JSON.stringify({ version: 1, sha256, bytes: buffer.length });
    const det2 = JSON.stringify({ fecha_firma: fecha, sha256 });

    await sql.transaction([
      sql`
        SELECT 1 / (SELECT COUNT(*) FROM (
          SELECT 1 FROM public.contratos
          WHERE id = ${id}::bigint AND estado = 'pendiente_firma' FOR UPDATE) q)::int AS ok`,
      sql`
        INSERT INTO public.contrato_documentos
          (contrato_id, tipo, version, nombre_archivo, mime_type, url, public_id,
           tamano_bytes, sha256, es_actual)
        VALUES (${id}::bigint, 'pdf_firmado', 1, ${nombre}, 'application/pdf',
                ${subido.secure_url}, ${subido.public_id}, ${buffer.length}::bigint,
                ${sha256}, true)`,
      sql`
        UPDATE public.contratos SET estado = 'firmado', fecha_firma = ${fecha}::date
        WHERE id = ${id}::bigint AND estado = 'pendiente_firma'`,
      sql`
        INSERT INTO public.contrato_eventos (contrato_id, evento, actor_tipo, detalle)
        VALUES (${id}::bigint, 'pdf_firmado_subido', 'admin', ${det1}::jsonb)`,
      sql`
        INSERT INTO public.contrato_eventos
          (contrato_id, evento, estado_anterior, estado_nuevo, actor_tipo, detalle)
        VALUES (${id}::bigint, 'firmado', 'pendiente_firma', 'firmado', 'admin', ${det2}::jsonb)`
    ]);

    return NextResponse.json(
      { ok: true, codigo: c.codigo, sha256, fecha_firma: fecha, mensaje: "Contrato firmado y archivado" },
      { status: 201 });
  } catch (e) {
    if (publicId) await borrarContratoPdf(publicId);
    if (e?.code === "22012") return fallo("El contrato cambió de estado, revisa y reintenta", 409);
    if (e?.code === "23505") return fallo("Este contrato ya tiene PDF firmado", 409);
    if (e?.code === "P0001") return fallo(String(e.message).slice(0, 200), 409);
    console.error("contratos firmado:", e?.code, e?.message);
    return fallo("No se pudo registrar el PDF firmado", 503);
  }
}
