import "server-only";

import {
  correoHabilitado
} from "@/lib/correo";

export function authUsuarioHabilitado() {
  return (
    process.env.AUTH_USUARIO_HABILITADO === "true"
  );
}

export function registroUsuarioHabilitado() {
  return (
    authUsuarioHabilitado() &&
    correoHabilitado()
  );
}
