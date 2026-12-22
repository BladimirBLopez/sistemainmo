import { ORIGEN_PUBLICO } from "@/lib/origen-publico";

import {
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual
} from "node:crypto";

import {
  jwtVerify,
  createRemoteJWKSet
} from "jose";

import { obtenerSecretoSesion } from "@/lib/auth";

export const GOOGLE_OAUTH_COOKIE =
  "sistemainmo_google_oauth";

export const GOOGLE_OAUTH_PATH =
  "/api/auth/google";

export const GOOGLE_OAUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: GOOGLE_OAUTH_PATH,
  maxAge: 600
};

const GOOGLE_CALLBACK =
  "/api/auth/google/callback";

const CLAVES_GOOGLE = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
  { timeoutDuration: 10000 }
);

const STATE_RE = /^[A-Za-z0-9_-]{32}$/;
const NONCE_RE = /^[A-Za-z0-9_-]{32}$/;
const PKCE_RE = /^[A-Za-z0-9_-]{64}$/;

function configuracionGoogle() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const secreto = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !secreto) {
    throw new Error("Google OAuth no configurado");
  }

  return { clientId, secreto };
}

export const GOOGLE_OAUTH_ORIGEN =
  ORIGEN_PUBLICO;

export function origenGoogleValido(request) {
  return new URL(request.url).origin ===
    GOOGLE_OAUTH_ORIGEN;
}

function callbackGoogle(request) {
  if (!origenGoogleValido(request)) {
    throw new Error("Origen OAuth no autorizado");
  }

  return new URL(
    GOOGLE_CALLBACK,
    GOOGLE_OAUTH_ORIGEN
  ).toString();
}

function iguales(a, b) {
  if (
    typeof a !== "string" ||
    typeof b !== "string"
  ) return false;

  const x = Buffer.from(a);
  const y = Buffer.from(b);

  return x.length === y.length &&
    timingSafeEqual(x, y);
}

// Entrar con Google desde una pagina publica: es igual a
// "usuario", pero al volver lleva a esa pagina (su formulario).
export const DESTINOS_GOOGLE = Object.freeze({
  publicar: "/publicar",
  trabaja: "/trabaja",
  invertir: "/invertir"
});

const MODOS_GOOGLE = new Set([
  "usuario",
  "vincular",
  ...Object.keys(DESTINOS_GOOGLE)
]);

// En "vincular" el ultimo campo guarda el hash de la sesion.
const MODOS_CON_HASH = new Set([
  "vincular"
]);

function firmarFlujoGoogle(datos) {
  return createHmac(
    "sha256",
    obtenerSecretoSesion()
  )
    .update("google-oauth-v1:" + datos)
    .digest("base64url");
}

export function prepararGoogleOAuth(
  request,
  modo = "usuario",
  vinculacion = "-"
) {
  if (!MODOS_GOOGLE.has(modo)) {
    throw new Error("Modo OAuth invalido");
  }
  if (
    MODOS_CON_HASH.has(modo)
      ? !/^[a-f0-9]{64}$/.test(vinculacion)
      : vinculacion !== "-"
  ) {
    throw new Error("Vinculacion OAuth invalida");
  }

  const { clientId } = configuracionGoogle();

  const state = randomBytes(24)
    .toString("base64url");

  const nonce = randomBytes(24)
    .toString("base64url");

  const verificador = randomBytes(48)
    .toString("base64url");

  const desafio = createHash("sha256")
    .update(verificador)
    .digest("base64url");

  const destino = new URL(
    "https://accounts.google.com/o/oauth2/v2/auth"
  );

  destino.searchParams.set(
    "client_id", clientId
  );

  destino.searchParams.set(
    "redirect_uri", callbackGoogle(request)
  );

  destino.searchParams.set(
    "response_type", "code"
  );

  destino.searchParams.set(
    "scope", "openid email profile"
  );

  destino.searchParams.set("state", state);
  destino.searchParams.set("nonce", nonce);

  destino.searchParams.set(
    "code_challenge", desafio
  );

  destino.searchParams.set(
    "code_challenge_method", "S256"
  );

  destino.searchParams.set(
    "prompt", "select_account"
  );

  const expira = Math.floor(Date.now() / 1000)
    + GOOGLE_OAUTH_COOKIE_OPTIONS.maxAge;

  const datos = [
    state,
    nonce,
    verificador,
    modo,
    expira,
    vinculacion
  ].join(".");

  return {
    destino,
    cookie: datos + "." + firmarFlujoGoogle(datos)
  };
}

