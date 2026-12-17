import { reservarIntentoCompartido } from "@/lib/login-limite";
import {
  COOKIE_OPTIONS,
  obtenerSecretoSesion,
  firmarTokenSesion,
  verificarTokenSesion,
  hashIdentificadorSesion,
  SESION_ID_RE,
  SESION_JTI_RE
} from "@/lib/auth";
import { createHmac, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { obtenerIpHash } from "@/lib/login-ip";
import { leerJsonLimitado } from "@/lib/http-json";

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

export const PORTAL_COOKIE_OPTIONS = { ...COOKIE_OPTIONS };

function clave(texto) {
  const secret = obtenerSecretoSesion();
  return createHmac("sha256", secret).update(texto).digest("hex");
}

async function reservarIntentoPortal(claveHash, maximo) {
  return reservarIntentoCompartido("portal", claveHash, maximo);
}

export async function crearSesionPortal(rol, personaId) {
  if (!Object.hasOwn(PORTAL, rol)) {
    throw new Error("Sesion invalida");
  }

  const cfg = PORTAL[rol];
  const id = String(personaId);
  if (!SESION_ID_RE.test(id)) throw new Error("Sesion invalida");

  const jti = randomUUID();
  const expiraEn = new Date(Date.now() + PORTAL_COOKIE_OPTIONS.maxAge * 1000);

  const token = await firmarTokenSesion(
    { rol, personaId: id },
    cfg.audiencia,
    Math.floor(expiraEn.getTime() / 1000),
    id,
    jti
  );

  const hash = await hashIdentificadorSesion(jti);

  const [sesion] = await sql`
    INSERT INTO public.portal_sesiones (
      jti_hash, rol, persona_id, expira_en
    )
    SELECT ${hash}, ${rol}, ${id}::bigint, ${expiraEn}
    WHERE (
      ${rol} = 'cliente'
      AND EXISTS (
        SELECT 1 FROM public.clientes
        WHERE id = ${id}::bigint
          AND estado = 'activo'
      )
    ) OR (
      ${rol} = 'inversionista'
      AND EXISTS (
        SELECT 1 FROM public.inversionistas
        WHERE id = ${id}::bigint
          AND estado = 'activo'
      )
    )
    RETURNING jti_hash
  `;

  if (!sesion) {
    throw new Error("No se pudo crear la sesion");
  }

  return token;
}

export async function verificarSesionPortal(rol, token) {
  if (!Object.hasOwn(PORTAL, rol) || !token) return null;
  const cfg = PORTAL[rol];

  const payload = await verificarTokenSesion(
    token,
    cfg.audiencia
  );

  if (!payload) return null;

  if (
    payload.rol !== rol ||
    typeof payload.personaId !== "string" ||
    !SESION_ID_RE.test(payload.personaId) ||
    payload.sub !== payload.personaId ||
    typeof payload.jti !== "string" ||
    !SESION_JTI_RE.test(payload.jti)
  ) {
    return null;
  }

  const hash = await hashIdentificadorSesion(payload.jti);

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

export async function procesarLogoutPortal(request, rol) {
  if (!Object.hasOwn(PORTAL, rol)) {
    return NextResponse.json(
      { error: "Solicitud no permitida" },
      { status: 403 }
    );
  }

  const origen = request.headers.get("origin");

  if (!origen || origen !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Solicitud no permitida" },
      { status: 403 }
    );
  }

  const cookie = PORTAL[rol].cookie;
  const token = request.cookies.get(cookie)?.value;
  let revocada = true;

  try {
    if (token) await revocarSesionPortal(rol, token);
  } catch (e) {
    revocada = false;
    console.error("logout " + rol + ":", e?.message);
  }

  const respuesta = NextResponse.json(
    revocada
      ? { ok: true }
      : { error: "No se pudo cerrar la sesión en el servidor." },
    {
      status: revocada ? 200 : 503,
      headers: { "Cache-Control": "no-store" }
    }
  );

  if (revocada) {
    respuesta.cookies.set(cookie, "", {
      ...PORTAL_COOKIE_OPTIONS,
      maxAge: 0
    });
  }

  return respuesta;
}
