import "server-only";

import {
  after
} from "next/server";

import {
  authUsuarioHabilitado,
  registroUsuarioHabilitado
} from "@/lib/activacion-usuario";

import {
  leerPostJsonUsuario,
  responderUsuario,
  responderConsultaUsuario
} from "@/lib/http-usuario";

import {
  obtenerClaveIpUsuario
} from "@/lib/login-ip";

import {
  reservarIntentoUsuario
} from "@/lib/login-limite";

import {
  solicitarVerificacionUsuario,
  consultarVerificacionUsuario,
  confirmarVerificacionUsuario
} from "@/lib/verificacion-usuario";

import {
  solicitarRecuperacionUsuario,
  consultarRecuperacionUsuario,
  confirmarRecuperacionUsuario
} from "@/lib/recuperacion-usuario";

const LIMITE_CONSULTA_IP = 20;

const MODALIDADES = Object.freeze({
  verificacion: Object.freeze({
    solicitar: solicitarVerificacionUsuario,
    consultar: consultarVerificacionUsuario,
    confirmar: confirmarVerificacionUsuario,
    claveConsulta: "verificacion_consulta_ip",
    exito: "activado"
  }),

  recuperacion: Object.freeze({
    solicitar: solicitarRecuperacionUsuario,
    consultar: consultarRecuperacionUsuario,
    confirmar: confirmarRecuperacionUsuario,
    claveConsulta: "recuperacion_consulta_ip",
    exito: "restablecido"
  })
});

function campoUnico(datos, campo) {
  return (
    Object.keys(datos).length === 1 &&
    Object.hasOwn(datos, campo)
  );
}

export function crearPostTokenUsuario(
  modalidad,
  operacion
) {
  if (
    typeof modalidad !== "string" ||
    !Object.hasOwn(MODALIDADES, modalidad) ||
    !["solicitar", "consultar", "confirmar"]
      .includes(operacion)
  ) {
    throw new Error("Operacion HTTP invalida");
  }

  const motor = MODALIDADES[modalidad];

  return async function POST(request) {
    try {
      if (!authUsuarioHabilitado()) {
        return responderUsuario(503);
      }

      if (
        operacion === "solicitar" &&
        !registroUsuarioHabilitado()
      ) {
        return responderUsuario(503);
      }

      const lectura = await leerPostJsonUsuario(
        request
      );

      if (lectura.respuesta) {
        return lectura.respuesta;
      }

      const datos = lectura.datos;

      if (operacion === "consultar") {
        const clave = obtenerClaveIpUsuario(
          request,
          motor.claveConsulta
        );

        if (!(await reservarIntentoUsuario(
          clave,
          LIMITE_CONSULTA_IP
        ))) {
          return responderUsuario(429);
        }

        if (
          !campoUnico(datos, "token") ||
          typeof datos.token !== "string"
        ) {
          return responderUsuario(400);
        }

        const resultado = await motor.consultar(
          datos.token
        );

        return responderConsultaUsuario(
          resultado.valido
        );
      }

      if (operacion === "solicitar") {
        if (
          !campoUnico(datos, "email") ||
          typeof datos.email !== "string"
        ) {
          return responderUsuario(400);
        }

        const resultado = await motor.solicitar(
          request,
          datos.email,
          after
        );

        switch (resultado.estado) {
          case "aceptado":
            return responderUsuario(202);

          case "datos_invalidos":
            return responderUsuario(400);

          case "limite_ip":
            return responderUsuario(429);

          default:
            return responderUsuario(503);
        }
      }

      const resultado = await motor.confirmar(
        request,
        datos
      );

      if (resultado.estado === motor.exito) {
        return responderUsuario(200);
      }

      switch (resultado.estado) {
        case "datos_invalidos":
        case "token_invalido":
          return responderUsuario(400);

        case "limite_ip":
          return responderUsuario(429);

        default:
          return responderUsuario(503);
      }
    } catch {
      console.error(
        "tokens_usuario: solicitud_fallida"
      );

      return responderUsuario(503);
    }
  };
}
