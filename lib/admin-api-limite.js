import { sql } from "@/lib/db";

export async function reservarConsultaGeoapifyCompartida(perfil, clave) {
  const tablas = {
    admin: ["admin_api_limites", "clave"],
    agente: ["agente_api_limites", "agente_id"]
  };

  if (!Object.hasOwn(tablas, perfil)) {
    throw new Error("Perfil Geoapify invalido");
  }

  const [tabla, columna] = tablas[perfil];

  const [fila] = await sql.query(`
    INSERT INTO public.${tabla} AS limite (
      ${columna},
      solicitudes,
      ventana_inicio,
      actualizado_en
    )
    VALUES ($1, 1, NOW(), NOW())
    ON CONFLICT (${columna}) DO UPDATE SET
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
  `, [clave]);

  return fila?.permitido === true;
}

export async function reservarConsultaGeoapifyAdmin() {
  return reservarConsultaGeoapifyCompartida("admin", "geoapify");
}
