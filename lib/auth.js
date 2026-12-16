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

export async function crearSesion() {
  return firmarTokenSesion(
    { rol: "admin" },
    "sistemainmo-admin",
    "7d"
  );
}

export async function verificarSesion(token) {
  const payload = await verificarTokenSesion(
    token,
    "sistemainmo-admin"
  );

  return payload?.rol === "admin";
}
