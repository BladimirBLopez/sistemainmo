import { sql } from "@/lib/db";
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
  const sesion = await leerTokenUsuario(token);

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
