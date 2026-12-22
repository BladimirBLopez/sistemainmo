import { reordenarPorAmbiente } from "@/lib/fotos/reordenar";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { borrarImagen } from "@/lib/cloudinary";
import { leerJsonLimitado } from "@/lib/http-json";
import { CLAVES_AMBIENTE } from "@/lib/ambientes-fotos";

const fallo = (error, status) =>
  NextResponse.json({ error }, {
    status, headers: { "Cache-Control": "no-store" }
  });
const ok = () =>
  NextResponse.json({ ok: true },
    { headers: { "Cache-Control": "no-store" } });

function fotoIdDe(request) {
  const partes = new URL(request.url).pathname.split("/");
  const f = partes[partes.length - 1];
  return /^[1-9]\d{0,17}$/.test(f) ? f : null;
}

// PATCH: { ambiente }, { portada: true }, { ordenar: true }
// o { mover: "arriba" | "abajo" }
export async function cambiarFoto(request, id) {
  const fotoId = fotoIdDe(request);
  if (!fotoId) return fallo("Fotografía inválida", 400);

  const lectura = await leerJsonLimitado(request, 2048);
  if (!lectura.ok) return fallo(lectura.error, lectura.status);
  const d = lectura.datos || {};

  try {
    if (typeof d.ambiente === "string") {
      if (!CLAVES_AMBIENTE.includes(d.ambiente))
        return fallo("Ambiente no válido", 400);
      const [f] = await sql`
        UPDATE public.propiedad_imagenes
        SET ambiente = ${d.ambiente}
        WHERE id = ${fotoId}::bigint
          AND propiedad_id = ${id}::bigint
        RETURNING id`;
      if (!f) return fallo("Fotografía no encontrada", 404);
      await reordenarPorAmbiente(id);
      return ok();
    }

    if (d.portada === true) {
      const r = await sql.transaction([
        sql`UPDATE public.propiedad_imagenes SET es_portada = FALSE
            WHERE propiedad_id = ${id}::bigint AND es_portada
              AND id <> ${fotoId}::bigint
              AND EXISTS (SELECT 1 FROM public.propiedad_imagenes
                          WHERE id = ${fotoId}::bigint
                            AND propiedad_id = ${id}::bigint)`,
        sql`UPDATE public.propiedad_imagenes SET es_portada = TRUE
            WHERE id = ${fotoId}::bigint AND propiedad_id = ${id}::bigint
            RETURNING id`,
        sql`UPDATE public.propiedades SET actualizado_en = NOW()
            WHERE id = ${id}::bigint`
      ]);
      if (!r[1].length) return fallo("Fotografía no encontrada", 404);
      return ok();
    }

    if (d.ordenar === true) {
      await reordenarPorAmbiente(id);
      return ok();
    }

    if (d.mover === "arriba" || d.mover === "abajo") {
      const lista = await sql`
        SELECT id::text AS id, es_portada
        FROM public.propiedad_imagenes
        WHERE propiedad_id = ${id}::bigint
        ORDER BY es_portada DESC, orden, id`;
      const i = lista.findIndex(x => x.id === fotoId);
      if (i < 0) return fallo("Fotografía no encontrada", 404);
      if (lista[i].es_portada)
        return fallo("La portada siempre va primero", 400);
      const j = d.mover === "arriba" ? i - 1 : i + 1;
      if (j < 0 || j >= lista.length || lista[j].es_portada)
        return ok();
      [lista[i], lista[j]] = [lista[j], lista[i]];
      const orden = JSON.stringify(
        lista.map((x, n) => ({ id: x.id, orden: n })));
      await sql`
        UPDATE public.propiedad_imagenes AS i
        SET orden = o.orden
        FROM jsonb_to_recordset(${orden}::jsonb)
          AS o(id bigint, orden int)
        WHERE i.id = o.id AND i.propiedad_id = ${id}::bigint`;
      return ok();
    }

    return fallo("Nada que cambiar", 400);
  } catch (e) {
    console.error("foto cambiar:", e?.code, e?.message);
    return fallo("No se pudo actualizar la fotografía", 503);
  }
}

// DELETE: borra la foto; si era portada, la siguiente pasa a portada.
export async function eliminarFoto(request, id) {
  const fotoId = fotoIdDe(request);
  if (!fotoId) return fallo("Fotografía inválida", 400);

  try {
    const [f] = await sql`
      SELECT public_id FROM public.propiedad_imagenes
      WHERE id = ${fotoId}::bigint AND propiedad_id = ${id}::bigint`;
    if (!f) return fallo("Fotografía no encontrada", 404);

    await sql.transaction([
      sql`DELETE FROM public.propiedad_imagenes
          WHERE id = ${fotoId}::bigint`,
      sql`UPDATE public.propiedad_imagenes SET es_portada = TRUE
          WHERE id = (
            SELECT id FROM public.propiedad_imagenes
            WHERE propiedad_id = ${id}::bigint
            ORDER BY orden, id LIMIT 1)
            AND NOT EXISTS (
              SELECT 1 FROM public.propiedad_imagenes
              WHERE propiedad_id = ${id}::bigint AND es_portada)`
    ]);

    await borrarImagen(f.public_id);
    return ok();
  } catch (e) {
    console.error("foto eliminar:", e?.code, e?.message);
    return fallo("No se pudo eliminar la fotografía", 503);
  }
}
