// Navegador: activar o confirmar la huella / llave (WebAuthn)
// contra /api/auth/usuario/mfa. Lanza Error con un codigo:
// CANCELADO (la persona cancelo), RECHAZADO o NO_DISPONIBLE.

async function pedir(cuerpo) {
  const respuesta = await fetch("/api/auth/usuario/mfa", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok || datos?.ok !== true) {
    throw new Error("RECHAZADO");
  }

  return datos;
}

export async function ejecutarMfa(operacion, { password = null, recordar = false } = {}) {
  let navegador;

  try {
    navegador = await import("@simplewebauthn/browser");
  } catch {
    throw new Error("NO_DISPONIBLE");
  }

  if (!navegador.browserSupportsWebAuthn?.()) {
    throw new Error("NO_DISPONIBLE");
  }

  const inicio = { accion: "iniciar", operacion };
  if (operacion === "registrar_factor" && password) inicio.password = password;

  const { opciones } = await pedir(inicio);

  if (!opciones || typeof opciones.challenge !== "string") {
    throw new Error("RECHAZADO");
  }

  let respuesta;

  try {
    respuesta = operacion === "registrar_factor"
      ? await navegador.startRegistration({ optionsJSON: opciones })
      : await navegador.startAuthentication({ optionsJSON: opciones });
  } catch (error) {
    throw new Error(error?.name === "NotAllowedError" ? "CANCELADO" : "RECHAZADO");
  }

  await pedir({
    accion: "completar",
    operacion,
    desafio: opciones.challenge,
    respuesta,
    recordar: operacion === "verificar_factor" && recordar === true
  });
}

// Códigos (app de códigos o respaldo) contra
// /api/auth/usuario/mfa/codigo. Lanza Error("RECHAZADO") si falla.
export async function enviarCodigo(accion, datos = {}) {
  const respuesta = await fetch("/api/auth/usuario/mfa/codigo", {
    method: "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion, ...datos })
  });

  const cuerpo = await respuesta.json().catch(() => null);

  if (!respuesta.ok || cuerpo?.ok !== true) {
    throw new Error("RECHAZADO");
  }

  return cuerpo;
}
