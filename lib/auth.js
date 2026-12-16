import { SignJWT, jwtVerify } from "jose";

export const COOKIE_NAME = "sistemainmo_session";

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7
};

export function obtenerSecretoSesion() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET no configurado");
  }
  return secret;
}

export function secretKey() {
  return new TextEncoder().encode(obtenerSecretoSesion());
}

const JWT_ISSUER = "sistemainmo";
const JWT_ALGORITHM = "HS256";

export async function firmarTokenSesion(
  datos,
  audiencia,
  expiracion,
  sujeto,
  jti
) {
  const jwt = new SignJWT(datos)
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setIssuedAt()
    .setIssuer(JWT_ISSUER)
    .setAudience(audiencia);

  if (sujeto !== undefined) {
    jwt.setSubject(sujeto);
  }

  if (jti !== undefined) {
    jwt.setJti(jti);
  }

  return jwt
    .setExpirationTime(expiracion)
    .sign(secretKey());
}

export async function verificarTokenSesion(token, audiencia) {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: [JWT_ALGORITHM],
      issuer: JWT_ISSUER,
      audience: audiencia
    });

    return payload;
  } catch {
    return null;
  }
}

export async function verificarTokenAdmin(token) {
  const payload = await verificarTokenSesion(
    token,
    "sistemainmo-admin"
  );

  if (
    payload?.rol !== "admin" ||
    payload.sub !== "admin" ||
    typeof payload.jti !== "string" ||
    !SESION_JTI_RE.test(payload.jti) ||
    !Number.isInteger(payload.exp)
  ) return null;

  return payload;
}

export const SESION_ID_RE = /^[1-9]\d{0,18}$/;

export const SESION_JTI_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function hashIdentificadorSesion(jti) {
  const bytes = new TextEncoder().encode(jti);
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    bytes
  );

  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}
