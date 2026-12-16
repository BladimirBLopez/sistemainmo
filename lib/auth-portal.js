import { SignJWT, jwtVerify } from "jose";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { obtenerIpHash } from "@/lib/login-ip";
import { leerJsonLimitado } from "@/lib/autorizacion-agente";

const ISSUER = "sistemainmo";
const ID_RE = /^[1-9]\d{0,18}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_POR_IP = 20;
const MAX_POR_DOCUMENTO = 5;

export const PORTAL = {
  cliente: {
    cookie: "sistemainmo_cliente_session",
    audiencia: "sistemainmo-cliente",
    campoDocumento: "numero_documento"
  },
  inversionista: {
    cookie: "sistemainmo_inversionista_session",
    audiencia: "sistemainmo-inversionista",
    campoDocumento: "documento"
  }
};

export const PORTAL_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7
};

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET no configurado");
  }
  return new TextEncoder().encode(secret);
}

function hashJti(jti) {
  return createHash("sha256").update(jti, "utf8").digest("hex");
}

function clave(texto) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET no configurado");
  }
  return createHmac("sha256", secret).update(texto).digest("hex");
}

async function reservarIntentoPortal(claveHash, maximo) {
  const [fila] = await sql`
    INSERT INTO public.portal_login_intentos AS a
      (clave_hash, intentos, ventana_inicio, actualizado_en)
    VALUES (${claveHash}, 1, NOW(), NOW())
    ON CONFLICT (clave_hash) DO UPDATE SET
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
        WHEN a.intentos >= ${maximo}::int - 1
        THEN NOW() + INTERVAL '15 minutes'
        ELSE NULL
      END,
      actualizado_en = NOW()
    WHERE a.bloqueado_hasta IS NULL
       OR a.bloqueado_hasta <= NOW()
    RETURNING intentos <= ${maximo}::int AS permitido
  `;
  return fila?.permitido === true;
}

export async function crearSesionPortal(rol, personaId) {
  const cfg = PORTAL[rol];
  const id = String(personaId);
  if (!cfg || !ID_RE.test(id)) throw new Error("Sesion invalida");

  const jti = randomUUID();
  const expiraEn = new Date(Date.now() + PORTAL_COOKIE_OPTIONS.maxAge * 1000);

  const token = await new SignJWT({ rol, personaId: id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(cfg.audiencia)
    .setSubject(id)
    .setJti(jti)
    .setExpirationTime(Math.floor(expiraEn.getTime() / 1000))
    .sign(secretKey());

  await sql`
    INSERT INTO public.portal_sesiones (jti_hash, rol, persona_id, expira_en)
    VALUES (${hashJti(jti)}, ${rol}, ${id}::bigint, ${expiraEn})
  `;

  return token;
}

export async function verificarSesionPortal(rol, token) {
  const cfg = PORTAL[rol];
  if (!cfg || !token) return null;

  let payload;
  try {
    const r = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: cfg.audiencia
    });
    payload = r.payload;
  } catch {
    return null;
  }

  if (
    payload.rol !== rol ||
    typeof payload.personaId !== "string" ||
    !ID_RE.test(payload.personaId) ||
    payload.sub !== payload.personaId ||
    typeof payload.jti !== "string" ||
    !UUID_RE.test(payload.jti)
  ) {
    return null;
  }

  const hash = hashJti(payload.jti);

  const [sesion] = await sql`
    SELECT 1
    FROM public.portal_sesiones
    WHERE jti_hash = ${hash}
      AND rol = ${rol}
      AND persona_id = ${payload.personaId}::bigint
      AND revocado_en IS NULL
      AND expira_en > NOW()
    LIMIT 1
  `;

  return sesion ? { id: payload.personaId, hash } : null;
}

// Sesion valida Y la persona sigue activa. Devuelve { id, hash } o null.
export async function autenticarPortal(rol, token) {
  const sesion = await verificarSesionPortal(rol, token);
  if (!sesion) return null;

  const [persona] = rol === "cliente"
    ? await sql`
        SELECT id FROM public.clientes
        WHERE id = ${sesion.id}::bigint AND estado = 'activo'
        LIMIT 1`
    : await sql`
        SELECT id FROM public.inversionistas
        WHERE id = ${sesion.id}::bigint AND estado = 'activo'
        LIMIT 1`;

  return persona ? sesion : null;
}

