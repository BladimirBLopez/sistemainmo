import { sql } from "@/lib/db";

export async function reservarIntentoCompartido(ambito, clave, maximo) {
  const tablas = {
    admin: ["admin_login_intentos", "ip_hash"],
    agente: ["agente_login_intentos", "ip_hash"],
    portal: ["portal_login_intentos", "clave_hash"]
  };

  if (!Object.hasOwn(tablas, ambito)) {
    throw new Error("Ambito de acceso invalido");
  }

  if (!Number.isInteger(maximo) || maximo < 1) {
    throw new Error("Limite de intentos invalido");
  }

  const [tabla, columna] = tablas[ambito];
  const [fila] = await sql.query(`
    INSERT INTO public.${tabla} AS a
      (${columna}, intentos, ventana_inicio, actualizado_en)
    VALUES ($1, 1, NOW(), NOW())
    ON CONFLICT (${columna}) DO UPDATE SET
      intentos = CASE
        WHEN a.ventana_inicio <= NOW() - INTERVAL '15 minutes'
        THEN 1 ELSE a.intentos + 1
      END,
      ventana_inicio = CASE
        WHEN a.ventana_inicio <= NOW() - INTERVAL '15 minutes'
        THEN NOW() ELSE a.ventana_inicio
      END,
      bloqueado_hasta = CASE
        WHEN a.ventana_inicio <= NOW() - INTERVAL '15 minutes'
        THEN NULL
        WHEN a.intentos >= $2::int - 1
        THEN NOW() + INTERVAL '15 minutes'
        ELSE NULL
      END,
      actualizado_en = NOW()
    WHERE a.bloqueado_hasta IS NULL
       OR a.bloqueado_hasta <= NOW()
    RETURNING intentos <= $2::int AS permitido
  `, [clave, maximo]);

  return fila?.permitido === true;
}

export async function reservarIntento(ipHash) {
  return reservarIntentoCompartido("admin", ipHash, 5);
}

export async function limpiarFallos(ipHash) {
  await sql`
    DELETE FROM public.admin_login_intentos
    WHERE ip_hash = ${ipHash}
       OR actualizado_en < NOW() - INTERVAL '1 day'
  `;
}
