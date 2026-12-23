import "server-only";

import QRCode from "qrcode";
import { sqlAuth as sql } from "@/lib/db";
import {
  identidadMfa,
  reservarIntentosMfa,
  ejecutarMfa,
  nuevaSesionVerificada,
  confirmarPasswordMfa
} from "@/lib/webauthn-usuario";
import {
  generarSecretoApp, cifrarSecreto, descifrarSecreto, enlaceApp, aBase32,
  comprobarCodigoApp, codigoAppValido,
  generarCodigosRespaldo, hashRespaldo, normalizarRespaldo
} from "@/lib/totp";

// Paso 2 del ingreso con un código: el de la app de códigos o uno
// de respaldo. La huella sigue en lib/webauthn-usuario.js; las dos
// formas dejan la sesión verificada de la misma manera.

async function sesionVigente(token) {
  const sesion = await identidadMfa(token);
  return sesion?.id ? sesion : null;
}

// Paso 1 de activar la app: secreto nuevo, QR y clave para
// escribir a mano. password: solo la primera vez, si la cuenta
// tiene contraseña.
export async function iniciarApp(token, request, password = null) {
  const sesion = await sesionVigente(token);
  if (!sesion) return null;

  if (!await reservarIntentosMfa(request, sesion.id, "emision")) return null;

  let passwordVerificado = null;
  if (password !== null) {
    passwordVerificado = await confirmarPasswordMfa(request, sesion, password);
    if (!passwordVerificado) return null;
  }

  const [usuario] = await sql`
    SELECT email FROM public.usuarios WHERE id = ${sesion.id}::bigint
  `;
  if (!usuario?.email) return null;

  const secreto = generarSecretoApp();

  const fila = await ejecutarMfa(sql`
    SELECT public.iniciar_app_mfa(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash},
      decode(${cifrarSecreto(secreto).toString("hex")}, 'hex'),
      ${passwordVerificado}::text
    ) AS ok
  `);

  if (fila?.ok !== true) return null;

  const enlace = enlaceApp(secreto, usuario.email);

  return {
    enlace,
    clave: aBase32(secreto).match(/.{1,4}/g).join(" "),
    qr: await QRCode.toString(enlace, {
      type: "svg", margin: 0, errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" }
    })
  };
}

// Paso 2: la persona escribió el primer código. Si es correcto la
// app queda activa y la sesión verificada (nuevoToken).
export async function confirmarApp(token, request, codigo) {
  if (!codigoAppValido(codigo)) return null;

  const sesion = await sesionVigente(token);
  if (!sesion) return null;

  if (!await reservarIntentosMfa(request, sesion.id, "codigo")) return null;

  const [pendiente] = await sql`
    SELECT encode(public.leer_app_pendiente(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash}
    ), 'hex') AS secreto
  `;
  if (!pendiente?.secreto) return null;

  const secreto = descifrarSecreto(Buffer.from(pendiente.secreto, "hex"));
  const paso = secreto ? comprobarCodigoApp(secreto, codigo) : null;
  if (!Number.isInteger(paso)) return null;

  const nueva = await nuevaSesionVerificada(token, sesion);
  if (!nueva) return null;

  const fila = await ejecutarMfa(sql`
    SELECT public.confirmar_app_mfa(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash},
      decode(${pendiente.secreto}, 'hex'), ${paso}::bigint, ${nueva.nuevaSesionHash}
    )::text AS factor
  `);

  return fila?.factor ? { nuevoToken: nueva.nuevoToken } : null;
}

// Entrar con un código: 6 números (app) o "XXXX-XXXX" (respaldo).
export async function verificarCodigo(token, request, codigo) {
  const esApp = codigoAppValido(codigo);
  if (!esApp && !normalizarRespaldo(codigo)) return null;

  const sesion = await sesionVigente(token);
  if (!sesion) return null;

  if (!await reservarIntentosMfa(request, sesion.id, "codigo")) return null;

  let factor = null;
  let paso = null;
  let codigoHash = null;

  if (esApp) {
    const apps = await sql`
      SELECT id::text AS id, encode(secreto_cifrado, 'hex') AS secreto
      FROM public.usuario_factores_mfa
      WHERE usuario_id = ${sesion.id}::bigint AND tipo = 'app'
        AND verificado_en IS NOT NULL AND revocado_en IS NULL
    `;

    for (const app of apps) {
      const secreto = descifrarSecreto(Buffer.from(app.secreto, "hex"));
      const encontrado = secreto ? comprobarCodigoApp(secreto, codigo) : null;
      if (Number.isInteger(encontrado)) {
        factor = app.id;
        paso = encontrado;
        break;
      }
    }

    if (!factor) return null;
  } else {
    codigoHash = hashRespaldo(sesion.id, codigo);
  }

  const nueva = await nuevaSesionVerificada(token, sesion);
  if (!nueva) return null;

  const fila = await ejecutarMfa(sql`
    SELECT public.verificar_codigo_mfa(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash},
      ${factor}::bigint, ${paso}::bigint, ${codigoHash}::text, ${nueva.nuevaSesionHash}
    )::text AS factor
  `);

  return fila?.factor ? { nuevoToken: nueva.nuevoToken } : null;
}

// 10 códigos de respaldo nuevos (los anteriores dejan de servir).
// Se muestran una sola vez: la base guarda solo su HMAC.
export async function crearCodigosRespaldo(token) {
  const sesion = await sesionVigente(token);
  if (!sesion) return null;

  const codigos = generarCodigosRespaldo();
  const hashes = codigos.map(c => hashRespaldo(sesion.id, c));

  const fila = await ejecutarMfa(sql`
    SELECT public.generar_codigos_respaldo(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash}, ${hashes}::text[]
    ) AS total
  `);

  return fila?.total === 10 ? codigos : null;
}

// Qué formas de confirmar tiene la persona.
export async function estadoMetodos(token) {
  const sesion = await sesionVigente(token);
  if (!sesion) return null;

  const [fila] = await sql`
    SELECT * FROM public.estado_metodos_mfa(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash}
    )
  `;
  if (!fila) return null;

  return {
    app: fila.app === true,
    huellas: Number(fila.huellas) || 0,
    respaldo: Number(fila.respaldo_restantes) || 0,
    recordados: Number(fila.recordados) || 0
  };
}

export async function olvidarEquipos(token) {
  const sesion = await sesionVigente(token);
  if (!sesion) return null;

  const [fila] = await sql`
    SELECT public.olvidar_dispositivos_mfa(
      ${sesion.id}::bigint, ${sesion.version}::bigint, ${sesion.hash}
    ) AS total
  `;

  return fila?.total ?? null;
}
