import "server-only";

import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} from "@simplewebauthn/server";

import {
  createHash, randomUUID
} from "node:crypto";

import {
  firmarTokenSesion,
  verificarTokenSesion,
  hashIdentificadorSesion
} from "@/lib/auth";
import { sqlAuth as sql } from "@/lib/db";

import {
  verificarPassword,
  passwordProcesable
} from "@/lib/password";

import {
  reservarIntentoUsuario
} from "@/lib/limites";

import {
  obtenerClaveIpUsuario,
  obtenerClaveIntentoUsuario
} from "@/lib/login-ip";
import { leerTokenUsuario } from "@/lib/auth-usuario";


const RP_ID = "sistemainmo.vercel.app";
const ORIGEN = "https://sistemainmo.vercel.app";
const RP_NOMBRE = "SistemaInmo";
const TIEMPO = 300000;

const ALGORITMOS = [-7, -8, -257];

function idUsuarioValido(id) {
  return (
    typeof id === "string" &&
    /^[1-9][0-9]{0,18}$/.test(id) &&
    BigInt(id) <= 9223372036854775807n
  );
}

function base64urlValido(valor, maximo = 1024) {
  if (
    typeof valor !== "string" ||
    !valor.length ||
    valor.length > Math.ceil(maximo * 4 / 3) ||
    !/^[A-Za-z0-9_-]+$/.test(valor)
  ) {
    return false;
  }

  const bytes = Buffer.from(valor, "base64url");

  return (
    bytes.length > 0 &&
    bytes.length <= maximo &&
    bytes.toString("base64url") === valor
  );
}

function contadorValido(valor) {
  return (
    Number.isSafeInteger(valor) &&
    valor >= 0 &&
    valor <= 4294967295
  );
}

function respuestaValida(respuesta) {
  return (
    respuesta !== null &&
    typeof respuesta === "object" &&
    !Array.isArray(respuesta) &&
    respuesta.type === "public-key" &&
    base64urlValido(respuesta.id) &&
    respuesta.rawId === respuesta.id &&
    respuesta.response !== null &&
    typeof respuesta.response === "object" &&
    base64urlValido(
      respuesta.response.clientDataJSON, 16384
    )
  );
}

function credencialesValidas(ids) {
  return (
    Array.isArray(ids) &&
    ids.every(id => base64urlValido(id)) &&
    new Set(ids).size === ids.length
  );
}

export function hashDesafioMfa(desafio) {
  if (
    !base64urlValido(desafio, 64) ||
    Buffer.from(desafio, "base64url").length < 32
  ) {
    return null;
  }

  return createHash("sha256")
    .update(desafio, "utf8")
    .digest("hex");
}

export async function opcionesRegistroMfa(
  usuario, credenciales = []
) {
  if (
    !usuario ||
    !idUsuarioValido(usuario.id) ||
    typeof usuario.email !== "string" ||
    !usuario.email.length ||
    usuario.email.length > 254 ||
    !credencialesValidas(credenciales)
  ) {
    return null;
  }

  return generateRegistrationOptions({
    rpName: RP_NOMBRE,
    rpID: RP_ID,
    userName: usuario.email,
    userID: Buffer.from(usuario.id, "utf8"),
    timeout: TIEMPO,
    attestationType: "none",
    supportedAlgorithmIDs: ALGORITMOS,
    excludeCredentials: credenciales.map(id => ({ id })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "required"
    }
  });
}

