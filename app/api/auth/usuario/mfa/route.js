import {
  iniciarDesafioMfa,
  completarDesafioMfa
} from "@/lib/webauthn-usuario";
import {
  responderMfa as responder,
  leerSolicitudMfa,
  ponerSesionVerificada
} from "@/lib/http-mfa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Huella o llave (WebAuthn): activar o confirmar.
export async function POST(request) {
  try {
    const { token, datos, respuesta } = await leerSolicitudMfa(request);
    if (respuesta) return respuesta;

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

    const { desafio, respuesta: credencial } = datos;

    if (
      typeof desafio !== "string" ||
      !desafio ||
      desafio.length > 1024 ||
      !credencial ||
      typeof credencial !== "object" ||
      Array.isArray(credencial)
    ) {
      return responder(400, {
        error: "Respuesta incorrecta"
      });
    }

    const resultado = await completarDesafioMfa(
      token,
      operacion,
      desafio,
      credencial,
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
      // "No volver a pedir en este dispositivo por 30 dias".
      await ponerSesionVerificada(salida, resultado.nuevoToken, datos.recordar);
    }

    return salida;
  } catch (error) {
    console.error("MFA usuario:", error?.code);

    return responder(503, {
      error: "Servicio temporalmente no disponible"
    });
  }
}
