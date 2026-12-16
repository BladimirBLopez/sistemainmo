import "server-only";

import {
  ORIGEN_PUBLICO,
  origenPublicoValido
} from "@/lib/origen-publico";

import {
  leerJsonLimitado
} from "@/lib/http-json";

const LIMITE_JSON_USUARIO = 8192;

const TIPO_JSON =
  /^application\/json(?:\s*;\s*charset\s*=\s*(?:"utf-8"|utf-8))?$/i;

const ERRORES = Object.freeze({
  400: "Solicitud incorrecta",
  401: "Credenciales incorrectas",
  403: "Solicitud no permitida",
  405: "Metodo no permitido",
  408: "Tiempo de solicitud agotado",
  413: "Solicitud demasiado grande",
  415: "Formato no permitido",
  429: "Demasiadas solicitudes",
  503: "Servicio no disponible"
});

function cabecerasUsuario() {
  return new Headers({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Type": "application/json; charset=utf-8"
  });
}

export function responderUsuario(status = 200) {
  const permitido =
    Number.isInteger(status) &&
    (
      status === 200 ||
      status === 202 ||
      Object.hasOwn(ERRORES, status)
    );

  if (!permitido) {
    status = 503;
  }

  const headers = cabecerasUsuario();

  if (status === 405) {
    headers.set("Allow", "POST");
  }

  const cuerpo = status === 200 || status === 202
    ? { ok: true }
    : { error: ERRORES[status] };

  return new Response(
    JSON.stringify(cuerpo),
    { status, headers }
  );
}

export function responderConsultaUsuario(valido) {
  if (typeof valido !== "boolean") {
    return responderUsuario(503);
  }

  return new Response(
    JSON.stringify({ valido }),
    {
      status: 200,
      headers: cabecerasUsuario()
    }
  );
}

export function validarPostUsuario(request) {
  try {
    if (request.method !== "POST") {
      return responderUsuario(405);
    }

    if (
      !origenPublicoValido(request) ||
      request.headers.get("origin") !== ORIGEN_PUBLICO
    ) {
      return responderUsuario(403);
    }

    const sitio = request.headers.get("sec-fetch-site");

    if (sitio !== null && sitio !== "same-origin") {
      return responderUsuario(403);
    }

    return null;
  } catch {
    return responderUsuario(400);
  }
}

export async function leerPostJsonUsuario(request) {
  const rechazo = validarPostUsuario(request);

  if (rechazo) {
    return { respuesta: rechazo };
  }

  try {
    const tipo =
      request.headers.get("content-type") || "";

    if (!TIPO_JSON.test(tipo.trim())) {
      return {
        respuesta: responderUsuario(415)
      };
    }

    const lectura = await leerJsonLimitado(
      request,
      LIMITE_JSON_USUARIO
    );

    if (!lectura.ok) {
      const status = [400, 408, 413].includes(
        lectura.status
      ) ? lectura.status : 503;

      return {
        respuesta: responderUsuario(status)
      };
    }

    if (
      !lectura.datos ||
      typeof lectura.datos !== "object" ||
      Array.isArray(lectura.datos)
    ) {
      return {
        respuesta: responderUsuario(400)
      };
    }

    return { datos: lectura.datos };
  } catch {
    return {
      respuesta: responderUsuario(503)
    };
  }
}
