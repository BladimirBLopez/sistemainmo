import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";
import {
  COOKIE_OPTIONS,
  firmarTokenSesion,
  verificarTokenAdmin,
  hashIdentificadorSesion
} from "@/lib/auth";

export async function crearSesion() {
  const jti = randomUUID();
  const hash = await hashIdentificadorSesion(jti);
  const exp = Math.floor(Date.now() / 1000)
    + COOKIE_OPTIONS.maxAge;

  const token = await firmarTokenSesion(
    { rol: "admin" },
    "sistemainmo-admin",
    exp,
    "admin",
    jti
  );

  await sql`
    INSERT INTO public.admin_sesiones (
      jti_hash,
      expira_en
    )
    VALUES (
      ${hash},
      to_timestamp(${exp})
    )
  `;

  return token;
}

export async function verificarSesion(token) {
  const payload = await verificarTokenAdmin(token);

  if (!payload) return false;

  try {
    const hash = await hashIdentificadorSesion(
      payload.jti
    );

    const filas = await sql`
      SELECT 1
      FROM public.admin_sesiones
      WHERE jti_hash = ${hash}
        AND revocado_en IS NULL
        AND expira_en > now()
      LIMIT 1
    `;

    return filas.length === 1;
  } catch (error) {
    console.error(
      "verificarSesion admin:",
      error?.code
    );
    return false;
  }
}

export async function revocarSesionAdmin(token) {
  const payload = await verificarTokenAdmin(token);

  if (!payload) return;

  const hash = await hashIdentificadorSesion(
    payload.jti
  );

  await sql`
    UPDATE public.admin_sesiones
    SET revocado_en = now()
    WHERE jti_hash = ${hash}
      AND revocado_en IS NULL
  `;
}

export async function limpiarSesionesAdmin() {
  await sql`
    DELETE FROM public.admin_sesiones
    WHERE expira_en < now() - interval '7 days'
  `;
}
