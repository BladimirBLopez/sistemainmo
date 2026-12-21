import {
  mfaUsuarioHabilitado
} from "@/lib/activacion-usuario";

import {
  authUsuarioHabilitado
} from "@/lib/activacion-usuario";
import { sqlAuth as sql } from "@/lib/db";
import {
  USUARIO_COOKIE_NAME,
  verificarSesionUsuario,
  leerTokenUsuario
} from "@/lib/auth-usuario";
import { cookies } from "next/headers";

export async function obtenerUsuarioActual() {
  const almacen = await cookies();

  const token = almacen.get(
    USUARIO_COOKIE_NAME
  )?.value;

  return verificarSesionUsuario(token);
}

export async function obtenerRolesUsuario(token) {
  const identidad = await leerTokenUsuario(token);
  return obtenerRolesDesdeIdentidad(identidad);
}

async function obtenerRolesDesdeIdentidad(sesion) {

  if (!sesion) return [];

  const filas = await sql`
    SELECT DISTINCT r.codigo
    FROM public.usuario_roles ur
    JOIN public.roles r
      ON r.id = ur.rol_id
    JOIN public.usuarios u
      ON u.id = ur.usuario_id
    WHERE ur.usuario_id = ${sesion.id}::bigint
      AND r.activo = true
      AND u.estado = 'activo'
      AND u.email_verificado_en IS NOT NULL
      AND u.session_version =
          ${sesion.version}::bigint
      AND EXISTS (
        SELECT 1
        FROM public.usuario_sesiones s
        WHERE s.jti_hash = ${sesion.hash}
          AND s.usuario_id = u.id
          AND s.session_version = u.session_version
          AND s.revocado_en IS NULL
          AND s.expira_en > now()
      )
    ORDER BY r.codigo
  `;

  return filas.map(fila => fila.codigo);
}

export async function obtenerPermisosUsuario(token) {
  const sesion = await leerTokenUsuario(token);

  if (!sesion) return [];

  const filas = await sql`
    SELECT DISTINCT p.codigo
    FROM public.usuario_roles ur
    JOIN public.roles r
      ON r.id = ur.rol_id
    JOIN public.rol_permisos rp
      ON rp.rol_id = r.id
    JOIN public.permisos p
      ON p.id = rp.permiso_id
    JOIN public.usuarios u
      ON u.id = ur.usuario_id
    WHERE ur.usuario_id = ${sesion.id}::bigint
      AND r.activo = true
      AND u.estado = 'activo'
      AND u.email_verificado_en IS NOT NULL
      AND u.session_version =
          ${sesion.version}::bigint
      AND EXISTS (
        SELECT 1
        FROM public.usuario_sesiones s
        WHERE s.jti_hash = ${sesion.hash}
          AND s.usuario_id = u.id
          AND s.session_version = u.session_version
          AND s.revocado_en IS NULL
          AND s.expira_en > now()
      )
    ORDER BY p.codigo
  `;

  return filas.map(fila => fila.codigo);
}

export async function usuarioTieneRol(token, rol) {
  if (
    typeof rol !== "string" ||
    !/^[a-z][a-z0-9_]{1,49}$/.test(rol)
  ) return false;

  const roles = await obtenerRolesUsuario(token);

  return roles.includes(rol);
}

export async function usuarioTienePermiso(token, permiso) {
  if (
    typeof permiso !== "string" ||
    !/^[a-z][a-z0-9_.]{1,99}$/.test(permiso)
  ) return false;

  const permisos = await obtenerPermisosUsuario(token);

  return permisos.includes(permiso);
}