export async function comprobarRegistroMfa(
  respuesta, desafio
) {
  if (
    !respuestaValida(respuesta) ||
    !hashDesafioMfa(desafio) ||
    !base64urlValido(
      respuesta.response.attestationObject, 65536
    )
  ) {
    return null;
  }

  const resultado = await verifyRegistrationResponse({
    response: respuesta,
    expectedChallenge: desafio,
    expectedOrigin: ORIGEN,
    expectedRPID: RP_ID,
    expectedType: "webauthn.create",
    requireUserPresence: true,
    requireUserVerification: true,
    supportedAlgorithmIDs: ALGORITMOS
  });

  if (!resultado.verified) return null;

  const info = resultado.registrationInfo;
  const credencial = info.credential;

  if (
    !info.userVerified ||
    !base64urlValido(credencial.id) ||
    credencial.id !== respuesta.id ||
    !contadorValido(credencial.counter) ||
    !(credencial.publicKey instanceof Uint8Array) ||
    !credencial.publicKey.length ||
    credencial.publicKey.length > 4096
  ) {
    return null;
  }

  return {
    credencialId: Buffer.from(
      credencial.id, "base64url"
    ),
    clavePublica: Buffer.from(credencial.publicKey),
    contador: credencial.counter
  };
}

export async function opcionesVerificacionMfa(
  credenciales
) {
  if (
    !credencialesValidas(credenciales) ||
    !credenciales.length
  ) {
    return null;
  }

  return generateAuthenticationOptions({
    rpID: RP_ID,
    timeout: TIEMPO,
    userVerification: "required",
    allowCredentials: credenciales.map(id => ({ id }))
  });
}

export async function comprobarVerificacionMfa(
  respuesta, desafio, credencial, usuarioId
) {
  if (
    !respuestaValida(respuesta) ||
    !hashDesafioMfa(desafio) ||
    !idUsuarioValido(usuarioId) ||
    !credencial ||
    !base64urlValido(credencial.id) ||
    respuesta.id !== credencial.id ||
    !contadorValido(credencial.counter) ||
    !(credencial.publicKey instanceof Uint8Array) ||
    !credencial.publicKey.length ||
    credencial.publicKey.length > 4096 ||
    !base64urlValido(
      respuesta.response.authenticatorData, 16384
    ) ||
    !base64urlValido(
      respuesta.response.signature, 16384
    )
  ) {
    return null;
  }

  const identificador = respuesta.response.userHandle;

  if (
    identificador !== undefined &&
    identificador !== null &&
    identificador !== Buffer.from(
      usuarioId, "utf8"
    ).toString("base64url")
  ) {
    return null;
  }

  const resultado = await verifyAuthenticationResponse({
    response: respuesta,
    expectedChallenge: desafio,
    expectedOrigin: ORIGEN,
    expectedRPID: RP_ID,
    expectedType: "webauthn.get",
    requireUserVerification: true,
    credential: {
      id: credencial.id,
      publicKey: credencial.publicKey,
      counter: credencial.counter
    }
  });

  const info = resultado.authenticationInfo;

  if (
    !resultado.verified ||
    !info?.userVerified ||
    info.credentialID !== credencial.id ||
    !contadorValido(info.newCounter)
  ) {
    return null;
  }

  return {
    contadorAnterior: credencial.counter,
    contadorNuevo: info.newCounter
  };
}


// Integracion interna. No exponer resultados
// criptograficos ni funciones SQL directamente.

export async function identidadMfa(token) {
  if (
    typeof token !== "string" ||
    !token.length ||
    token.length > 8192
  ) {
    return null;
  }

  return leerTokenUsuario(token);
}

function operacionMfaValida(operacion) {
  return (
    operacion === "registrar_factor" ||
    operacion === "verificar_factor"
  );
}

const LIMITES_MFA = Object.freeze({
  reautenticacion: [5, 20],
  emision: [10, 30],
  verificacion: [5, 20],
  // Códigos escritos a mano (app o respaldo).
  codigo: [6, 30]
});

export async function reservarIntentosMfa(
  request, usuarioId, operacion
) {
  if (
    !request ||
    !idUsuarioValido(usuarioId) ||
    !Object.hasOwn(LIMITES_MFA, operacion)
  ) {
    return false;
  }

  const [maxUsuario, maxIp] =
    LIMITES_MFA[operacion];

  const claveIp = obtenerClaveIpUsuario(
    request,
    `mfa_${operacion}_ip`
  );

  const claveUsuario = obtenerClaveIntentoUsuario(
    `mfa_${operacion}_usuario`,
    usuarioId
  );

  if (!await reservarIntentoUsuario(
    claveIp, maxIp
  )) {
    return false;
  }

  return reservarIntentoUsuario(
    claveUsuario, maxUsuario
  );
}

