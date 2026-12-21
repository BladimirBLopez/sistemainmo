import "server-only";

import {
  correoHabilitado
} from "@/lib/correo";

// El registro con correo y contrasena necesita poder
// enviar el correo de verificacion (RESEND_API_KEY y
// EMAIL_FROM). Mientras no haya correo, se entra con
// Google o por invitacion.
export function registroUsuarioHabilitado() {
  return correoHabilitado();
}
