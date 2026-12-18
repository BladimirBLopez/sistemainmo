import "server-only";

import {
  randomBytes,
  createHash
} from "node:crypto";

import { sqlAuth as sql } from "@/lib/db";

import {
  validarEmailUsuario,
  validarNombreUsuario
} from "@/lib/validacion-usuario";

import {
  hashPasswordValido
} from "@/lib/password";

const VIGENCIAS = Object.freeze({
  verificar_email: 86400,
  recuperar_password: 900
});

export function obtenerVigenciaTokenUsuario(tipo) {
  if (
    typeof tipo !== "string" ||
    !Object.hasOwn(VIGENCIAS, tipo)
  ) {
    return null;
  }

  return VIGENCIAS[tipo];
}

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

function tipoValido(tipo) {
  return typeof tipo === "string" &&
    Object.hasOwn(VIGENCIAS, tipo);
}

export function generarTokenUsuario() {
  return randomBytes(32).toString("base64url");
}

export function hashTokenUsuario(token) {
  if (
    typeof token !== "string" ||
    !TOKEN_RE.test(token)
  ) {
    return null;
  }

  const bytes = Buffer.from(token, "base64url");

  if (
    bytes.length !== 32 ||
    bytes.toString("base64url") !== token
  ) {
    return null;
  }

  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export async function emitirTokenUsuario(
  correo,
  tipo
) {
  const validacion =
    validarEmailUsuario.safeParse(correo);

  if (!validacion.success || !tipoValido(tipo)) {
    return null;
  }

  const email = validacion.data;

  const [identidad] = await sql`
    SELECT
      id::text AS id,
      session_version::text AS session_version
    FROM public.usuarios
    WHERE email = ${email}
    LIMIT 1
  `;

  if (!identidad) {
    return null;
  }

  const usuarioId = identidad.id;
  const sessionVersion = identidad.session_version;

  const token = generarTokenUsuario();
  const hash = hashTokenUsuario(token);
  const vigencia = obtenerVigenciaTokenUsuario(tipo);

  const [, emitidos] = await sql.transaction([
    sql`
      SELECT id
      FROM public.usuarios
      WHERE id = ${usuarioId}::bigint
      FOR UPDATE
    `,
    sql`
      INSERT INTO public.usuario_tokens (
        token_hash,
        usuario_id,
        tipo,
        email_destino,
        creado_en,
        expira_en
      )
      SELECT
        ${hash},
        u.id,
        ${tipo},
        u.email,
        statement_timestamp(),
        statement_timestamp() +
          (${vigencia}::integer * interval '1 second')
      FROM public.usuarios u
      WHERE u.id = ${usuarioId}::bigint
        AND u.email = ${email}
        AND u.session_version = ${sessionVersion}::bigint
        AND (
          (
            ${tipo} = 'verificar_email'
            AND u.estado = 'pendiente'
            AND u.email_verificado_en IS NULL
            AND u.password_hash IS NULL
            AND EXISTS (
              SELECT 1
              FROM public.usuario_roles ur
              JOIN public.roles r
                ON r.id = ur.rol_id
              WHERE ur.usuario_id = u.id
                AND r.codigo = 'usuario'
                AND r.activo = true
            )
          )
          OR
          (
            ${tipo} = 'recuperar_password'
            AND u.estado = 'activo'
            AND u.email_verificado_en IS NOT NULL
            AND u.password_hash IS NOT NULL
          )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM public.usuario_tokens t
          WHERE t.usuario_id = u.id
            AND t.tipo = ${tipo}
            AND t.utilizado_en IS NULL
            AND t.revocado_en IS NULL
            AND t.expira_en > statement_timestamp()
            AND t.creado_en >
              statement_timestamp() - interval '60 seconds'
        )
      RETURNING
        usuario_id::text AS usuario_id,
        email_destino,
        expira_en
    `
  ], {
    isolationLevel: "ReadCommitted"
  });

  const emitido = emitidos[0];

  if (!emitido) {
    return null;
  }

  return {
    token,
    usuarioId: emitido.usuario_id,
    email: emitido.email_destino,
    expiraEn: emitido.expira_en
  };
}

// Consulta preliminar: no consume el token
// ni autoriza por si sola cambios de cuenta.
export async function consultarTokenUsuario(
  token,
  tipo
) {
  const hash = hashTokenUsuario(token);

  if (!hash || !tipoValido(tipo)) {
    return null;
  }

  const [resultado] = await sql`
    SELECT
      u.id::text AS usuario_id,
      t.expira_en
    FROM public.usuario_tokens t
    JOIN public.usuarios u
      ON u.id = t.usuario_id
    WHERE t.token_hash = ${hash}
      AND t.tipo = ${tipo}
      AND t.email_destino = u.email
      AND t.utilizado_en IS NULL
      AND t.revocado_en IS NULL
      AND t.expira_en > statement_timestamp()
      AND (
        (
          t.tipo = 'verificar_email'
          AND u.estado = 'pendiente'
          AND u.email_verificado_en IS NULL
          AND u.password_hash IS NULL
        )
        OR
        (
          t.tipo = 'recuperar_password'
          AND u.estado = 'activo'
          AND u.email_verificado_en IS NOT NULL
          AND u.password_hash IS NOT NULL
        )
      )
    LIMIT 1
  `;

  if (!resultado) {
    return null;
  }

  return {
    usuarioId: resultado.usuario_id,
    expiraEn: resultado.expira_en
  };
}


// Activacion definitiva: todas las operaciones
// de seguridad se ejecutan atomicamente.
async function aplicarPasswordConToken(
  token,
  tipo,
  nombre,
  passwordHash
) {
  const hash = hashTokenUsuario(token);

  if (
    !hash ||
    !tipoValido(tipo) ||
    !hashPasswordValido(passwordHash)
  ) {
    return false;
  }

  let nombreValidado = null;

  if (tipo === "verificar_email") {
    const validacion =
      validarNombreUsuario.safeParse(nombre);

    if (!validacion.success) {
      return false;
    }

    nombreValidado = validacion.data;
  }

  const [identidad] = await sql`
    SELECT
      t.usuario_id::text AS usuario_id
    FROM public.usuario_tokens t
    WHERE t.token_hash = ${hash}
      AND t.tipo = ${tipo}
      AND t.utilizado_en IS NULL
      AND t.revocado_en IS NULL
      AND t.expira_en > statement_timestamp()
    LIMIT 1
  `;

  if (!identidad) {
    return false;
  }

  const usuarioId = identidad.usuario_id;

  const [, resultados] = await sql.transaction([
    sql`
      SELECT id
      FROM public.usuarios
      WHERE id = ${usuarioId}::bigint
      FOR UPDATE
    `,
    sql`
      WITH candidato AS MATERIALIZED (
        SELECT
          u.id,
          t.token_hash
        FROM public.usuarios u
        JOIN public.usuario_tokens t
          ON t.usuario_id = u.id
        WHERE u.id = ${usuarioId}::bigint
          AND t.token_hash = ${hash}
          AND t.tipo = ${tipo}
          AND t.email_destino = u.email
          AND t.utilizado_en IS NULL
          AND t.revocado_en IS NULL
          AND t.expira_en > statement_timestamp()
          AND (
            (
              ${tipo} = 'verificar_email'
              AND u.estado = 'pendiente'
              AND u.email_verificado_en IS NULL
              AND u.password_hash IS NULL
              AND EXISTS (
                SELECT 1
                FROM public.usuario_roles ur
                JOIN public.roles r
                  ON r.id = ur.rol_id
                WHERE ur.usuario_id = u.id
                  AND r.codigo = 'usuario'
                  AND r.activo = true
              )
            )
            OR
            (
              ${tipo} = 'recuperar_password'
              AND u.estado = 'activo'
              AND u.email_verificado_en IS NOT NULL
              AND u.password_hash IS NOT NULL
            )
          )
        FOR UPDATE OF t
      ),
      activado AS (
        UPDATE public.usuarios u
        SET
          nombre_completo = CASE
            WHEN ${tipo} = 'verificar_email'
            THEN ${nombreValidado}::text
            ELSE u.nombre_completo
          END,
          password_hash = ${passwordHash},
          email_verificado_en = CASE
            WHEN ${tipo} = 'verificar_email'
            THEN statement_timestamp()
            ELSE u.email_verificado_en
          END,
          estado = CASE
            WHEN ${tipo} = 'verificar_email'
            THEN 'activo'
            ELSE u.estado
          END,
          session_version = u.session_version + 1,
          actualizado_en = statement_timestamp()
        FROM candidato c
        WHERE u.id = c.id
        RETURNING u.id
      ),
      tokens_actualizados AS (
        UPDATE public.usuario_tokens t
        SET
          utilizado_en = CASE
            WHEN t.token_hash = c.token_hash
            THEN statement_timestamp()
            ELSE t.utilizado_en
          END,
          revocado_en = CASE
            WHEN t.token_hash <> c.token_hash
            THEN statement_timestamp()
            ELSE t.revocado_en
          END
        FROM candidato c
        JOIN activado a ON a.id = c.id
        WHERE t.usuario_id = a.id
          AND t.utilizado_en IS NULL
          AND t.revocado_en IS NULL
        RETURNING
          t.usuario_id,
          t.token_hash,
          t.utilizado_en,
          t.revocado_en
      ),
      consumido AS (
        SELECT usuario_id
        FROM tokens_actualizados
        WHERE token_hash = ${hash}
          AND utilizado_en IS NOT NULL
          AND revocado_en IS NULL
      ),
      sesiones_revocadas AS (
        UPDATE public.usuario_sesiones s
        SET revocado_en = statement_timestamp()
        FROM consumido c
        WHERE s.usuario_id = c.usuario_id
          AND s.revocado_en IS NULL
        RETURNING s.usuario_id
      )
      SELECT
        EXISTS (
          SELECT 1 FROM consumido
        ) AS activado,
        1 / CASE
          WHEN (
            SELECT COUNT(*) FROM activado
          ) = (
            SELECT COUNT(*) FROM consumido
          )
          THEN 1
          ELSE 0
        END AS integridad
    `
  ], {
    isolationLevel: "ReadCommitted"
  });

  return resultados[0]?.activado === true;
}


// Activacion exclusiva de cuentas pendientes.
export async function activarUsuarioConToken(
  token,
  nombre,
  passwordHash
) {
  return aplicarPasswordConToken(
    token,
    "verificar_email",
    nombre,
    passwordHash
  );
}

// Recuperacion exclusiva de cuentas activas.
// No modifica el nombre, correo ni roles.
export async function restablecerPasswordConToken(
  token,
  passwordHash
) {
  return aplicarPasswordConToken(
    token,
    "recuperar_password",
    null,
    passwordHash
  );
}
