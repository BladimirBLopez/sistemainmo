import "server-only";

import {
  createCipheriv, createDecipheriv, createHmac, hkdfSync,
  randomBytes, timingSafeEqual
} from "node:crypto";
import { obtenerSecretoSesion } from "@/lib/auth";
import { EMPRESA } from "@/lib/empresa";

// Códigos de una app (Google Authenticator, Microsoft
// Authenticator...): estándar TOTP (RFC 6238), 6 números que
// cambian cada 30 segundos. Y los 10 códigos de respaldo.
//
// El secreto se guarda cifrado con una llave derivada de
// SESSION_SECRET; los códigos de respaldo, solo como HMAC.

const PASO_SEGUNDOS = 30;
const DIGITOS = 6;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// --- Base32 (el formato que leen las apps) ---------------------------

export function aBase32(bytes) {
  let bits = 0;
  let valor = 0;
  let salida = "";

  for (const byte of bytes) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) salida += BASE32[(valor << (5 - bits)) & 31];
  return salida;
}

// --- Códigos de la app -----------------------------------------------

export function generarSecretoApp() {
  return randomBytes(20);
}

export function pasoActual(ahora = Date.now()) {
  return Math.floor(ahora / 1000 / PASO_SEGUNDOS);
}

export function codigoApp(secreto, paso) {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(paso));

  const hmac = createHmac("sha1", secreto).update(contador).digest();
  const inicio = hmac[hmac.length - 1] & 15;
  const numero = hmac.readUInt32BE(inicio) & 0x7fffffff;

  return String(numero % 10 ** DIGITOS).padStart(DIGITOS, "0");
}

export const codigoAppValido = codigo =>
  typeof codigo === "string" && /^[0-9]{6}$/.test(codigo);

// Paso del código si es correcto (acepta 30 s antes o después
// por si el reloj del celular está un poco corrido), o null.
export function comprobarCodigoApp(secreto, codigo, ahora = Date.now()) {
  if (!codigoAppValido(codigo)) return null;

  const escrito = Buffer.from(codigo);
  const actual = pasoActual(ahora);
  let encontrado = null;

  for (const paso of [actual - 1, actual, actual + 1]) {
    if (timingSafeEqual(Buffer.from(codigoApp(secreto, paso)), escrito)) {
      encontrado = paso;
    }
  }

  return encontrado;
}

// Enlace que entiende cualquier app de códigos (también es el QR).
export function enlaceApp(secreto, email) {
  const emisor = EMPRESA.nombre;
  const etiqueta = encodeURIComponent(`${emisor}:${email}`);
  const datos = new URLSearchParams({
    secret: aBase32(secreto),
    issuer: emisor,
    algorithm: "SHA1",
    digits: String(DIGITOS),
    period: String(PASO_SEGUNDOS)
  });

  return `otpauth://totp/${etiqueta}?${datos.toString().replace(/\+/g, "%20")}`;
}

// --- Cifrado del secreto ---------------------------------------------

const VERSION_CIFRADO = 1;

function llave(uso) {
  return Buffer.from(hkdfSync(
    "sha256", obtenerSecretoSesion(), "sistemainmo", `mfa|${uso}|v1`, 32
  ));
}

export function cifrarSecreto(secreto) {
  const iv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", llave("app"), iv);
  const cuerpo = Buffer.concat([cifrador.update(secreto), cifrador.final()]);

  return Buffer.concat([
    Buffer.from([VERSION_CIFRADO]), iv, cifrador.getAuthTag(), cuerpo
  ]);
}

export function descifrarSecreto(cifrado) {
  try {
    const datos = Buffer.from(cifrado);
    if (datos.length < 29 || datos[0] !== VERSION_CIFRADO) return null;

    const descifrador = createDecipheriv("aes-256-gcm", llave("app"), datos.subarray(1, 13));
    descifrador.setAuthTag(datos.subarray(13, 29));

    return Buffer.concat([descifrador.update(datos.subarray(29)), descifrador.final()]);
  } catch {
    return null;
  }
}

// --- Códigos de respaldo ---------------------------------------------
// 8 letras y números sin los que se confunden (0/O, 1/I): "K7MP-3QXA".

const ALFABETO = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generarCodigosRespaldo(cantidad = 10) {
  const codigos = new Set();

  while (codigos.size < cantidad) {
    const letras = [...randomBytes(8)].map(b => ALFABETO[b & 31]).join("");
    codigos.add(`${letras.slice(0, 4)}-${letras.slice(4)}`);
  }

  return [...codigos];
}

// "k7mp 3qxa" -> "K7MP3QXA" (o null si no tiene la forma).
export function normalizarRespaldo(codigo) {
  if (typeof codigo !== "string" || codigo.length > 20) return null;
  const limpio = codigo.toUpperCase().replace(/[\s-]/g, "");
  return limpio.length === 8 && [...limpio].every(c => ALFABETO.includes(c)) ? limpio : null;
}

export function hashRespaldo(usuarioId, codigo) {
  const limpio = normalizarRespaldo(codigo);
  if (!limpio) return null;

  return createHmac("sha256", llave("respaldo"))
    .update(`${usuarioId}|${limpio}`)
    .digest("hex");
}
