import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { cloudinary } from "@/lib/cloudinary";
import { avisar } from "@/lib/notificaciones";


const FORMATOS = { feed: "post", cuadrado: "post", historia: "historia" };
const CANALES = { facebook: "Facebook", instagram: "Instagram" };

const fallo = (error, status) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function responderTextos(request, id, { agenteId }) {

  try {
    const filas = await sql`
      SELECT DISTINCT ON (plataforma) plataforma, texto_publicacion AS texto
      FROM public.marketing_contenidos
      WHERE propiedad_id = ${id}::bigint
        AND plataforma IN ('facebook', 'instagram')
        AND estado <> 'cancelado'
        AND (${agenteId}::text IS NULL OR agente_id IS NULL
             OR agente_id::text = ${agenteId}::text)
      ORDER BY plataforma, creado_en DESC`;
    const textos = {};
    for (const f of filas) textos[f.plataforma] = f.texto || "";
    return NextResponse.json({ textos }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("marketing textos:", e?.code, e?.message);
    return fallo("No se pudieron cargar los textos", 503);
  }
}

export async function responderGuardar(request, id, { agenteId }) {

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

    if (agenteId) {
      const [u] = await sql`
        SELECT count(*)::int AS n FROM public.marketing_contenidos
        WHERE agente_id = ${agenteId} AND recurso_url IS NOT NULL
          AND creado_en > now() - interval '24 hours'`;
      if (u.n >= 20) return fallo("Llegaste al límite de 20 publicaciones por día", 429);
    }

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
         recurso_url, propiedad_id, generado_por_ia, agente_id)
      VALUES (${titulo}, ${plataforma}, ${FORMATOS[formato]}, ${texto || null},
              'pendiente', ${subido.secure_url}, ${id}::bigint, false, ${agenteId})
      RETURNING id`;

    if (agenteId) await avisar("admin", "marketing", `Publicación pendiente de aprobar: ${titulo}`);

    return NextResponse.json(
      { ok: true, id: String(c.id), mensaje: agenteId ? "Enviado al administrador para aprobación." : "Guardado en Marketing." },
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
