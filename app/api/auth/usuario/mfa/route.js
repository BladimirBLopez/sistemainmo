import { NextResponse } from "next/server";


import {
  USUARIO_COOKIE_NAME,
  USUARIO_COOKIE_OPTIONS,
  verificarSesionUsuario
} from "@/lib/auth-usuario";

import {
  iniciarDesafioMfa,
  completarDesafioMfa
} from "@/lib/webauthn-usuario";

import {
  leerJsonLimitado
} from "@/lib/http-json";

import {
  DISPOSITIVO_COOKIE,
  DISPOSITIVO_COOKIE_OPTIONS,
  recordarDispositivo
} from "@/lib/dispositivo-confiable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function responder(status, datos) {
  return NextResponse.json(datos, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    }
  });
}

export async function POST(request) {

  if (
    request.headers.get("origin") !==
    new URL(request.url).origin
  ) {
    return responder(403, {
      error: "Origen no permitido"
    });
  }

  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") || ""
    )
  ) {
    return responder(415, {
      error: "Se requiere JSON"
    });
  }

  try {
    const token = request.cookies.get(
      USUARIO_COOKIE_NAME
    )?.value;

    if (
      !token ||
      !await verificarSesionUsuario(token)
    ) {
      return responder(401, {
        error: "Sesion no autorizada"
      });
    }

    const lectura = await leerJsonLimitado(
      request, 65536
    );

    if (!lectura.ok) {
      return responder(lectura.status, {
        error: "Solicitud incorrecta"
      });
    }

    const datos = lectura.datos;

    if (
      !datos ||
      typeof datos !== "object" ||
      Array.isArray(datos)
    ) {
      return responder(400, {
        error: "Solicitud incorrecta"
      });
    }

    const { accion, operacion } = datos;

    if (
      !["iniciar", "completar"].includes(accion) ||
      !["registrar_factor", "verificar_factor"]
        .includes(operacion)
    ) {
      return responder(400, {
        error: "Operacion incorrecta"
      });
    }

    if (accion === "iniciar") {
      const password = datos.password ?? null;

      if (
        password !== null &&
        (
          operacion !== "registrar_factor" ||
          typeof password !== "string" ||
          Buffer.byteLength(password, "utf8") > 72 ||
          !password
        )
      ) {
        return responder(400, {
          error: "Solicitud incorrecta"
        });
      }

      const opciones = await iniciarDesafioMfa(
        token, operacion, request, password
      );

      if (!opciones) {
        return responder(403, {
          error: "No se pudo iniciar la verificacion"
        });
      }

      return responder(200, {
        ok: true,
        opciones
      });
    }

    const { desafio, respuesta } = datos;

    if (
      typeof desafio !== "string" ||
      !desafio ||
      desafio.length > 1024 ||
      !respuesta ||
      typeof respuesta !== "object" ||
      Array.isArray(respuesta)
    ) {
      return responder(400, {
        error: "Respuesta incorrecta"
      });
    }

    const resultado = await completarDesafioMfa(
      token,
      operacion,
      desafio,
      respuesta,
      request
    );

    if (!resultado) {
      return responder(403, {
        error: "No se pudo completar la verificacion"
      });
    }

    if (
      operacion === "verificar_factor" &&
      (
        typeof resultado.nuevoToken !== "string" ||
        !resultado.nuevoToken
      )
    ) {
      return responder(503, {
        error: "No se pudo renovar la sesion"
      });
    }

    const salida = responder(200, {
      ok: true,
      operacion
    });

    if (operacion === "verificar_factor") {
      salida.cookies.set(
        USUARIO_COOKIE_NAME,
        resultado.nuevoToken,
        USUARIO_COOKIE_OPTIONS
      );

      // "No volver a pedir en este dispositivo por 30 dias".
      if (datos.recordar === true) {
        const dispositivo = await recordarDispositivo(resultado.nuevoToken);

        if (dispositivo) {
          salida.cookies.set(
            DISPOSITIVO_COOKIE,
            dispositivo,
            DISPOSITIVO_COOKIE_OPTIONS
          );
        }
      }
    }

    return salida;
  } catch (error) {
    console.error("MFA usuario:", error?.code);

    return responder(503, {
      error: "Servicio temporalmente no disponible"
    });
  }
}