export async function revocarSesionPortal(rol, token) {
  const sesion = await verificarSesionPortal(rol, token);
  if (!sesion) return false;

  const [revocada] = await sql`
    UPDATE public.portal_sesiones
    SET revocado_en = NOW()
    WHERE jti_hash = ${sesion.hash}
      AND rol = ${rol}
      AND persona_id = ${sesion.id}::bigint
      AND revocado_en IS NULL
    RETURNING jti_hash
  `;

  return Boolean(revocada);
}

// buscarPersona(documento, telefono) -> { id, nombre } | null
export async function procesarLoginPortal(request, rol, buscarPersona) {
  const cfg = PORTAL[rol];
  const responder = (cuerpo, status, extra = {}) =>
    NextResponse.json(cuerpo, {
      status,
      headers: { "Cache-Control": "no-store", ...extra }
    });

  const origen = request.headers.get("origin");
  if (!origen || origen !== new URL(request.url).origin) {
    return responder({ error: "Solicitud no permitida" }, 403);
  }

  const tipo = request.headers.get("content-type") || "";
  if (!/^application\/json(?:\s*;|$)/i.test(tipo)) {
    return responder({ error: "Solicitud incorrecta" }, 415);
  }

  try {
    const lectura = await leerJsonLimitado(request, 4096);
    if (!lectura.ok) {
      return responder({ error: "Solicitud incorrecta" }, lectura.status);
    }

    const d = lectura.datos;
    if (!d || typeof d !== "object" || Array.isArray(d)) {
      return responder({ error: "Solicitud incorrecta" }, 400);
    }

    const crudoDoc = d[cfg.campoDocumento];
    const crudoTel = d.telefono;
    if (typeof crudoDoc !== "string" || typeof crudoTel !== "string") {
      return responder({ error: "Documento y teléfono requeridos" }, 400);
    }

    const documento = crudoDoc.trim();
    const telefono = crudoTel.trim();
    if (!documento || !telefono) {
      return responder({ error: "Documento y teléfono requeridos" }, 400);
    }
    if (documento.length > 40 || telefono.length > 25) {
      return responder({ error: "Datos incorrectos" }, 400);
    }

    const ipHash = obtenerIpHash(request);
    const claveIp = clave("portal-ip:" + rol + ":" + ipHash);
    const claveDoc = clave(
      "portal-doc:" + rol + ":" + documento.replace(/\s+/g, "").toLowerCase()
    );

    if (
      !(await reservarIntentoPortal(claveIp, MAX_POR_IP)) ||
      !(await reservarIntentoPortal(claveDoc, MAX_POR_DOCUMENTO))
    ) {
      return responder(
        { error: "Demasiados intentos. Intenta de nuevo en 15 minutos." },
        429,
        { "Retry-After": "900" }
      );
    }

    const persona = await buscarPersona(documento, telefono);
    if (!persona) {
      return responder(
        { error: "No se encontró una cuenta con esos datos" },
        401
      );
    }

    const token = await crearSesionPortal(rol, persona.id);

    try {
      await sql`DELETE FROM public.portal_login_intentos
                WHERE clave_hash = ${claveDoc}
                   OR actualizado_en < NOW() - INTERVAL '1 day'`;
      await sql`DELETE FROM public.portal_sesiones
                WHERE expira_en < NOW() - INTERVAL '7 days'`;
    } catch (e) {
      console.error("portal login: limpieza", e?.message);
    }

    const respuesta = responder({ ok: true, nombre: persona.nombre }, 200);
    respuesta.cookies.set(cfg.cookie, token, PORTAL_COOKIE_OPTIONS);
    return respuesta;
  } catch (e) {
    console.error("portal login " + rol + ":", e?.message);
    return responder({ error: "Servicio temporalmente no disponible" }, 503);
  }
}