export async function ejecutarMfa(consulta) {
  try {
    const [filas] = await sql.transaction(
      [consulta],
      { isolationLevel: "Serializable" }
    );

    return filas[0] ?? null;

  } catch (error) {
    if (
      error?.code === "40001" ||
      error?.code === "40P01"
    ) {
      return null;
    }

    throw error;
  }
}

// Primer factor de una cuenta con contraseña: la vuelve a pedir.
// Devuelve el hash guardado (la base lo compara) o null.
export async function confirmarPasswordMfa(request, sesion, password) {
  if (!await reservarIntentosMfa(
    request, sesion.id, "reautenticacion"
  )) {
    return null;
  }

  if (!passwordProcesable(password)) {
    return null;
  }

  const [cuenta] = await sql`
    SELECT password_hash
    FROM public.usuarios
    WHERE id = ${sesion.id}::bigint
      AND session_version =
        ${sesion.version}::bigint
      AND estado = 'activo'
      AND email_verificado_en IS NOT NULL
  `;

  if (!await verificarPassword(
    password, cuenta?.password_hash
  )) {
    return null;
  }

  return cuenta.password_hash;
}

// Token nuevo (otro jti) para la sesion que acaba de confirmar
// su identidad. La base revoca la anterior al guardarlo.
export async function nuevaSesionVerificada(token, sesion) {
  const payload = await verificarTokenSesion(
    token, "sistemainmo-usuario"
  );

  if (
    !payload ||
    payload.usuarioId !== sesion.id ||
    payload.sessionVersion !== sesion.version ||
    !Number.isInteger(payload.exp) ||
    payload.exp <= Math.floor(Date.now() / 1000)
  ) {
    return null;
  }

  const jti = randomUUID();

  return {
    nuevaSesionHash: await hashIdentificadorSesion(jti),
    nuevoToken: await firmarTokenSesion(
      {
        rol: "usuario",
        usuarioId: sesion.id,
        sessionVersion: sesion.version
      },
      "sistemainmo-usuario",
      payload.exp,
      sesion.id,
      jti
    )
  };
}

export async function iniciarDesafioMfa(
  token, operacion, request, password = null
) {
  if (!operacionMfaValida(operacion)) {
    return null;
  }

  const sesion = await identidadMfa(token);

  if (!sesion) return null;

  const [usuario] = await sql`
    SELECT id::text AS id, email
    FROM public.usuarios
    WHERE id = ${sesion.id}::bigint
      AND public.usuario_sesion_vigente(
        ${sesion.id}::bigint,
        ${sesion.version}::bigint,
        ${sesion.hash},
        false
      )
  `;

  if (!usuario) return null;

  if (!await reservarIntentosMfa(
    request, sesion.id, "emision"
  )) {
    return null;
  }

  const factores = await sql`
    SELECT encode(credencial_id, 'hex') AS credencial
    FROM public.usuario_factores_mfa
    WHERE usuario_id = ${sesion.id}::bigint
      AND tipo = 'webauthn'
      AND verificado_en IS NOT NULL
      AND verificado_en <= now()
      AND revocado_en IS NULL
    ORDER BY id
  `;

  const ids = factores.map(factor =>
    Buffer.from(
      factor.credencial, "hex"
    ).toString("base64url")
  );

  let passwordVerificado = null;

  if (
    operacion === "registrar_factor" &&
    password !== null
  ) {
    passwordVerificado = await confirmarPasswordMfa(
      request, sesion, password
    );

    if (!passwordVerificado) return null;
  }

  const opciones =
    operacion === "registrar_factor"
      ? await opcionesRegistroMfa(usuario, ids)
      : await opcionesVerificacionMfa(ids);

  if (!opciones) return null;

  const hash = hashDesafioMfa(opciones.challenge);

  if (!hash) return null;

  const resultado = await ejecutarMfa(sql`
    SELECT public.emitir_desafio_mfa(
      ${sesion.id}::bigint,
      ${sesion.version}::bigint,
      ${sesion.hash},
      ${operacion},
      ${hash},
      ${passwordVerificado}::text
    ) AS emitido
  `);

  return resultado?.emitido === true
    ? opciones
    : null;
}

