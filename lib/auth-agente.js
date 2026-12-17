import {
  COOKIE_OPTIONS,
  firmarTokenSesion,
  verificarTokenSesion,
  hashIdentificadorSesion,
  SESION_ID_RE,
  SESION_JTI_RE
} from "@/lib/auth";
import { randomUUID } from "node:crypto";
import { sql } from "@/lib/db";

export const AGENTE_COOKIE_NAME = "sistemainmo_agente_session";

export const AGENTE_COOKIE_OPTIONS = { ...COOKIE_OPTIONS };

export async function crearSesionAgente(agenteId, sessionVersion) {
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

  const [sesion] = await sql`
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
    FROM public.agentes
    WHERE id = ${id}::bigint
      AND estado = 'activo'
      AND session_version = ${version}::bigint
    RETURNING agente_id
  `;

  if (!sesion) {
    throw new Error("No se pudo crear la sesion");
  }

  return token;
}

export async function verificarSesionAgente(token) {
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

  const jtiHash = await hashIdentificadorSesion(payload.jti);

  const [sesion] = await sql`
    SELECT 1
    FROM public.agente_sesiones s
    JOIN public.agentes a ON a.id = s.agente_id
    WHERE s.jti_hash = ${jtiHash}
      AND s.agente_id = ${payload.agenteId}
      AND s.session_version = ${payload.sessionVersion}
      AND s.session_version = a.session_version::text
      AND a.estado = 'activo'
      AND s.revocado_en IS NULL
      AND s.expira_en > NOW()
    LIMIT 1
  `;

  if (!sesion) return null;

  return {
    id: payload.agenteId,
    sessionVersion: payload.sessionVersion,
    sessionHash: jtiHash
  };
}

export async function revocarSesionAgente(token) {
  const sesion = await verificarSesionAgente(token);

  if (!sesion) return false;

  const [revocada] = await sql`
    UPDATE public.agente_sesiones
    SET revocado_en = NOW()
    WHERE jti_hash = ${sesion.sessionHash}
      AND agente_id = ${sesion.id}
      AND session_version = ${sesion.sessionVersion}
      AND revocado_en IS NULL
    RETURNING jti_hash
  `;

  return Boolean(revocada);
}
