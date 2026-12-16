import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { subirComprobante, borrarComprobante } from "@/lib/subir-comprobante";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fallo = (error, status) => NextResponse.json({ error }, { status });

export async function POST(request, { params }) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!(await verificarSesion(token))) return fallo("No autorizado", 401);

  const origen = request.headers.get("origin");
  if (!origen || origen !== new URL(request.url).origin)
    return fallo("Solicitud no permitida", 403);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id))) return fallo("ID inválido", 400);

  const tipo = request.headers.get("content-type") || "";
  if (!tipo.startsWith("multipart/form-data;"))
    return fallo("Se requiere formulario de imagen", 415);

  const largo = Number(request.headers.get("content-length"));
  if (!largo || largo > 4 * 1024 * 1024)
    return fallo("Imagen demasiado grande (máximo 3 MB)", 413);

  let archivo;
  try {
    archivo = (await request.formData()).get("comprobante");
  } catch {
    return fallo("Formulario inválido", 400);
  }

  let subida = null;
  try {
    const [pago] = await sql`
      SELECT estado FROM public.pagos WHERE id = ${id}::bigint`;
    if (!pago) return fallo("El pago no existe", 404);
    if (pago.estado !== "registrado") return fallo("El pago está anulado", 409);

    const [previo] = await sql`
      SELECT 1 AS ya FROM public.pago_comprobantes WHERE pago_id = ${id}::bigint`;
    if (previo) return fallo("El pago ya tiene comprobante", 409);

    try {
      subida = await subirComprobante(archivo);
    } catch (e) {
      return fallo(e instanceof Error ? e.message : "Imagen inválida", e?.status || 400);
    }

    await sql`
      INSERT INTO public.pago_comprobantes (pago_id, url, public_id)
      VALUES (${id}::bigint, ${subida.secure_url}, ${subida.public_id})`;

    return NextResponse.json(
      { ok: true, id: String(id), mensaje: "Comprobante guardado" },
      { status: 201 });
  } catch (e) {
    if (subida) await borrarComprobante(subida.public_id);
    if (e?.code === "23505") return fallo("El pago ya tiene comprobante", 409);
    return fallo("No se pudo guardar el comprobante", 503);
  }
}
