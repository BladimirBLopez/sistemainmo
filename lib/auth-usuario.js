import { randomUUID } from "node:crypto";
import { sqlAuth as sql } from "@/lib/db";
import {
  COOKIE_NAME,
  COOKIE_OPTIONS,
  firmarTokenSesion,
  verificarTokenSesion,
  hashIdentificadorSesion,
  SESION_ID_RE,
  SESION_JTI_RE
} from "@/lib/auth";

export const USUARIO_COOKIE_NAME = COOKIE_NAME;

export const USUARIO_COOKIE_OPTIONS = {
  ...COOKIE_OPTIONS
};

const AUDIENCIA = "sistemainmo-usuario";
const BIGINT_MAX = 9223372036854775807n;

function esBigintPositivo(valor) {
  return (
    typeof valor === "string" &&
    SESION_ID_RE.test(valor) &&
    BigInt(valor) <= BIGINT_MAX
  );
}

// sesionAnterior: hash de la sesion central que tenia el
// navegador (se revoca al iniciar una nueva).
export async function crearSesionUsuario(...args) {
  return (await iniciarSesionUsuario(...args)).token;
}

// Crea la sesion y devuelve tambien cuantas fichas se
// conectaron a la cuenta por su correo en este ingreso.
// dispositivo: hash del dispositivo confiable que trae el
// navegador (lib/dispositivo-confiable.js); si es valido, la
// sesion nace con la verificacion de seguridad hecha.
export async function iniciarSesionUsuario(
  usuarioId,
  versionAutenticada,
  sesionAnterior = null,
  dispositivo = null
) {
  if (
    typeof usuarioId !== "string" &&
    typeof usuarioId !== "bigint" &&
    !Number.isSafeInteger(usuarioId)
  ) {
    throw new Error("Tipo de usuario invalido");
  }

  const id = String(usuarioId);

  if (!esBigintPositivo(id)) {
    throw new Error("Usuario invalido");
  }

  if (
    typeof versionAutenticada !== "string" &&
    typeof versionAutenticada !== "bigint" &&
    !Number.isSafeInteger(versionAutenticada)
  ) {
    throw new Error("Tipo de version invalido");
  }

  const version = String(versionAutenticada);

  if (!esBigintPositivo(version)) {
    throw new Error("Version de sesion invalida");
  }

  const jti = randomUUID();
  const hash = await hashIdentificadorSesion(jti);

  const exp = Math.floor(Date.now() / 1000)
    + USUARIO_COOKIE_OPTIONS.maxAge;

  const token = await firmarTokenSesion(
    {
      rol: "usuario",
      usuarioId: id,
      sessionVersion: version
    },
    AUDIENCIA,
    exp,
    id,
    jti
  );

  const anterior =
    typeof sesionAnterior === "string" &&
    /^[0-9a-f]{64}$/.test(sesionAnterior)
      ? sesionAnterior
      : null;

  // Al entrar: se revoca la sesion anterior del navegador y
  // la cuenta se vincula sola a las fichas (cliente, agente,
  // inversionista, administrador) registradas con su mismo correo.
  const [, vinculacion, filas, , dispositivoAplicado] = await sql.transaction([
    sql`
      UPDATE public.usuario_sesiones
      SET revocado_en = now()
      WHERE jti_hash = ${anterior}
        AND revocado_en IS NULL
    `,
    sql`
      SELECT public.vincular_perfiles_por_correo(${id}::bigint)
           + public.vincular_administrador_por_correo(${id}::bigint) AS vinculados
    `,
    sql`
      INSERT INTO public.usuario_sesiones (
        jti_hash,
        usuario_id,
        session_version,
        expira_en
      )
      SELECT
        ${hash},
        id,
        session_version,
        to_timestamp(${exp})
      FROM public.usuarios
      WHERE id = ${id}::bigint
        AND estado = 'activo'
        AND email_verificado_en IS NOT NULL
        AND session_version = ${version}::bigint
      RETURNING usuario_id
    `,
    sql`
      UPDATE public.usuarios
      SET ultimo_acceso_en = now()
      WHERE id = ${id}::bigint
    `,
    sql`
      SELECT public.aplicar_dispositivo_confiable(
        ${id}::bigint, ${hash}, ${typeof dispositivo === "string" ? dispositivo : null}
      ) AS confiable
    `
  ], { isolationLevel: "Serializable" });

  const sesion = filas[0];

  if (!sesion) {
    throw new Error("No se pudo crear la sesion");
  }

  return {
    token,
    vinculados: Number(
      vinculacion[0]?.vinculados ?? 0
    ),
    confiable: dispositivoAplicado[0]?.confiable === true
  };
}

