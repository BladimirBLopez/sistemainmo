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


export function adminCentralHabilitado() {
  return process.env.AUTH_ADMIN_CENTRAL_HABILITADO === "true";
}


export function mfaUsuarioHabilitado() {
  return (
    authUsuarioHabilitado() &&
    process.env.AUTH_MFA_HABILITADO === "true"
  );
}
