import { sql } from "@/lib/db";

const MAX_VISTAS_POR_HORA = 60;

export async function reservarVista(ipHash) {
  const [fila] = await sql`
    INSERT INTO public.propiedad_vistas_limites AS v
      (ip_hash, vistas, ventana_inicio, actualizado_en)
    VALUES (${ipHash}, 1, NOW(), NOW())
    ON CONFLICT (ip_hash) DO UPDATE SET
      vistas = CASE
        WHEN v.ventana_inicio <= NOW() - INTERVAL '1 hour' THEN 1
        ELSE v.vistas + 1
      END,
      ventana_inicio = CASE
        WHEN v.ventana_inicio <= NOW() - INTERVAL '1 hour' THEN NOW()
        ELSE v.ventana_inicio
      END,
      actualizado_en = NOW()
    RETURNING vistas <= ${MAX_VISTAS_POR_HORA} AS permitido
  `;
  return fila?.permitido === true;
}
