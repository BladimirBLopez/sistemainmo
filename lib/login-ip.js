import { obtenerSecretoSesion } from "@/lib/auth";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export function obtenerIpHash(request) {
  const ip = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]?.trim();

  if (!ip) {
    throw new Error("IP no disponible");
  }

  const secret = obtenerSecretoSesion();

  return createHmac("sha256", secret)
    .update(`login-ip:${ip}`)
    .digest("hex");
}

export function obtenerEmailHash(email) {
  const secret = obtenerSecretoSesion();

  return createHmac("sha256", secret)
    .update(`login-email:${email}`)
    .digest("hex");
}


const OPERACIONES_USUARIO = new Set([
  "google_inicio_ip",
  "google_vinculacion_ip",
  "google_vinculacion_usuario",
  "google_callback_ip",
  "login_ip",
  "login_email",
  "registro_ip",
  "registro_email",
  "recuperacion_ip",
  "recuperacion_email",
  "verificacion_ip",
  "verificacion_email",
  "verificacion_consulta_ip",
  "recuperacion_consulta_ip",
  "mfa_reautenticacion_ip",
  "mfa_reautenticacion_usuario",
  "mfa_emision_ip",
  "mfa_emision_usuario",
  "mfa_verificacion_ip",
  "mfa_verificacion_usuario"
]);

export function obtenerClaveIntentoUsuario(
  operacion,
  identificador
) {
  if (!OPERACIONES_USUARIO.has(operacion)) {
    throw new Error("Operacion de acceso invalida");
  }

  if (
    typeof identificador !== "string" ||
    identificador.length < 1 ||
    identificador.length > 254 ||
    identificador !== identificador.trim() ||
    /[\u0000-\u001F\u007F]/.test(identificador)
  ) {
    throw new Error("Identificador de acceso invalido");
  }

  return createHmac(
    "sha256",
    obtenerSecretoSesion()
  )
    .update(
      JSON.stringify([
        "usuario-acceso-v1",
        operacion,
        identificador
      ])
    )
    .digest("hex");
}


export function obtenerIpUsuario(request) {
  if (process.env.VERCEL !== "1") {
    throw new Error("Infraestructura IP no autorizada");
  }

  const ip = request.headers
    .get("x-vercel-forwarded-for")
    ?.trim();

  if (!ip || !isIP(ip)) {
    throw new Error("IP de usuario invalida");
  }

  if (isIP(ip) === 6) {
    const normalizada = new URL(
      `http://[${ip}]/`
    ).hostname.slice(1, -1);

    return normalizada;
  }

  return ip;
}

export function obtenerClaveIpUsuario(
  request,
  operacion
) {
  if (
    typeof operacion !== "string" ||
    !operacion.endsWith("_ip")
  ) {
    throw new Error("Operacion IP invalida");
  }

  return obtenerClaveIntentoUsuario(
    operacion,
    obtenerIpUsuario(request)
  );
}
