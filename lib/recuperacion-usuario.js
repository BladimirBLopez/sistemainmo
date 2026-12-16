import "server-only";

import {
  programarCorreoUsuario
} from "@/lib/correo-usuario";

import {
  obtenerClaveIpUsuario,
  obtenerClaveIntentoUsuario
} from "@/lib/login-ip";

import {
  reservarIntentoUsuario
} from "@/lib/login-limite";

import {
  validarEmailUsuario,
  validarPasswordNueva
} from "@/lib/validacion-usuario";

import {
  generarHashPassword
} from "@/lib/password";

import {
  consultarTokenUsuario,
  restablecerPasswordConToken
} from "@/lib/tokens-usuario";

const TIPO = "recuperar_password";

const LIMITES = Object.freeze({
  ip: 10,
  email: 3
});

// Solicitud interna de recuperacion.
// Nunca devuelve tokens ni resultados del proveedor.
export async function solicitarRecuperacionUsuario(
  request,
  correo,
  programar
) {
  if (typeof programar !== "function") {
    return {
      estado: "no_disponible"
    };
  }

  const claveIp = obtenerClaveIpUsuario(
    request,
    "recuperacion_ip"
  );

  if (!(await reservarIntentoUsuario(
    claveIp,
    LIMITES.ip
  ))) {
    return {
      estado: "limite_ip"
    };
  }

  const validacion =
    validarEmailUsuario.safeParse(correo);

  if (!validacion.success) {
    return {
      estado: "datos_invalidos"
    };
  }

  const email = validacion.data;

  const claveEmail = obtenerClaveIntentoUsuario(
    "recuperacion_email",
    email
  );

  if (!(await reservarIntentoUsuario(
    claveEmail,
    LIMITES.email
  ))) {
    return {
      estado: "aceptado"
    };
  }

  if (!programarCorreoUsuario(
    email,
    TIPO,
    programar
  )) {
    return {
      estado: "no_disponible"
    };
  }

  return { estado: "aceptado" };
}

// Consulta preliminar sin consumir el token.
// La futura ruta publica debe limitar solicitudes.
export async function consultarRecuperacionUsuario(
  token
) {
  const resultado = await consultarTokenUsuario(
    token,
    TIPO
  );

  return {
    valido: resultado !== null
  };
}

// Restablecimiento definitivo.
// No crea sesiones ni devuelve datos sensibles.
export async function confirmarRecuperacionUsuario(
  request,
  datos
) {
  const claveIp = obtenerClaveIpUsuario(
    request,
    "recuperacion_ip"
  );

  if (!(await reservarIntentoUsuario(
    claveIp,
    LIMITES.ip
  ))) {
    return {
      estado: "limite_ip"
    };
  }

  if (
    !datos ||
    typeof datos !== "object" ||
    Array.isArray(datos)
  ) {
    return {
      estado: "datos_invalidos"
    };
  }

  const campos = Object.keys(datos);

  if (
    campos.length !== 2 ||
    !Object.hasOwn(datos, "token") ||
    !Object.hasOwn(datos, "password")
  ) {
    return {
      estado: "datos_invalidos"
    };
  }

  const password =
    validarPasswordNueva.safeParse(
      datos.password
    );

  if (!password.success) {
    return {
      estado: "datos_invalidos"
    };
  }

  const candidato =
    await consultarTokenUsuario(
      datos.token,
      TIPO
    );

  if (!candidato) {
    return {
      estado: "token_invalido"
    };
  }

  const passwordHash =
    await generarHashPassword(
      password.data
    );

  const restablecido =
    await restablecerPasswordConToken(
      datos.token,
      passwordHash
    );

  return {
    estado: restablecido
      ? "restablecido"
      : "token_invalido"
  };
}
