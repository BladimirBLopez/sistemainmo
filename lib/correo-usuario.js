import "server-only";

import {
  emitirTokenUsuario
} from "@/lib/tokens-usuario";

import {
  prepararCorreoUsuario
} from "@/lib/correo-plantillas";

import {
  enviarCorreo,
  correoHabilitado
} from "@/lib/correo";

const TIPOS = new Set([
  "verificar_email",
  "recuperar_password"
]);

// Operacion exclusivamente interna.
// No devuelve tokens, enlaces, identificadores
// del proveedor ni datos de la cuenta.

async function emitirYEnviarCorreoUsuario(
  email,
  tipo
) {
  if (
    typeof tipo !== "string" ||
    !TIPOS.has(tipo) ||
    !correoHabilitado()
  ) {
    return;
  }

  const emision =
    await emitirTokenUsuario(email, tipo);

  if (!emision) {
    return;
  }

  const correo =
    prepararCorreoUsuario(tipo, emision);

  if (!correo) {
    return;
  }

  // No se reintenta automaticamente.
  // La aceptacion del proveedor no garantiza
  // la entrega efectiva al destinatario.

  await enviarCorreo(correo);
}

// El programador debe registrar una funcion,
// no ejecutarla inmediatamente.
// Las rutas HTTP proporcionaran after() de Next.js.
// No se inicia trabajo sin un programador valido.

export function programarCorreoUsuario(
  email,
  tipo,
  programar
) {
  if (
    typeof programar !== "function" ||
    typeof tipo !== "string" ||
    !TIPOS.has(tipo)
  ) {
    return false;
  }

  try {
    programar(async () => {
      try {
        await emitirYEnviarCorreoUsuario(
          email,
          tipo
        );
      } catch {
        // No registrar excepciones originales,
        // tokens, correos ni credenciales.
        console.error(
          "correo_usuario: procesamiento_fallido"
        );
      }
    });

    return true;
  } catch {
    console.error(
      "correo_usuario: programacion_fallida"
    );

    return false;
  }
}
