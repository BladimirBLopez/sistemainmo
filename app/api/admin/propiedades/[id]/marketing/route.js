import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { cloudinary } from "@/lib/cloudinary";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const FORMATOS = { feed: "post", cuadrado: "post", historia: "historia" };
const CANALES = { facebook: "Facebook", instagram: "Instagram" };

const fallo = (error, status) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Propiedad inválida", 400);

  try {
    const filas = await sql`
      SELECT DISTINCT ON (plataforma) plataforma, texto_publicacion AS texto
      FROM public.marketing_contenidos
      WHERE propiedad_id = ${id}::bigint
        AND plataforma IN ('facebook', 'instagram')
      ORDER BY plataforma, creado_en DESC`;
    const textos = {};
    for (const f of filas) textos[f.plataforma] = f.texto || "";
    return NextResponse.json({ textos }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("marketing textos:", e?.code, e?.message);
    return fallo("No se pudieron cargar los textos", 503);
  }
}

export async function POST(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);

  if (request.headers.get("origin") !== new URL(request.url).origin)
    return fallo("Origen no permitido", 403);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Propiedad inválida", 400);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fallo("Datos incorrectos", 400);
  }

  const imagen = form.get("imagen");
  const plataforma = String(form.get("plataforma") || "");
  const formato = String(form.get("formato") || "");
  const texto = String(form.get("texto") || "").trim().slice(0, 10000);

  if (!imagen || typeof imagen.arrayBuffer !== "function")
    return fallo("Imagen requerida", 400);
  if (!Object.hasOwn(CANALES, plataforma) || !Object.hasOwn(FORMATOS, formato))
    return fallo("Datos inválidos", 400);
  if (imagen.size > 3 * 1024 * 1024) return fallo("Imagen demasiado grande", 413);

  const buffer = Buffer.from(await imagen.arrayBuffer());
  if (buffer.subarray(0, 3).toString("hex") !== "ffd8ff")
    return fallo("Formato de imagen no permitido", 400);

  let publicId = null;
  try {
    const [p] = await sql`
      SELECT titulo FROM public.propiedades WHERE id = ${id}::bigint`;
    if (!p) return fallo("La propiedad no existe", 404);

    const subido = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { folder: "sistemainmo/marketing", resource_type: "image" },
          (e, r) => (e ? reject(e) : resolve(r))
        )
        .end(buffer);
    });
    publicId = subido.public_id;

    const titulo = `${CANALES[plataforma]} · ${String(p.titulo ?? "Propiedad").slice(0, 140)}`;
    const [c] = await sql`
      INSERT INTO public.marketing_contenidos
        (titulo, plataforma, formato, texto_publicacion, estado,
         recurso_url, propiedad_id, generado_por_ia)
      VALUES (${titulo}, ${plataforma}, ${FORMATOS[formato]}, ${texto || null},
              'pendiente', ${subido.secure_url}, ${id}::bigint, false)
      RETURNING id`;

    return NextResponse.json(
      { ok: true, id: String(c.id), mensaje: "Guardado en Marketing." },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    if (publicId) {
      try { await cloudinary.uploader.destroy(publicId); } catch {}
    }
    console.error("marketing guardar:", e?.code, e?.message);
    return fallo("No se pudo guardar la publicación", 503);
  }
}
