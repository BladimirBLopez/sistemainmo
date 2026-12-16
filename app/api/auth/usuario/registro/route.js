import { after } from "next/server";

import {
  registroUsuarioHabilitado
} from "@/lib/activacion-usuario";

import {
  leerPostJsonUsuario,
  responderUsuario
} from "@/lib/http-usuario";

import {
  procesarRegistroUsuario
} from "@/lib/acceso-usuario";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  try {
    if (!registroUsuarioHabilitado()) {
      return responderUsuario(503);
    }

    const lectura = await leerPostJsonUsuario(
      request
    );

    if (lectura.respuesta) {
      return lectura.respuesta;
    }

    const resultado = await procesarRegistroUsuario(
      request,
      lectura.datos,
      after
    );

    switch (resultado.estado) {
      case "aceptado":
      case "limite_email":
        return responderUsuario(202);

      case "datos_invalidos":
        return responderUsuario(400);

      case "limite_ip":
        return responderUsuario(429);

      default:
        return responderUsuario(503);
    }
  } catch {
    console.error(
      "registro_usuario: solicitud_fallida"
    );

    return responderUsuario(503);
  }
}
