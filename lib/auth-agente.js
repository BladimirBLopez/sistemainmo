import {
  COOKIE_OPTIONS,
  firmarTokenSesion,
  verificarTokenSesion,
  hashIdentificadorSesion,
  SESION_ID_RE,
  SESION_JTI_RE
} from "@/lib/auth";
import { randomUUID } from "node:crypto";
import { sqlAuth as sql } from "@/lib/db";

export const AGENTE_COOKIE_NAME = "sistemainmo_agente_session";

export const AGENTE_COOKIE_OPTIONS = { ...COOKIE_OPTIONS };

export async function crearSesionAgente(agenteId, sessionVersion, anteriores = {}) {
  const id = String(agenteId);
  const version = String(sessionVersion);

  if (
    !SESION_ID_RE.test(id) ||
    !SESION_ID_RE.test(version)
  ) {
    throw new Error("Identificadores de sesion invalidos");
  }

  const jti = randomUUID();
  const jtiHash = await hashIdentificadorSesion(jti);

  const expiraEn = new Date(
    Date.now() + AGENTE_COOKIE_OPTIONS.maxAge * 1000
  );

  const token = await firmarTokenSesion(
    {
      rol: "agente",
      agenteId: id,
      sessionVersion: version
    },
    "sistemainmo-agente",
    Math.floor(expiraEn.getTime() / 1000),
    id,
    jti
  );

  let filas;

  try {
    [filas] = await sql.transaction(
      [sql`
    WITH nueva_sesion AS (
    INSERT INTO public.agente_sesiones (
      jti_hash,
      agente_id,
      session_version,
      expira_en
    )
    SELECT
      ${jtiHash},
      id,
      session_version::text,
      ${expiraEn}
    FROM public.agentes a
    WHERE id = ${id}::bigint
      AND estado = 'activo'
      AND session_version = ${version}::bigint
      AND a.usuario_id IS NULL
      AND (to_jsonb(a)->>'acceso_central_desde') IS NULL
    FOR UPDATE OF a
    RETURNING agente_id
    )
    SELECT nueva_sesion.*
    FROM nueva_sesion
    WHERE public.revocar_sesiones_comerciales_anteriores(
      ${anteriores.usuario ?? null}::text,
      ${anteriores.agente ?? null}::text,
      ${anteriores.cliente ?? null}::text,
      ${anteriores.inversionista ?? null}::text
    )

`],
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    if (["40001", "40P01"].includes(error?.code)) {
      return null;
    }

    throw error;
  }

  const sesion = filas[0];

  if (!sesion) {
    return null;
  }

  return token;
}

export async function leerTokenAgente(token) {
  if (!token) return null;

  const payload = await verificarTokenSesion(
    token,
    "sistemainmo-agente"
  );

  if (!payload) return null;

  if (
    payload.rol !== "agente" ||
    typeof payload.agenteId !== "string" ||
    !SESION_ID_RE.test(payload.agenteId) ||
    payload.sub !== payload.agenteId ||
    typeof payload.sessionVersion !== "string" ||
    !SESION_ID_RE.test(payload.sessionVersion) ||
    typeof payload.jti !== "string" ||
    !SESION_JTI_RE.test(payload.jti)
  ) {
    return null;
  }

  return {
    id: payload.agenteId,
    sessionVersion: payload.sessionVersion,
    sessionHash: await hashIdentificadorSesion(payload.jti)
  };
}

export async function verificarSesionAgente(token) {
  const identidad = await leerTokenAgente(token);

  if (!identidad) return null;

  const [sesion] = await sql`
    SELECT 1
    FROM public.agente_sesiones s
    JOIN public.agentes a ON a.id = s.agente_id
    WHERE s.jti_hash = ${identidad.sessionHash}
      AND s.agente_id = ${identidad.id}
      AND s.session_version = ${identidad.sessionVersion}
      AND s.session_version = a.session_version::text
      AND a.estado = 'activo'
      AND a.usuario_id IS NULL
      AND (to_jsonb(a)->>'acceso_central_desde') IS NULL
      AND s.revocado_en IS NULL
      AND s.expira_en > NOW()
    LIMIT 1
  `;

  if (!sesion) return null;

  return identidad;
}

export async function prepararRevocarSesionAgente(token) {
  const sesion = await leerTokenAgente(token);

  if (!sesion) return null;

  return {
    consulta: sql`
    UPDATE public.agente_sesiones
    SET revocado_en = NOW()
    WHERE jti_hash = ${sesion.sessionHash}
      AND agente_id = ${sesion.id}
      AND session_version = ${sesion.sessionVersion}
      AND revocado_en IS NULL
    RETURNING jti_hash
  `
  };
}
