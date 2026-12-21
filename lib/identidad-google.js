import "server-only";
import { sqlAuth as sql } from "@/lib/db";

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
        u.estado,
        u.email_verificado_en IS NOT NULL AS verificada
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
      estado,
      verificada
    FROM vinculada

    UNION ALL

    SELECT
      'correo_existente'::text AS tipo,
      NULL::text AS usuario_id,
      NULL::text AS session_version,
      NULL::text AS estado,
      FALSE AS verificada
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
    resultado.estado !== "activo" ||
    resultado.verificada !== true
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
// No vincula perfiles comerciales: eso lo hace
// aceptar_invitacion. Un correo que ya pertenece a un
// cliente, agente o inversionista solo puede crear su
// cuenta con una invitacion vigente para ese correo.

export async function registrarUsuarioGoogle(
  identidad,
  invitacionHash = null
) {
  if (!identidadValida(identidad)) {
    throw new Error("Identidad Google invalida");
  }

  if (
    invitacionHash !== null &&
    (
      typeof invitacionHash !== "string" ||
      !/^[0-9a-f]{64}$/.test(invitacionHash)
    )
  ) {
    throw new Error("Invitacion invalida");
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
        WHERE (
          ${invitacionHash}::text IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM public.invitaciones
            WHERE token_hash = ${invitacionHash}::text
              AND email_destino = ${identidad.email}
              AND tipo IN ('cliente', 'agente', 'inversionista')
              AND utilizada_en IS NULL
              AND revocada_en IS NULL
              AND expira_en > now()
          )
        ) OR (
          NOT EXISTS (
            SELECT 1 FROM public.agentes
            WHERE google_sub = ${identidad.sub}
               OR lower(btrim(email)) = ${identidad.email}
          )
          AND NOT EXISTS (
            SELECT 1 FROM public.clientes
            WHERE lower(btrim(email)) = ${identidad.email}
          )
          AND NOT EXISTS (
            SELECT 1 FROM public.inversionistas
            WHERE lower(btrim(email)) = ${identidad.email}
          )
        )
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


export async function vincularUsuarioGoogle(
  identidad,
  sesion
) {
  if (
    !identidadValida(identidad) ||
    identidad.modo !== "vincular" ||
    identidad.correoAutoritativo !== true ||
    !sesion ||
    !/^[a-f0-9]{64}$/.test(sesion.hash) ||
    !/^[1-9][0-9]*$/.test(sesion.id) ||
    !/^[1-9][0-9]*$/.test(sesion.version)
  ) return false;

  try {
    const [filas] = await sql.transaction([sql`
      WITH titular AS (
        SELECT u.id
        FROM public.usuarios u
        JOIN public.usuario_sesiones s
          ON s.usuario_id = u.id
        WHERE u.id = ${sesion.id}::bigint
          AND u.session_version = ${sesion.version}::bigint
          AND s.session_version = u.session_version
          AND s.jti_hash = ${sesion.hash}
          AND s.revocado_en IS NULL
          AND s.expira_en > NOW()
          AND u.estado = 'activo'
          AND u.email_verificado_en IS NOT NULL
          AND u.password_hash IS NOT NULL
          AND u.email = ${identidad.email}
          AND NOT EXISTS (
            SELECT 1
            FROM public.usuario_roles ur
            JOIN public.roles r ON r.id = ur.rol_id
            WHERE ur.usuario_id = u.id
              AND r.codigo NOT IN (
                'usuario', 'agente',
                'cliente', 'inversionista'
              )
          )
          AND NOT EXISTS (
            SELECT 1
            FROM public.empresa_miembros em
            WHERE em.usuario_id = u.id
          )
          AND NOT EXISTS (
            SELECT 1
            FROM public.usuario_factores_mfa m
            WHERE m.usuario_id = u.id
          )
          AND NOT EXISTS (
            SELECT 1 FROM public.agentes a
            WHERE a.google_sub = ${identidad.sub}
              AND a.usuario_id IS DISTINCT FROM u.id
          )
        FOR UPDATE OF u, s
      )
      INSERT INTO public.usuario_identidades (
        usuario_id,
        proveedor,
        proveedor_sub,
        ultimo_acceso_en
      )
      SELECT id, 'google', ${identidad.sub}, NOW()
      FROM titular
      ON CONFLICT DO NOTHING
      RETURNING usuario_id
    `], {
      isolationLevel: "Serializable"
    });

    return filas.length === 1;
  } catch (error) {
    if ([
      "23505", "40001", "40P01", "42P01"
    ].includes(error?.code)) return false;

    throw error;
  }
}

export async function consultarVinculacionGoogle(sesion) {
  const denegado = {
    vinculada: false,
    disponible: false
  };

  if (
    !sesion ||
    !/^[1-9][0-9]*$/.test(sesion.id) ||
    !/^[1-9][0-9]*$/.test(sesion.version) ||
    !/^[a-f0-9]{64}$/.test(sesion.hash)
  ) return denegado;

  try {
    const [estado] = await sql`
      SELECT
        EXISTS (
          SELECT 1
          FROM public.usuario_identidades i
          WHERE i.usuario_id = u.id
            AND i.proveedor = 'google'
        ) AS vinculada,
        (
          u.password_hash IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
            FROM public.usuario_roles ur
            JOIN public.roles r ON r.id = ur.rol_id
            WHERE ur.usuario_id = u.id
              AND r.codigo NOT IN (
                'usuario', 'agente',
                'cliente', 'inversionista'
              )
          )
          AND NOT EXISTS (
            SELECT 1
            FROM public.empresa_miembros em
            WHERE em.usuario_id = u.id
          )
          AND NOT EXISTS (
            SELECT 1
            FROM public.usuario_factores_mfa m
            WHERE m.usuario_id = u.id
          )
        ) AS elegible
      FROM public.usuarios u
      JOIN public.usuario_sesiones s
        ON s.usuario_id = u.id
      WHERE u.id = ${sesion.id}::bigint
        AND u.session_version = ${sesion.version}::bigint
        AND s.session_version = u.session_version
        AND s.jti_hash = ${sesion.hash}
        AND s.revocado_en IS NULL
        AND s.expira_en > NOW()
        AND u.estado = 'activo'
        AND u.email_verificado_en IS NOT NULL
      LIMIT 1
    `;

    return {
      vinculada: estado?.vinculada === true,
      disponible:
        estado?.elegible === true &&
        estado?.vinculada === false
    };
  } catch (error) {
    if (error?.code === "42P01") return denegado;
    throw error;
  }
}