// Identifica al titular de una sesion central con rol admin.
// La sesion debe haber verificado el dispositivo de
// seguridad al entrar (una vez por sesion). Las acciones
// delicadas (invitar, revocar) exigen ademas una
// verificacion reciente, que validan sus funciones SQL.
export async function obtenerAdministradorCentral(token) {
  if (!mfaUsuarioHabilitado()) return null;

  if (
    typeof token !== "string" ||
    !token ||
    token.length > 8192
  ) return null;

  const identidad = await leerTokenUsuario(token);

  if (!identidad) return null;

  const [administrador] = await sql`
    SELECT
      ${identidad.id}::bigint::text AS usuario_id
    WHERE public.usuario_sesion_vigente(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      false
    )
    AND EXISTS (
      SELECT 1
      FROM public.usuario_sesiones s
      JOIN public.usuario_factores_mfa f
        ON f.usuario_id = s.usuario_id
       AND f.id = s.mfa_factor_id
      WHERE s.jti_hash = ${identidad.hash}::text
        AND s.usuario_id = ${identidad.id}::bigint
        AND s.mfa_verificado_en IS NOT NULL
        AND f.verificado_en IS NOT NULL
        AND f.revocado_en IS NULL
    )
    AND EXISTS (
      SELECT 1
      FROM public.usuario_roles ur
      JOIN public.roles r ON r.id = ur.rol_id
      WHERE ur.usuario_id = ${identidad.id}::bigint
        AND r.codigo = 'admin'
        AND r.activo = true
        AND r.alcance = 'global'
    )
  `;

  if (!administrador) return null;

  return Object.freeze({
    usuarioId: administrador.usuario_id
  });
}


// Resuelve autorizacion para un permiso concreto.
// Requiere la migracion de seguridad empresarial.
// No habilitar consumidores antes de validar la migracion.
// Las escrituras deben volver a comprobar autorizacion
// dentro de su propia transaccion.

export async function resolverAutorizacionUsuario(
  token,
  permiso,
  empresaId = null
) {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 8192
  ) return null;

  if (
    typeof permiso !== "string" ||
    !/^[a-z][a-z0-9_.]{1,99}$/.test(permiso)
  ) return null;

  const empresarial = empresaId !== null;

  if (empresarial) {
    if (
      typeof empresaId !== "string" ||
      !/^[1-9][0-9]{0,18}$/.test(empresaId) ||
      BigInt(empresaId) > 9223372036854775807n ||
      !permiso.startsWith("empresa.")
    ) return null;
  } else {
    if (!permiso.startsWith("plataforma.")) {
      return null;
    }
  }

  const identidad = await leerTokenUsuario(token);

  if (!identidad) return null;

  const [autorizado] = await sql`
    SELECT
      ${identidad.id}::bigint::text AS usuario_id
    WHERE public.usuario_autorizacion_vigente(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${permiso}::text,
      ${empresaId}::bigint
    )
  `;

  if (!autorizado) return null;

  return Object.freeze({
    usuarioId: autorizado.usuario_id,
    empresaId,
    permiso
  });
}


