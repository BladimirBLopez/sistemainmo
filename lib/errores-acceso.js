// Mensajes para el usuario cuando falla el ingreso con Google.
// El codigo llega en la URL (?error=codigo) desde el callback.
const ERRORES_ACCESO = {
  cancelado: "Cancelaste el ingreso con Google. Puedes intentarlo de nuevo.",
  intentos: "Demasiados intentos seguidos. Espera 15 minutos y vuelve a intentar.",
  verificacion: "Esa cuenta de Google no sirve para entrar. Usa una cuenta Gmail (@gmail.com).",
  nombre: "Tu cuenta de Google no tiene nombre. Agrégalo en Google y vuelve a intentar.",
  vincular: "Ya tienes una cuenta con ese correo. Entra con tu correo y contraseña, y luego conecta Google desde Mi cuenta.",
  sinacceso: "Esa cuenta está desactivada. Escríbenos por WhatsApp y te ayudamos.",
  google: "No se pudo completar el ingreso con Google. Intenta de nuevo."
};

export function mensajeErrorAcceso(codigo) {
  return typeof codigo === "string" && Object.hasOwn(ERRORES_ACCESO, codigo)
    ? ERRORES_ACCESO[codigo]
    : "";
}