export async function leerTokenUsuario(token) {
  const p = await verificarTokenSesion(
    token,
    AUDIENCIA
  );

  if (
    !p ||
    p.rol !== "usuario" ||
    typeof p.usuarioId !== "string" ||
    !esBigintPositivo(p.usuarioId) ||
    p.sub !== p.usuarioId ||
    typeof p.sessionVersion !== "string" ||
    !esBigintPositivo(p.sessionVersion) ||
    typeof p.jti !== "string" ||
    !SESION_JTI_RE.test(p.jti) ||
    !Number.isInteger(p.exp)
  ) {
    return null;
  }

  return {
    id: p.usuarioId,
    version: p.sessionVersion,
    hash: await hashIdentificadorSesion(p.jti)
  };
}

export async function verificarSesionUsuario(token) {
  const sesion = await leerTokenUsuario(token);

  if (!sesion) return null;

  const [usuario] = await sql`
    SELECT
      u.id::text AS id,
      u.nombre_completo,
      u.email,
      u.email_verificado_en,
      u.session_version::text AS session_version
    FROM public.usuario_sesiones s
    JOIN public.usuarios u
      ON u.id = s.usuario_id
    WHERE s.jti_hash = ${sesion.hash}
      AND s.usuario_id = ${sesion.id}::bigint
      AND s.session_version = ${sesion.version}::bigint
      AND u.session_version = s.session_version
      AND s.revocado_en IS NULL
      AND s.expira_en > now()
      AND u.estado = 'activo'
      AND u.email_verificado_en IS NOT NULL
    LIMIT 1
  `;

  if (!usuario) return null;

  return {
    id: String(usuario.id),
    nombre: usuario.nombre_completo,
    email: usuario.email,
    emailVerificado: Boolean(usuario.email_verificado_en),
    sessionVersion: String(usuario.session_version)
  };
}

export async function prepararRevocarSesionUsuario(token) {
  const sesion = await leerTokenUsuario(token);

  if (!sesion) return null;

  return {
    consulta: sql`
    UPDATE public.usuario_sesiones
    SET revocado_en = now()
    WHERE jti_hash = ${sesion.hash}
      AND usuario_id = ${sesion.id}::bigint
      AND session_version = ${sesion.version}::bigint
      AND revocado_en IS NULL
    RETURNING jti_hash
  `
  };
}

export async function limpiarSesionesUsuario() {
  await sql`
    DELETE FROM public.usuario_sesiones
    WHERE expira_en < now() - interval '7 days'
  `;
}

// Hash de la sesion central presente en las cookies,
// para revocarla al emitir una nueva.
export async function hashSesionAnterior(almacen) {
  const sesion = await leerTokenUsuario(
    almacen.get(USUARIO_COOKIE_NAME)?.value
  );

  return sesion?.hash ?? null;
}

// Revoca la sesion central presente en las cookies.
export async function revocarSesionDesdeCookies(almacen) {
  const preparada = await prepararRevocarSesionUsuario(
    almacen.get(USUARIO_COOKIE_NAME)?.value
  );

  if (preparada) await preparada.consulta;
}

export function borrarCookieSesion(respuesta) {
  respuesta.cookies.set(USUARIO_COOKIE_NAME, "", {
    ...USUARIO_COOKIE_OPTIONS,
    maxAge: 0
  });

  return respuesta;
}