// Resuelve un perfil comercial desde la identidad central.
// No crea sesiones ni acepta identificadores externos.
async function consultarPerfilesComerciales(token, rol = null) {
  if (!authUsuarioHabilitado()) return null;

  if (
    rol !== null &&
    !["agente", "cliente", "inversionista"].includes(rol)
  ) {
    return null;
  }

  if (
    typeof token !== "string" ||
    !token ||
    token.length > 8192
  ) return null;

  const identidad = await leerTokenUsuario(token);

  if (!identidad) return null;

  const filas = await sql`
    SELECT
      u.id::text AS usuario_id,
      u.nombre_completo,
      p.id::text AS id,
      p.rol
    FROM public.usuario_sesiones s
    JOIN public.usuarios u
      ON u.id = s.usuario_id
    LEFT JOIN LATERAL (
      SELECT a.id, 'agente'::text AS rol
      FROM public.agentes a
      WHERE (${rol}::text IS NULL OR ${rol}::text = 'agente')
        AND a.usuario_id = u.id
        AND a.estado = 'activo'
        AND a.acceso_central_desde IS NOT NULL

      UNION ALL

      SELECT c.id, 'cliente'::text AS rol
      FROM public.clientes c
      WHERE (${rol}::text IS NULL OR ${rol}::text = 'cliente')
        AND c.usuario_id = u.id
        AND c.estado = 'activo'
        AND c.acceso_central_desde IS NOT NULL

      UNION ALL

      SELECT i.id, 'inversionista'::text AS rol
      FROM public.inversionistas i
      WHERE (${rol}::text IS NULL OR ${rol}::text = 'inversionista')
        AND i.usuario_id = u.id
        AND i.estado = 'activo'
        AND i.acceso_central_desde IS NOT NULL
    ) p ON EXISTS (
      SELECT 1
      FROM public.usuario_roles ur
      JOIN public.roles r ON r.id = ur.rol_id
      WHERE ur.usuario_id = u.id
        AND r.codigo = p.rol
        AND r.activo = true
        AND r.alcance = 'global'
    )
    WHERE s.jti_hash = ${identidad.hash}
      AND s.usuario_id = ${identidad.id}::bigint
      AND s.session_version = ${identidad.version}::bigint
      AND u.session_version = s.session_version
      AND s.revocado_en IS NULL
      AND s.expira_en > now()
      AND u.estado = 'activo'
      AND u.email_verificado_en IS NOT NULL
    ORDER BY p.rol
  `;

  if (!filas.length) return null;

  const perfiles = filas
    .filter(fila => fila.id !== null && fila.rol !== null)
    .map(fila => Object.freeze({
      id: String(fila.id),
      rol: fila.rol
    }));

  return Object.freeze({
    usuario: Object.freeze({
      id: String(filas[0].usuario_id),
      nombre: filas[0].nombre_completo
    }),
    perfiles: Object.freeze(perfiles)
  });
}

export async function resolverPerfilComercial(token, rol) {
  if (!["agente", "cliente", "inversionista"].includes(rol)) {
    return null;
  }

  const acceso = await consultarPerfilesComerciales(token, rol);
  const perfiles = acceso?.perfiles ?? [];

  return perfiles.length === 1
    ? Object.freeze({ id: perfiles[0].id, central: true })
    : null;
}

export async function obtenerAccesoComercial(token) {
  return consultarPerfilesComerciales(token);
}

export function destinoAccesoComercial(almacen, rol) {
  if (!["agente", "cliente", "inversionista"].includes(rol)) {
    return "/acceso";
  }

  if (
    authUsuarioHabilitado() &&
    almacen.get(USUARIO_COOKIE_NAME) !== undefined
  ) {
    return "/acceso?seleccionar=1";
  }

  return "/" + rol + "/login";
}


// Estado informativo para la interfaz central.
// La autorizacion efectiva sigue en el servidor.
export async function obtenerEstadoMfaUsuario(token) {
  if (!mfaUsuarioHabilitado()) return null;

  const identidad = await leerTokenUsuario(token);
  if (!identidad) return null;

  const [estado] = await sql`
    SELECT
      EXISTS (
        SELECT 1
        FROM public.usuario_factores_mfa f
        WHERE f.usuario_id = ${identidad.id}::bigint
      ) AS tiene_factor,
      EXISTS (
        SELECT 1
        FROM public.usuarios u
        WHERE u.id = ${identidad.id}::bigint
          AND u.password_hash IS NOT NULL
      ) AS tiene_password,
      EXISTS (
        SELECT 1
        FROM public.usuario_roles ur
        JOIN public.roles r ON r.id = ur.rol_id
        WHERE ur.usuario_id = ${identidad.id}::bigint
          AND r.codigo = 'admin'
          AND r.activo = true
          AND r.alcance = 'global'
      ) AS administrador
    WHERE public.usuario_sesion_vigente(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      false
    )
  `;

  if (!estado) return null;

  return Object.freeze({
    tieneFactor: estado.tiene_factor === true,
    tienePassword: estado.tiene_password === true,
    administrador: estado.administrador === true
  });
}
