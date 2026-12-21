import {
  programarCorreoUsuario
} from "@/lib/correo-usuario";

import {
  obtenerClaveIpUsuario,
  obtenerClaveIntentoUsuario
} from "@/lib/login-ip";

import {
  reservarIntentoUsuario
} from "@/lib/limites";

import {
  validarRegistroUsuario,
  validarLoginUsuario
} from "@/lib/validacion-usuario";

import {
  registrarUsuarioPendiente
} from "@/lib/registro-usuario";

import {
  autenticarUsuarioPassword
} from "@/lib/login-usuario";

import {
  iniciarSesionUsuario,
  hashSesionAnterior
} from "@/lib/auth-usuario";
import { hashDispositivoDe } from "@/lib/dispositivo-confiable";

const LIMITES = Object.freeze({
  registro_ip: 5,
  registro_email: 3,
  login_ip: 20,
  login_email: 5
});

async function reservarPorIp(request, operacion) {
  const clave = obtenerClaveIpUsuario(
    request,
    operacion
  );

  return reservarIntentoUsuario(
    clave,
    LIMITES[operacion]
  );
}

async function reservarPorEmail(email, operacion) {
  const clave = obtenerClaveIntentoUsuario(
    operacion,
    email
  );

  return reservarIntentoUsuario(
    clave,
    LIMITES[operacion]
  );
}

export async function procesarRegistroUsuario(
  request,
  datos,
  programar
) {
  if (typeof programar !== "function") {
    return {
      estado: "registro_no_disponible"
    };
  }

  if (!(await reservarPorIp(
    request,
    "registro_ip"
  ))) {
    return {
      estado: "limite_ip"
    };
  }

  const validacion =
    validarRegistroUsuario.safeParse(datos);

  if (!validacion.success) {
    return {
      estado: "datos_invalidos"
    };
  }

  if (!(await reservarPorEmail(
    validacion.data.email,
    "registro_email"
  ))) {
    return {
      estado: "limite_email"
    };
  }

  const resultado = await registrarUsuarioPendiente(
    validacion.data
  );

  if (
    resultado.estado === "pendiente" ||
    resultado.estado === "correo_existente"
  ) {
    if (!programarCorreoUsuario(
      validacion.data.email,
      "verificar_email",
      programar
    )) {
      return {
        estado: "registro_no_disponible"
      };
    }

    return {
      estado: "aceptado"
    };
  }

  return resultado;
}

export async function procesarLoginUsuario(
  request,
  datos
) {
  if (!(await reservarPorIp(
    request,
    "login_ip"
  ))) {
    return {
      estado: "limite_ip"
    };
  }

  const validacion =
    validarLoginUsuario.safeParse(datos);

  if (!validacion.success) {
    return {
      estado: "credenciales_invalidas"
    };
  }

  if (!(await reservarPorEmail(
    validacion.data.email,
    "login_email"
  ))) {
    return {
      estado: "limite_email"
    };
  }

  const identidad =
    await autenticarUsuarioPassword(
      validacion.data
    );

  if (!identidad) {
    return {
      estado: "credenciales_invalidas"
    };
  }

  const { token } = await iniciarSesionUsuario(
    identidad.usuarioId,
    identidad.sessionVersion,
    await hashSesionAnterior(request.cookies),
    hashDispositivoDe(request.cookies)
  );

  return {
    estado: "autorizado",
    token
  };
}
