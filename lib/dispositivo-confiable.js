import { createHmac, randomBytes } from "node:crypto";
import { sqlAuth as sql } from "@/lib/db";
import { obtenerSecretoSesion } from "@/lib/auth";
import { leerTokenUsuario } from "@/lib/auth-usuario";

// Dispositivo confiable: "no volver a pedir la huella en este
// celular por 30 dias". El navegador guarda un token aleatorio
// (cookie httpOnly); la base guarda solo su HMAC.

export const DISPOSITIVO_COOKIE = "sistemainmo_dispositivo";

export const DISPOSITIVO_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 30
};

export function hashDispositivo(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return null;
  }

  return createHmac("sha256", obtenerSecretoSesion())
    .update("dispositivo|" + token)
    .digest("hex");
}

// Hash del dispositivo que trae la solicitud (o null).
export function hashDispositivoDe(cookies) {
  return hashDispositivo(cookies.get(DISPOSITIVO_COOKIE)?.value);
}

// Marca este navegador como confiable para la sesion recien
// verificada. Devuelve el token para guardarlo en la cookie.
export async function recordarDispositivo(tokenSesion) {
  const sesion = await leerTokenUsuario(tokenSesion);
  if (!sesion) return null;

  const token = randomBytes(32).toString("base64url");

  const [fila] = await sql.transaction([
    sql`
      SELECT public.recordar_dispositivo_mfa(
        ${sesion.id}::bigint, ${sesion.version}::bigint,
        ${sesion.hash}, ${hashDispositivo(token)}
      ) AS ok
    `
  ], { isolationLevel: "Serializable" });

  return fila[0]?.ok === true ? token : null;
}
