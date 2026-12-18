import { sql, sqlAuth } from "@/lib/db";

export async function reservarIntentoCompartido(ambito, clave, maximo) {
  const tablas = {
    admin: ["admin_login_intentos", "ip_hash"],
    agente: ["agente_login_intentos", "ip_hash"],
    portal: ["portal_login_intentos", "clave_hash"],
    usuario: ["usuario_login_intentos", "clave_hash"]
  };

  if (!Object.hasOwn(tablas, ambito)) {
    throw new Error("Ambito de acceso invalido");
  }

  if (!Number.isInteger(maximo) || maximo < 1) {
    throw new Error("Limite de intentos invalido");
  }

  if (
    typeof clave !== "string" ||
    !/^[0-9a-f]{64}$/.test(clave)
  ) {
    throw new Error("Clave de acceso invalida");
  }

  const [tabla, columna] = tablas[ambito];
  const [fila] = await sqlAuth.query(`
    INSERT INTO public.${tabla} AS a
      (
        ${columna},
        intentos,
        ventana_inicio,
        actualizado_en,
        bloqueado_hasta
      )
    VALUES (
      $1, 1, NOW(), NOW(),
      CASE
        WHEN $2::int = 1
        THEN NOW() + INTERVAL '15 minutes'
        ELSE NULL
      END
    )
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
        THEN CASE
          WHEN $2::int = 1
          THEN NOW() + INTERVAL '15 minutes'
          ELSE NULL
        END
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
  await sqlAuth`
    DELETE FROM public.admin_login_intentos
    WHERE ip_hash = ${ipHash}
       OR actualizado_en < NOW() - INTERVAL '1 day'
  `;
}

export async function reservarIntentoUsuario(claveHash, maximo = 5) {
  return reservarIntentoCompartido(
    "usuario",
    claveHash,
    maximo
  );
}

export async function limpiarIntentosUsuario() {
  await sqlAuth`
    DELETE FROM public.usuario_login_intentos
    WHERE actualizado_en < NOW() - INTERVAL '1 day'
      AND (
        bloqueado_hasta IS NULL
        OR bloqueado_hasta <= NOW()
      )
  `;
}

export async function reservarCaptacionLead(hash) {
  const [fila] = await sql`
    INSERT INTO public.lead_captacion_limites AS l
      (ip_hash, intentos, ventana_inicio, actualizado_en)
    VALUES (${hash}, 1, NOW(), NOW())
    ON CONFLICT (ip_hash) DO UPDATE SET
      intentos = CASE
        WHEN l.ventana_inicio <= NOW() - INTERVAL '1 hour'
        THEN 1 ELSE l.intentos + 1
      END,
      ventana_inicio = CASE
        WHEN l.ventana_inicio <= NOW() - INTERVAL '1 hour'
        THEN NOW() ELSE l.ventana_inicio
      END,
      actualizado_en = NOW()
    RETURNING intentos
  `;

  return Number(fila.intentos);
}
