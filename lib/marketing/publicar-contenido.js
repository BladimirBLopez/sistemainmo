import { sql } from "@/lib/db";
import { publicarEnMeta } from "@/lib/meta/publicar";

// Publica un contenido de marketing_contenidos en Facebook o Instagram.
// Usa url_publicacion = 'publicando' como candado para no publicar dos veces.
export async function publicarContenido(id) {
  const [c] = await sql`
    UPDATE public.marketing_contenidos
    SET url_publicacion = 'publicando', actualizado_en = now()
    WHERE id = ${id}::bigint
      AND estado NOT IN ('publicado', 'cancelado')
      AND plataforma IN ('facebook', 'instagram')
      AND formato IN ('post', 'historia')
      AND recurso_url IS NOT NULL
      AND (url_publicacion IS NULL
           OR (url_publicacion = 'publicando'
               AND actualizado_en < now() - interval '5 minutes'))
    RETURNING id, plataforma, formato, recurso_url, texto_publicacion`;

  if (!c) {
    const [x] = await sql`
      SELECT estado, plataforma, formato, recurso_url, url_publicacion
      FROM public.marketing_contenidos WHERE id = ${id}::bigint`;
    if (!x) return { ok: false, status: 404, error: "Contenido no encontrado" };
    if (x.estado === "publicado") return { ok: false, status: 409, error: "Ya está publicado" };
    if (x.estado === "cancelado") return { ok: false, status: 409, error: "El contenido está cancelado" };
    if (x.url_publicacion === "publicando") return { ok: false, status: 409, error: "Se está publicando, espera un momento" };
    if (x.url_publicacion) return { ok: false, status: 409, error: "Ya tiene un enlace de publicación" };
    if (!x.recurso_url) return { ok: false, status: 400, error: "El contenido no tiene imagen" };
    return { ok: false, status: 400, error: "Solo se publican posts e historias de Facebook o Instagram" };
  }

  try {
    const r = await publicarEnMeta({
      plataforma: c.plataforma,
      formato: c.formato,
      imagenUrl: c.recurso_url,
      texto: c.texto_publicacion
    });
    await sql`
      UPDATE public.marketing_contenidos
      SET estado = 'publicado', url_publicacion = ${r.url},
          publicado_en = now(), actualizado_en = now()
      WHERE id = ${id}::bigint`;
    return { ok: true, url: r.url };
  } catch (e) {
    await sql`
      UPDATE public.marketing_contenidos
      SET url_publicacion = NULL, actualizado_en = now()
      WHERE id = ${id}::bigint AND url_publicacion = 'publicando'`.catch(() => {});
    console.error("publicar meta:", e?.meta?.code, e?.meta?.error_subcode, e?.message);
    return { ok: false, status: 502, error: "Meta: " + (e?.message || "error al publicar") };
  }
}
