import { cookies } from "next/headers";
import { USUARIO_COOKIE_NAME } from "@/lib/auth-usuario";

import {
  adminCentralHabilitado
} from "@/lib/activacion-usuario";

import {
  obtenerAdministradorCentral
} from "@/lib/autorizacion-usuario";

import { randomUUID } from "node:crypto";
import { sqlAuth as sql } from "@/lib/db";
import {
  COOKIE_OPTIONS,
  firmarTokenSesion,
  verificarTokenAdmin,
  hashIdentificadorSesion
} from "@/lib/auth";

export async function crearSesion() {
  if (adminCentralHabilitado()) {
    throw new Error("Acceso administrativo antiguo deshabilitado");
  }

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

export async function verificarSesion(
  token,
  tokenCentral = undefined
) {
  if (adminCentralHabilitado()) {
    try {
      const credencial = tokenCentral === undefined
        ? (await cookies()).get(USUARIO_COOKIE_NAME)?.value
        : tokenCentral;

      return Boolean(
        await obtenerAdministradorCentral(credencial)
      );
    } catch (error) {
      console.error(
        "Autorizacion administrativa central:",
        error?.code
      );
      return false;
    }
  }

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

export async function prepararRevocarSesionAdmin(token) {
  const payload = await verificarTokenAdmin(token);

  if (!payload) return null;

  const hash = await hashIdentificadorSesion(
    payload.jti
  );

  return {
    consulta: sql`
      UPDATE public.admin_sesiones
      SET revocado_en = NOW()
      WHERE jti_hash = ${hash}
        AND revocado_en IS NULL
      RETURNING jti_hash
    `
  };
}

export async function limpiarSesionesAdmin() {
  await sql`
    DELETE FROM public.admin_sesiones
    WHERE expira_en < now() - interval '7 days'
  `;
}