export async function completarDesafioMfa(
  token, operacion, desafio, respuesta, request
) {
  if (
    !operacionMfaValida(operacion) ||
    !respuestaValida(respuesta)
  ) {
    return null;
  }

  const hash = hashDesafioMfa(desafio);

  if (!hash) return null;

  const sesion = await identidadMfa(token);

  if (!sesion) return null;

  const [pendiente] = await sql`
    SELECT desafio_hash
    FROM public.usuario_desafios_mfa
    WHERE desafio_hash = ${hash}
      AND sesion_hash = ${sesion.hash}
      AND operacion = ${operacion}
      AND utilizado_en IS NULL
      AND revocado_en IS NULL
      AND expira_en > now()
      AND public.usuario_sesion_vigente(
        ${sesion.id}::bigint,
        ${sesion.version}::bigint,
        ${sesion.hash},
        false
      )
  `;

  if (!pendiente) return null;

  if (!await reservarIntentosMfa(
    request, sesion.id, "verificacion"
  )) {
    return null;
  }

  let credencialHex;
  let claveHex = null;
  let contadorAnterior = null;
  let contadorNuevo;

  if (operacion === "registrar_factor") {

    let registro;

    try {
      registro = await comprobarRegistroMfa(
        respuesta, desafio
      );
    } catch {
      return null;
    }

    if (!registro) return null;

    credencialHex =
      registro.credencialId.toString("hex");

    claveHex =
      registro.clavePublica.toString("hex");

    contadorNuevo = registro.contador;

  } else {

    credencialHex = Buffer.from(
      respuesta.id, "base64url"
    ).toString("hex");

    const [factor] = await sql`
      SELECT
        encode(clave_publica, 'hex') AS clave,
        contador::text AS contador
      FROM public.usuario_factores_mfa
      WHERE usuario_id = ${sesion.id}::bigint
        AND tipo = 'webauthn'
        AND credencial_id =
          decode(${credencialHex}, 'hex')
        AND verificado_en IS NOT NULL
        AND verificado_en <= now()
        AND revocado_en IS NULL
    `;

    if (!factor) return null;

    claveHex = factor.clave;

    let verificacion;

    try {
      verificacion =
        await comprobarVerificacionMfa(
          respuesta,
          desafio,
          {
            id: respuesta.id,
            publicKey: Buffer.from(
              factor.clave, "hex"
            ),
            counter: Number(factor.contador)
          },
          sesion.id
        );
    } catch {
      return null;
    }

    if (!verificacion) return null;

    contadorAnterior =
      verificacion.contadorAnterior;

    contadorNuevo =
      verificacion.contadorNuevo;
  }

  let nuevoToken = null;
  let nuevaSesionHash = null;

  if (operacion === "verificar_factor") {
    const nueva = await nuevaSesionVerificada(token, sesion);
    if (!nueva) return null;
    ({ nuevoToken, nuevaSesionHash } = nueva);
  }

  const resultado = await ejecutarMfa(sql`
    SELECT public.finalizar_desafio_mfa(
      ${sesion.id}::bigint,
      ${sesion.version}::bigint,
      ${sesion.hash},
      ${operacion},
      ${hash},
      decode(${credencialHex}, 'hex'),
      decode(${claveHex}::text, 'hex'),
      ${contadorAnterior}::bigint,
      ${contadorNuevo}::bigint,
      ${nuevaSesionHash}::text
    )::text AS factor_id
  `);

  if (!resultado?.factor_id) return null;

  return Object.freeze({
    factorId: resultado.factor_id,
    operacion,
    nuevoToken
  });
}
