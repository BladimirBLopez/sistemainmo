import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { cloudinary } from "@/lib/cloudinary";

const fallo = (error, status) =>
  NextResponse.json({ error }, {
    status, headers: { "Cache-Control": "no-store" }
  });

async function borrarArchivos(lista) {
  const grupos = {};
  for (const a of lista) {
    const tipo = a.tipo || "image";
    (grupos[tipo] ??= []).push(a.public_id);
  }
  for (const [tipo, ids] of Object.entries(grupos)) {
    for (let i = 0; i < ids.length; i += 100) {
      try {
        await cloudinary.api.delete_resources(
          ids.slice(i, i + 100), { resource_type: tipo });
      } catch (e) {
        console.error("cloudinary borrar:", e?.message);
      }
    }
  }
}

export async function eliminarPropiedad(id) {
  try {
    const [u] = await sql`
      SELECT
        (SELECT count(*) FROM public.ventas
          WHERE propiedad_id = p.id)::int AS ventas,
        (SELECT count(*) FROM public.reservas
          WHERE propiedad_id = p.id)::int AS reservas,
        (SELECT count(*) FROM public.contratos
          WHERE propiedad_id = p.id)::int AS contratos,
        (SELECT count(*) FROM public.cliente_propiedades
          WHERE propiedad_id = p.id)::int AS clientes
      FROM public.propiedades p
      WHERE p.id = ${id}::bigint`;
    if (!u) return fallo("La propiedad no existe", 404);

    const motivos = [];
    if (u.ventas) motivos.push("ventas");
    if (u.reservas) motivos.push("reservas");
    if (u.contratos) motivos.push("contratos");
    if (u.clientes) motivos.push("clientes vinculados");
    if (motivos.length)
      return fallo("No se puede eliminar: tiene " +
        motivos.join(", ") + ".", 409);

    const archivos = await sql`
      SELECT public_id, 'image' AS tipo
      FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}::bigint
      UNION ALL
      SELECT public_id, resource_type AS tipo
      FROM public.propiedad_archivos
      WHERE propiedad_id = ${id}::bigint`;

    await sql.transaction([
      sql`DELETE FROM public.propiedad_imagenes
          WHERE propiedad_id = ${id}::bigint`,
      sql`DELETE FROM public.propiedad_operaciones
          WHERE propiedad_id = ${id}::bigint`,
      sql`DELETE FROM public.propiedades
          WHERE id = ${id}::bigint`
    ]);

    await borrarArchivos(archivos);
    return NextResponse.json({ ok: true },
      { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("eliminar propiedad:", e?.code, e?.message);
    if (e?.code === "23514")
      return fallo("Falta aplicar la migración 20261217 en Neon.", 409);
    if (e?.code === "23503" || e?.code === "PG014")
      return fallo("Tiene registros relacionados. No se puede eliminar.",
        409);
    return fallo("No se pudo eliminar la propiedad", 503);
  }
}