export function leerRetornoGoogle(request) {
  if (!origenGoogleValido(request)) {
    return null;
  }

  const url = new URL(request.url);

  const errores = url.searchParams.getAll("error");
  const cancelado = errores.length === 1;
  const codigos = url.searchParams.getAll("code");

  if (
    errores.length > 1 ||
    (cancelado && codigos.length !== 0) ||
    (!cancelado && codigos.length !== 1) ||
    url.searchParams.getAll("state").length !== 1
  ) return null;

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const guardado = (
    request.cookies.get(GOOGLE_OAUTH_COOKIE)?.value
    || ""
  ).split(".");

  if (
    (!cancelado && (!code || code.length > 4096)) ||
    !state ||
    !STATE_RE.test(state) ||
    guardado.length !== 7
  ) return null;

  const [
    stateGuardado,
    nonce,
    verificador,
    modo,
    expira,
    vinculacion,
    firma
  ] = guardado;

  const datos = guardado.slice(0, 6).join(".");
  const ahora = Math.floor(Date.now() / 1000);

  if (
    !MODOS_GOOGLE.has(modo) ||
    !/^\d{10}$/.test(expira) ||
    Number(expira) <= ahora ||
    Number(expira) >
      ahora + GOOGLE_OAUTH_COOKIE_OPTIONS.maxAge ||
    !/^[A-Za-z0-9_-]{43}$/.test(firma) ||
    !iguales(firma, firmarFlujoGoogle(datos))
  ) return null;

  if (
    !STATE_RE.test(stateGuardado) ||
    !NONCE_RE.test(nonce) ||
    !PKCE_RE.test(verificador) ||
    !iguales(state, stateGuardado)
  ) return null;

  if (
    MODOS_CON_HASH.has(modo)
      ? !/^[a-f0-9]{64}$/.test(vinculacion)
      : vinculacion !== "-"
  ) return null;

  return {
    code, nonce, verificador,
    modo, cancelado, vinculacion
  };
}

export async function verificarIdentidadGoogle(
  request
) {
  const retorno = leerRetornoGoogle(request);

  if (!retorno || retorno.cancelado) return null;

  const { clientId, secreto } =
    configuracionGoogle();

  const intercambio = await fetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: {
        "Content-Type":
          "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        code: retorno.code,
        client_id: clientId,
        client_secret: secreto,
        redirect_uri: callbackGoogle(request),
        grant_type: "authorization_code",
        code_verifier: retorno.verificador
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000)
    }
  );

  if (!intercambio.ok) return null;

  const cuerpo = await intercambio.json();

  if (
    typeof cuerpo.id_token !== "string" ||
    cuerpo.id_token.length > 16384
  ) return null;

  const { payload } = await jwtVerify(
    cuerpo.id_token,
    CLAVES_GOOGLE,
    {
      issuer: [
        "https://accounts.google.com",
        "accounts.google.com"
      ],
      audience: clientId,
      algorithms: ["RS256"],
      requiredClaims: [
        "sub", "iat", "exp", "nonce"
      ],
      maxTokenAge: "10 minutes",
      clockTolerance: 30
    }
  );

  if (
    !iguales(payload.nonce, retorno.nonce) ||
    payload.email_verified !== true ||
    typeof payload.sub !== "string" ||
    !/^[\x21-\x7E]{1,255}$/.test(payload.sub) ||
    typeof payload.email !== "string"
  ) return null;

  if (
    payload.azp !== undefined &&
    payload.azp !== clientId
  ) return null;

  if (
    Array.isArray(payload.aud) &&
    payload.aud.length > 1 &&
    payload.azp !== clientId
  ) return null;

  const email = payload.email
    .trim()
    .toLowerCase();

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.includes("\u0000")
  ) return null;

  const nombre = typeof payload.name === "string"
    ? Array.from(
        payload.name
          .replace(/[\u0000-\u001F\u007F]/g, "")
          .trim()
      ).slice(0, 160).join("")
    : "";

  return {
    proveedor: "google",
    modo: retorno.modo,
    sub: payload.sub,
    email,
    correoAutoritativo:
      email.endsWith("@gmail.com") ||
      (
        typeof payload.hd === "string" &&
        payload.hd.trim().length > 0
      ),
    nombre: Array.from(nombre).length >= 2
      ? nombre
      : null
  };
}

export function limpiarCookieGoogle(respuesta) {
  respuesta.cookies.set(
    GOOGLE_OAUTH_COOKIE,
    "",
    {
      ...GOOGLE_OAUTH_COOKIE_OPTIONS,
      maxAge: 0
    }
  );

  return respuesta;
}
