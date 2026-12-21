import "server-only";

import { sqlAuth as sql } from "@/lib/db";

// Ficha que todavia no tiene acceso: activa, con correo y
// sin cuenta vinculada. La persona solo debe entrar con
// Google usando ese correo (ver vincular_perfiles_por_correo).

const PERFILES = {
  cliente: { tabla: "clientes", nombre: "nombre_completo" },
  agente: { tabla: "agentes", nombre: "nombre_completo" },
  inversionista: { tabla: "inversionistas", nombre: "nombre" }
};

export async function perfilPorActivar(tipo, id) {
  const cfg = PERFILES[tipo];

  if (!cfg || !/^[1-9][0-9]{0,17}$/.test(String(id))) return null;

  try {
    // Nombres de tabla y columna fijos (nunca del request).
    const [p] = await sql.query(`
      SELECT ${cfg.nombre} AS nombre, lower(btrim(email)) AS email, telefono
      FROM public.${cfg.tabla}
      WHERE id = $1::bigint
        AND estado = 'activo'
        AND usuario_id IS NULL
        AND NULLIF(btrim(email), '') IS NOT NULL
    `, [String(id)]);

    return p ? { nombre: p.nombre, email: p.email, telefono: p.telefono || "" } : null;
  } catch (error) {
    console.error("perfilPorActivar:", tipo, error?.code);
    return null;
  }
}
