import { sql } from "@/lib/db";

function identidadValida(identidad) {
  return (
    identidad !== null &&
    typeof identidad === "object" &&
    identidad.proveedor === "google" &&
    typeof identidad.sub === "string" &&
    /^[\x21-\x7E]{1,255}$/.test(identidad.sub) &&
    typeof identidad.email === "string" &&
    identidad.email.length <= 254 &&
    identidad.email ===
      identidad.email.trim().toLowerCase() &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      identidad.email
    ) &&
    !/[\u0000-\u001F\u007F]/.test(
      identidad.email
    )
  );
}

// Recibe exclusivamente una identidad obtenida
// mediante verificarIdentidadGoogle en el servidor.
// Nunca debe recibir datos directos del cliente.

export async function identificarUsuarioGoogle(
  identidad
) {
  if (!identidadValida(identidad)) {
    throw new Error("Identidad Google invalida");
  }

  const [resultado] = await sql`
    WITH vinculada AS (
      SELECT
        u.id::text AS usuario_id,
        u.session_version::text AS session_version,
        u.estado
      FROM public.usuario_identidades i
      JOIN public.usuarios u
        ON u.id = i.usuario_id
      WHERE i.proveedor = 'google'
        AND i.proveedor_sub = ${identidad.sub}
      LIMIT 1
    )
    SELECT
      'vinculada'::text AS tipo,
      usuario_id,
      session_version,
      estado
    FROM vinculada

    UNION ALL

    SELECT
      'correo_existente'::text AS tipo,
      NULL::text AS usuario_id,
      NULL::text AS session_version,
      NULL::text AS estado
    WHERE NOT EXISTS (
      SELECT 1 FROM vinculada
    )
      AND EXISTS (
        SELECT 1
        FROM public.usuarios
        WHERE email = ${identidad.email}
      )

    LIMIT 1
  `;

  if (!resultado) {
    return {
      estado: "nueva"
    };
  }

  if (resultado.tipo === "correo_existente") {
    return {
      estado: "requiere_vinculacion"
    };
  }

  if (
    resultado.tipo !== "vinculada" ||
    resultado.estado !== "activo"
  ) {
    return {
      estado: "sin_acceso"
    };
  }

  return {
    estado: "autorizada",
    usuarioId: resultado.usuario_id,
    sessionVersion: resultado.session_version
  };
}


// Registro exclusivo de identidades verificadas
// por el motor OAuth del servidor.
// No vincula cuentas existentes ni perfiles comerciales.

export async function registrarUsuarioGoogle(
  identidad
) {
  if (!identidadValida(identidad)) {
    throw new Error("Identidad Google invalida");
  }

  if (identidad.correoAutoritativo !== true) {
    return {
      estado: "requiere_verificacion"
    };
  }

  const nombre = typeof identidad.nombre === "string"
    ? identidad.nombre.trim()
    : "";

  if (
    Array.from(nombre).length < 2 ||
    Array.from(nombre).length > 160 ||
    /[\u0000-\u001F\u007F]/.test(nombre)
  ) {
    return {
      estado: "requiere_nombre"
    };
  }

  try {
    const [resultado] = await sql`
      WITH rol_base AS (
        SELECT id
        FROM public.roles
        WHERE codigo = 'usuario'
          AND activo = TRUE
      ),
      nuevo_usuario AS (
        INSERT INTO public.usuarios (
          nombre_completo,
          email,
          email_verificado_en,
          estado
        )
        SELECT
          ${nombre},
          ${identidad.email},
          NOW(),
          'activo'
        FROM rol_base
        RETURNING id, session_version
      ),
      nueva_identidad AS (
        INSERT INTO public.usuario_identidades (
          usuario_id,
          proveedor,
          proveedor_sub,
          ultimo_acceso_en
        )
        SELECT
          id,
          'google',
          ${identidad.sub},
          NOW()
        FROM nuevo_usuario
        RETURNING usuario_id
      ),
      nuevo_rol AS (
        INSERT INTO public.usuario_roles (
          usuario_id,
          rol_id
        )
        SELECT
          i.usuario_id,
          r.id
        FROM nueva_identidad i
        CROSS JOIN rol_base r
        RETURNING usuario_id
      )
      SELECT
        u.id::text AS usuario_id,
        u.session_version::text AS session_version
      FROM nuevo_usuario u
      JOIN nuevo_rol r
        ON r.usuario_id = u.id
    `;

    if (!resultado) {
      return {
        estado: "registro_no_disponible"
      };
    }

    return {
      estado: "registrada",
      usuarioId: resultado.usuario_id,
      sessionVersion: resultado.session_version
    };

  } catch (error) {
    if (error?.code === "23505") {
      return {
        estado: "conflicto_identidad"
      };
    }

    throw error;
  }
}
