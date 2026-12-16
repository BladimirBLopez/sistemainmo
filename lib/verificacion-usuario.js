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
  validarNombreUsuario,
  validarPasswordNueva
} from "@/lib/validacion-usuario";

import {
  generarHashPassword
} from "@/lib/password";

import {
  consultarTokenUsuario,
  activarUsuarioConToken
} from "@/lib/tokens-usuario";

const TIPO = "verificar_email";

const LIMITES = Object.freeze({
  ip: 10,
  email: 3
});

// Solicitud interna de verificacion.
// Nunca devuelve tokens ni resultados del proveedor.
export async function solicitarVerificacionUsuario(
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
    "verificacion_ip"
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

  const claveEmail =
    obtenerClaveIntentoUsuario(
      "verificacion_email",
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

// Consulta preliminar sin activar cuentas,
// consumir tokens ni crear sesiones.
// Su futura ruta debe limitar las solicitudes.
export async function consultarVerificacionUsuario(
  token
) {
  const resultado =
    await consultarTokenUsuario(
      token,
      TIPO
    );

  return {
    valido: resultado !== null
  };
}


// Confirmacion definitiva.
// No crea sesiones ni devuelve datos sensibles.
export async function confirmarVerificacionUsuario(
  request,
  datos
) {
  const claveIp = obtenerClaveIpUsuario(
    request,
    "verificacion_ip"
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
    campos.length !== 3 ||
    !Object.hasOwn(datos, "token") ||
    !Object.hasOwn(datos, "nombre_completo") ||
    !Object.hasOwn(datos, "password")
  ) {
    return {
      estado: "datos_invalidos"
    };
  }

  const nombre =
    validarNombreUsuario.safeParse(
      datos.nombre_completo
    );

  const password =
    validarPasswordNueva.safeParse(
      datos.password
    );

  if (!nombre.success || !password.success) {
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

  const activado =
    await activarUsuarioConToken(
      datos.token,
      nombre.data,
      passwordHash
    );

  return {
    estado: activado
      ? "activado"
      : "token_invalido"
  };
}
