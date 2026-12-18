import { authUsuarioHabilitado } from "@/lib/activacion-usuario";
import { prepararRevocarSesionAdmin } from "@/lib/auth-admin";
import { COOKIE_NAME } from "@/lib/auth";
import {
  AGENTE_COOKIE_NAME,
  AGENTE_COOKIE_OPTIONS,
  prepararRevocarSesionAgente,
  leerTokenAgente
} from "@/lib/auth-agente";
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
import { sqlAuth as sql } from "@/lib/db";
import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS,
  prepararRevocarSesionUsuario,
  leerTokenUsuario
} from "@/lib/auth-usuario";
import {
  resolverPerfilComercial
} from "@/lib/autorizacion-usuario";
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

export async function crearSesionPortal(
  rol, personaId, anteriores = {}, credenciales = null
) {
  if (!Object.hasOwn(PORTAL, rol)) {
    throw new Error("Sesion invalida");
  }

  const cfg = PORTAL[rol];
  const id = String(personaId);
  if (!SESION_ID_RE.test(id)) throw new Error("Sesion invalida");

  if (
    typeof credenciales?.documento !== "string" ||
    typeof credenciales?.telefono !== "string"
  ) {
    return null;
  }

  const { documento, telefono } = credenciales;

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

  let filas;

  try {
    [filas] = await sql.transaction(
      [sql`
    WITH nueva_sesion AS (
    INSERT INTO public.portal_sesiones (
      jti_hash, rol, persona_id, expira_en
    )
    SELECT ${hash}, ${rol}, ${id}::bigint, ${expiraEn}
    WHERE (
      ${rol} = 'cliente'
      AND EXISTS (
        SELECT 1 FROM public.clientes c
        WHERE c.id = ${id}::bigint
          AND c.estado = 'activo'
          AND c.usuario_id IS NULL
          AND (to_jsonb(c)->>'acceso_central_desde') IS NULL
          AND REPLACE(c.numero_documento, ' ', '') =
              REPLACE(${documento}::text, ' ', '')
          AND (
            REPLACE(c.telefono, ' ', '') =
              REPLACE(${telefono}::text, ' ', '')
            OR (
              NULLIF(public.normalizar_telefono_bo(c.telefono), '') IS NOT NULL
              AND public.normalizar_telefono_bo(c.telefono) =
                  public.normalizar_telefono_bo(${telefono}::text)
            )
          )
          AND (
            SELECT count(*)
            FROM public.clientes duplicado
            WHERE duplicado.estado = 'activo'
              AND REPLACE(duplicado.numero_documento, ' ', '') =
                  REPLACE(${documento}::text, ' ', '')
              AND (
                REPLACE(duplicado.telefono, ' ', '') =
                  REPLACE(${telefono}::text, ' ', '')
                OR (
                  NULLIF(public.normalizar_telefono_bo(duplicado.telefono), '') IS NOT NULL
                  AND public.normalizar_telefono_bo(duplicado.telefono) =
                      public.normalizar_telefono_bo(${telefono}::text)
                )
              )
          ) = 1
        FOR UPDATE OF c
      )
    ) OR (
      ${rol} = 'inversionista'
      AND EXISTS (
        SELECT 1 FROM public.inversionistas i
        WHERE i.id = ${id}::bigint
          AND i.estado = 'activo'
          AND i.usuario_id IS NULL
          AND (to_jsonb(i)->>'acceso_central_desde') IS NULL
          AND REPLACE(i.documento, ' ', '') =
              REPLACE(${documento}::text, ' ', '')
          AND (
            REPLACE(i.telefono, ' ', '') =
              REPLACE(${telefono}::text, ' ', '')
            OR (
              NULLIF(public.normalizar_telefono_bo(i.telefono), '') IS NOT NULL
              AND public.normalizar_telefono_bo(i.telefono) =
                  public.normalizar_telefono_bo(${telefono}::text)
            )
          )
          AND (
            SELECT count(*)
            FROM public.inversionistas duplicado
            WHERE duplicado.estado = 'activo'
              AND REPLACE(duplicado.documento, ' ', '') =
                  REPLACE(${documento}::text, ' ', '')
              AND (
                REPLACE(duplicado.telefono, ' ', '') =
                  REPLACE(${telefono}::text, ' ', '')
                OR (
                  NULLIF(public.normalizar_telefono_bo(duplicado.telefono), '') IS NOT NULL
                  AND public.normalizar_telefono_bo(duplicado.telefono) =
                      public.normalizar_telefono_bo(${telefono}::text)
                )
              )
          ) = 1
        FOR UPDATE OF i
      )
    )
    RETURNING jti_hash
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

export async function leerTokenPortal(rol, token) {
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

  return {
    id: payload.personaId,
    hash: await hashIdentificadorSesion(payload.jti)
  };
}

export async function verificarSesionPortal(rol, token) {
  const identidad = await leerTokenPortal(rol, token);

  if (!identidad) return null;

  const [sesion] = await sql`
    SELECT 1
    FROM public.portal_sesiones s
    WHERE s.jti_hash = ${identidad.hash}
      AND s.rol = ${rol}
      AND s.persona_id = ${identidad.id}::bigint
      AND s.revocado_en IS NULL
      AND s.expira_en > NOW()
      AND (
        (
          s.rol = 'cliente'
          AND EXISTS (
            SELECT 1 FROM public.clientes c
            WHERE c.id = s.persona_id
              AND c.estado = 'activo'
              AND c.usuario_id IS NULL
              AND (to_jsonb(c)->>'acceso_central_desde') IS NULL
          )
        ) OR (
          s.rol = 'inversionista'
          AND EXISTS (
            SELECT 1 FROM public.inversionistas i
            WHERE i.id = s.persona_id
              AND i.estado = 'activo'
              AND i.usuario_id IS NULL
              AND (to_jsonb(i)->>'acceso_central_desde') IS NULL
          )
        )
      )
    LIMIT 1
  `;

  return sesion ? identidad : null;
}

// Sesion valida Y la persona sigue activa. Devuelve { id, hash } o null.
export async function autenticarPortal(
  rol,
  token,
  central = undefined
) {
  if (!Object.hasOwn(PORTAL, rol)) return null;

  if (authUsuarioHabilitado() && central !== undefined) {
    return resolverPerfilComercial(central, rol);
  }

  return verificarSesionPortal(rol, token);
}

export async function autenticarPortalDesdeCookies(rol, almacen) {
  if (!Object.hasOwn(PORTAL, rol)) return null;

  return autenticarPortal(
    rol,
    almacen.get(PORTAL[rol].cookie)?.value,
    almacen.get(USUARIO_COOKIE_NAME)?.value
  );
}

export async function prepararRevocarSesionPortal(rol, token) {
  const sesion = await leerTokenPortal(rol, token);

  if (!sesion) return null;

  return {
    consulta: sql`
    UPDATE public.portal_sesiones
    SET revocado_en = NOW()
    WHERE jti_hash = ${sesion.hash}
      AND rol = ${rol}
      AND persona_id = ${sesion.id}::bigint
      AND revocado_en IS NULL
    RETURNING jti_hash
  `
  };
}

// buscarPersona(documento, telefono) -> { id, nombre } | null

async function buscarPersonaPortal(rol, documento, telefono) {
  const configuracion = {
    cliente: {
      tabla: "clientes",
      documento: "numero_documento",
      nombre: "nombre_completo"
    },
    inversionista: {
      tabla: "inversionistas",
      documento: "documento",
      nombre: "nombre"
    }
  };

  if (!Object.hasOwn(configuracion, rol)) return null;

  const cfg = configuracion[rol];

  // Identificadores provenientes exclusivamente
  // de la configuracion interna, nunca del request.
  const filas = await sql.query(`
    SELECT id, ${cfg.nombre} AS nombre,
           (
             usuario_id IS NULL
             AND acceso_central_desde IS NULL
           ) AS acceso_antiguo
    FROM public.${cfg.tabla}
    WHERE REPLACE(${cfg.documento}, ' ', '') =
          REPLACE($1::text, ' ', '')
      AND (
        REPLACE(telefono, ' ', '') =
          REPLACE($2::text, ' ', '')
        OR (
          NULLIF(public.normalizar_telefono_bo(telefono), '') IS NOT NULL
          AND public.normalizar_telefono_bo(telefono) =
              public.normalizar_telefono_bo($2::text)
        )
      )
      AND estado = 'activo'
    LIMIT 2
  `, [documento, telefono]);

  if (
    filas.length !== 1 ||
    filas[0].acceso_antiguo !== true
  ) return null;

  return {
    id: String(filas[0].id),
    nombre: filas[0].nombre
  };
}

export async function procesarLoginPortal(request, rol) {
  if (!Object.hasOwn(PORTAL, rol)) {
    return NextResponse.json(
      { error: "Solicitud no permitida" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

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

    const persona = await buscarPersonaPortal(rol, documento, telefono);
    if (!persona) {
      return responder(
        { error: "No se encontró una cuenta con esos datos" },
        401
      );
    }

    const token = await crearSesionPortal(
      rol,
      persona.id,
      await obtenerSesionesAnteriores(request.cookies),
      { documento, telefono }
    );

    if (!token) {
      return responder(
        { error: "No se encontró una cuenta con esos datos" },
        401
      );
    }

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

    eliminarCookiesComerciales(respuesta, cookiesComerciales());
    respuesta.cookies.set(cfg.cookie, token, PORTAL_COOKIE_OPTIONS);
    return respuesta;
  } catch (e) {
    console.error("portal login " + rol + ":", e?.message);
    return responder({ error: "Servicio temporalmente no disponible" }, 503);
  }
}

// Revoca las sesiones del navegador en una sola transaccion.
export async function cerrarAccesosComerciales(
  almacen,
  alcance = "comercial"
) {
  if (!["comercial", "admin", "integral"].includes(alcance)) {
    throw new Error("Alcance de cierre invalido");
  }

  obtenerSecretoSesion();

  const comerciales = [
    {
      nombre: USUARIO_COOKIE_NAME,
      opciones: USUARIO_COOKIE_OPTIONS,
      preparar: prepararRevocarSesionUsuario
    },
    {
      nombre: AGENTE_COOKIE_NAME,
      opciones: AGENTE_COOKIE_OPTIONS,
      preparar: prepararRevocarSesionAgente
    },
    ...Object.keys(PORTAL).map(rol => ({
      nombre: PORTAL[rol].cookie,
      opciones: PORTAL_COOKIE_OPTIONS,
      preparar: token => prepararRevocarSesionPortal(rol, token)
    }))
  ];

  const administrativa = {
    nombre: COOKIE_NAME,
    opciones: COOKIE_OPTIONS,
    preparar: prepararRevocarSesionAdmin
  };

  const cookiesSesion =
    alcance === "admin"
      ? [administrativa]
      : alcance === "integral"
        ? [administrativa, ...comerciales]
        : comerciales;

  const consultas = [];

  for (const cfg of cookiesSesion) {
    const token = almacen.get(cfg.nombre)?.value;

    if (!token) continue;

    const preparada = await cfg.preparar(token);

    if (preparada) {
      consultas.push(preparada.consulta);
    }
  }

  if (consultas.length) {
    await sql.transaction(consultas);
  }

  return cookiesSesion.map(({ nombre, opciones }) => ({
    nombre,
    opciones
  }));
}

export function eliminarCookiesComerciales(respuesta, sesiones) {
  for (const { nombre, opciones } of sesiones) {
    respuesta.cookies.set(nombre, "", {
      ...opciones,
      maxAge: 0
    });
  }
}

export async function procesarLogoutPortal(request, rol) {
  if (!Object.hasOwn(PORTAL, rol) && rol !== "agente") {
    return NextResponse.json(
      { error: "Solicitud no permitida" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const origen = request.headers.get("origin");

  if (!origen || origen !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Solicitud no permitida" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const sesiones = await cerrarAccesosComerciales(request.cookies);

    const respuesta = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );

    eliminarCookiesComerciales(respuesta, sesiones);

    return respuesta;
  } catch {
    return NextResponse.json(
      { error: "No se pudo cerrar la sesion. Intenta nuevamente." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}


export async function obtenerSesionesAnteriores(almacen) {
  const central = await leerTokenUsuario(
    almacen.get(USUARIO_COOKIE_NAME)?.value
  );

  const agente = await leerTokenAgente(
    almacen.get(AGENTE_COOKIE_NAME)?.value
  );

  const cliente = await leerTokenPortal(
    "cliente",
    almacen.get(PORTAL.cliente.cookie)?.value
  );

  const inversionista = await leerTokenPortal(
    "inversionista",
    almacen.get(PORTAL.inversionista.cookie)?.value
  );

  return Object.freeze({
    usuario: central?.hash ?? null,
    agente: agente?.sessionHash ?? null,
    cliente: cliente?.hash ?? null,
    inversionista: inversionista?.hash ?? null
  });
}

export function cookiesComerciales() {
  return [
    {
      nombre: USUARIO_COOKIE_NAME,
      opciones: USUARIO_COOKIE_OPTIONS
    },
    {
      nombre: AGENTE_COOKIE_NAME,
      opciones: AGENTE_COOKIE_OPTIONS
    },
    ...Object.keys(PORTAL).map(rol => ({
      nombre: PORTAL[rol].cookie,
      opciones: PORTAL_COOKIE_OPTIONS
    }))
  ];
}
