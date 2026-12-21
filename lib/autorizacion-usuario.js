import { sqlAuth as sql } from "@/lib/db";
import { leerTokenUsuario } from "@/lib/auth-usuario";



// Identifica al titular de una sesion central con rol admin.
// La sesion debe haber verificado el dispositivo de
// seguridad al entrar (una vez por sesion). Las acciones
// delicadas (invitar, revocar) exigen ademas una
// verificacion reciente, que validan sus funciones SQL.
export async function obtenerAdministradorCentral(token) {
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


// Resuelve un perfil comercial desde la identidad central.
// No crea sesiones ni acepta identificadores externos.
async function consultarPerfilesComerciales(token, rol = null) {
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

      UNION ALL

      SELECT c.id, 'cliente'::text AS rol
      FROM public.clientes c
      WHERE (${rol}::text IS NULL OR ${rol}::text = 'cliente')
        AND c.usuario_id = u.id
        AND c.estado = 'activo'

      UNION ALL

      SELECT i.id, 'inversionista'::text AS rol
      FROM public.inversionistas i
      WHERE (${rol}::text IS NULL OR ${rol}::text = 'inversionista')
        AND i.usuario_id = u.id
        AND i.estado = 'activo'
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
    ? Object.freeze({ id: perfiles[0].id })
    : null;
}

export async function obtenerAccesoComercial(token) {
  return consultarPerfilesComerciales(token);
}


// Estado informativo para la interfaz central.
// La autorizacion efectiva sigue en el servidor.
export async function obtenerEstadoMfaUsuario(token) {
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
