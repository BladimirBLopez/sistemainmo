import { sql } from "@/lib/db";

export async function reservarConsultaGeoapifyAdmin() {
  const [fila] = await sql`
    INSERT INTO public.admin_api_limites AS limite (
      clave,
      solicitudes,
      ventana_inicio,
      actualizado_en
    )
    VALUES ('geoapify', 1, NOW(), NOW())
    ON CONFLICT (clave) DO UPDATE SET
      solicitudes = CASE
        WHEN limite.ventana_inicio <= NOW() - INTERVAL '1 minute'
        THEN 1
        ELSE limite.solicitudes + 1
      END,
      ventana_inicio = CASE
        WHEN limite.ventana_inicio <= NOW() - INTERVAL '1 minute'
        THEN NOW()
        ELSE limite.ventana_inicio
      END,
      actualizado_en = NOW()
    RETURNING solicitudes <= 20 AS permitido
  `;

  return fila?.permitido === true;
}
