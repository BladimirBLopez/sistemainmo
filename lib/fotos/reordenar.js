import { sql } from "@/lib/db";
import { CLAVES_AMBIENTE } from "@/lib/ambientes-fotos";

// Ordena las fotos: portada primero, luego por ambiente
// (fachada, sala, comedor, cocina, dormitorio, baño...) y dentro de cada
// ambiente respeta el orden que ya tenían.
export async function reordenarPorAmbiente(propiedadId) {
  const claves = CLAVES_AMBIENTE.join(",");
  await sql`
    UPDATE public.propiedad_imagenes AS i
    SET orden = o.n
    FROM (
      SELECT id, (ROW_NUMBER() OVER (
        ORDER BY es_portada DESC,
                 COALESCE(array_position(string_to_array(${claves}, ','), ambiente), 999),
                 orden, id
      ) - 1)::int AS n
      FROM public.propiedad_imagenes
      WHERE propiedad_id = ${propiedadId}::bigint
    ) AS o
    WHERE i.id = o.id AND i.orden IS DISTINCT FROM o.n`;
}
