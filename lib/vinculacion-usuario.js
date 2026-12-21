import "server-only";

import { sqlAuth as sql } from "@/lib/db";
import { leerTokenUsuario } from "@/lib/auth-usuario";
import {
  generarTokenUsuario,
  hashTokenUsuario
} from "@/lib/tokens-usuario";
import {
  validarEmailUsuario
} from "@/lib/validacion-usuario";


const PERFILES = Object.freeze({
  cliente: Object.freeze({
    tabla: "clientes",
    rol: "cliente"
  }),
  agente: Object.freeze({
    tabla: "agentes",
    rol: "agente"
  }),
  inversionista: Object.freeze({
    tabla: "inversionistas",
    rol: "inversionista"
  })
});

const BIGINT_MAX = 9223372036854775807n;

function idValido(valor) {
  return (
    typeof valor === "string" &&
    /^[1-9][0-9]{0,18}$/.test(valor) &&
    BigInt(valor) <= BIGINT_MAX
  );
}

export function obtenerTipoPerfil(tipo) {
  if (
    typeof tipo !== "string" ||
    !Object.hasOwn(PERFILES, tipo)
  ) {
    return null;
  }

  return PERFILES[tipo];
}

export function validarSolicitudVinculacion(datos) {
  if (
    !datos ||
    typeof datos !== "object" ||
    Array.isArray(datos)
  ) {
    return null;
  }

  const claves = Object.keys(datos);

  if (
    claves.length !== 3 ||
    !Object.hasOwn(datos, "tipo") ||
    !Object.hasOwn(datos, "perfilId") ||
    !Object.hasOwn(datos, "usuarioId")
  ) {
    return null;
  }

  const perfil = obtenerTipoPerfil(datos.tipo);

  if (
    !perfil ||
    !idValido(datos.perfilId) ||
    !idValido(datos.usuarioId)
  ) {
    return null;
  }

  return Object.freeze({
    tipo: datos.tipo,
    perfilId: datos.perfilId,
    usuarioId: datos.usuarioId
  });
}

// La validacion estructural no acredita titularidad,
// no concede roles y no autoriza escrituras.


// Motor interno: no exponer directamente al navegador.

async function identidadInvitacion(token) {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 8192
  ) return null;

  return leerTokenUsuario(token);
}

async function ejecutarInvitacion(consulta) {
  try {
    const [filas] = await sql.transaction(
      [consulta],
      { isolationLevel: "Serializable" }
    );

    return filas[0] ?? null;
  } catch (error) {
    // PostgreSQL garantiza rollback para estos conflictos.
    // No reintentar automaticamente operaciones sensibles.
    if (
      error?.code === "40001" ||
      error?.code === "40P01"
    ) {
      return null;
    }

    // No ocultar errores de infraestructura ni resultados
    // inciertos de una conexion interrumpida.
    throw error;
  }
}

export async function emitirInvitacion(
  tokenSesion,
  datos
) {
  if (
    !datos ||
    typeof datos !== "object" ||
    Array.isArray(datos)
  ) return null;

  const { tipo, destinoId, email, rol } = datos;

  if (
    Object.keys(datos).some(
      k => !["tipo","destinoId","email","rol"].includes(k)
    ) ||
    !idValido(destinoId) ||
    (tipo !== "empresa" && !obtenerTipoPerfil(tipo))
  ) return null;

  const correo = validarEmailUsuario.safeParse(email);

  if (!correo.success) return null;

  if (tipo === "empresa") {
    if (
      rol !== "empresa_operador" &&
      rol !== "empresa_lector"
    ) return null;
  } else if (rol !== undefined && rol !== null) {
    return null;
  }

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return null;

  const token = generarTokenUsuario();
  const hash = hashTokenUsuario(token);

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.emitir_invitacion(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${tipo}::text,
      ${destinoId}::bigint,
      ${correo.data}::text,
      ${rol ?? null}::text,
      ${hash}::text
    )::text AS id
  `);

  if (!resultado?.id) return null;

  // Exclusivamente para el futuro servicio de correo.
  // Nunca devolver este token desde una API publica.
  return Object.freeze({
    id: resultado.id,
    email: correo.data,
    token
  });
}

export async function aceptarInvitacion(
  tokenSesion,
  tokenInvitacion
) {
  const hash = hashTokenUsuario(tokenInvitacion);

  if (!hash) return null;

  return aceptarInvitacionPorHash(tokenSesion, hash);
}

// Estado de una invitacion vigente a partir de su hash.
// Solo devuelve el tipo y el correo de destino, para
// comprobar que la cuenta de Google coincide.
export async function consultarInvitacionPendiente(hash) {
  if (
    typeof hash !== "string" ||
    !/^[0-9a-f]{64}$/.test(hash)
  ) return null;

  const [invitacion] = await sql`
    SELECT tipo, email_destino
    FROM public.invitaciones
    WHERE token_hash = ${hash}
      AND tipo IN ('cliente', 'agente', 'inversionista')
      AND utilizada_en IS NULL
      AND revocada_en IS NULL
      AND expira_en > now()
    LIMIT 1
  `;

  return invitacion
    ? Object.freeze({
        tipo: invitacion.tipo,
        email: invitacion.email_destino
      })
    : null;
}

// El hash proviene de un flujo ya validado en el servidor
// (por ejemplo, la cookie firmada del inicio con Google).
export async function aceptarInvitacionPorHash(
  tokenSesion,
  hash
) {
  if (
    typeof hash !== "string" ||
    !/^[0-9a-f]{64}$/.test(hash)
  ) return null;

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return null;

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.aceptar_invitacion(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${hash}::text
    )::text AS id
  `);

  if (!resultado?.id) return null;

  return Object.freeze({
    id: resultado.id,
    requiereNuevoAcceso: true
  });
}

export async function revocarInvitacion(
  tokenSesion,
  invitacionId
) {
  if (!idValido(invitacionId)) return false;

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return false;

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.revocar_invitacion(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${invitacionId}::bigint
    ) AS revocada
  `);

  return resultado?.revocada === true;
}


export async function suspenderMembresia(
  tokenSesion,
  empresaId,
  usuarioId
) {
  if (
    !idValido(empresaId) ||
    !idValido(usuarioId)
  ) return false;

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return false;

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.suspender_membresia(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${empresaId}::bigint,
      ${usuarioId}::bigint
    ) AS suspendida
  `);

  return resultado?.suspendida === true;
}

export async function desvincularPerfilUsuario(
  tokenSesion,
  datos
) {
  const solicitud = validarSolicitudVinculacion(datos);

  if (!solicitud) return false;

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return false;

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.desvincular_perfil_usuario(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${solicitud.tipo}::text,
      ${solicitud.perfilId}::bigint,
      ${solicitud.usuarioId}::bigint
    ) AS desvinculado
  `);

  return resultado?.desvinculado === true;
}


export async function retirarRolEmpresarial(
  tokenSesion,
  empresaId,
  usuarioId,
  rol
) {
  if (
    !idValido(empresaId) ||
    !idValido(usuarioId) ||
    !["empresa_operador", "empresa_lector"].includes(rol)
  ) return false;

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return false;

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.retirar_rol_empresarial(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${empresaId}::bigint,
      ${usuarioId}::bigint,
      ${rol}::text
    ) AS retirado
  `);

  return resultado?.retirado === true;
}

export async function revocarFactorMfa(
  tokenSesion,
  factorId
) {
  if (!idValido(factorId)) return false;

  const identidad = await identidadInvitacion(tokenSesion);

  if (!identidad) return false;

  const resultado = await ejecutarInvitacion(sql`
    SELECT public.revocar_factor_mfa(
      ${identidad.id}::bigint,
      ${identidad.version}::bigint,
      ${identidad.hash}::text,
      ${factorId}::bigint
    ) AS revocado
  `);

  return resultado?.revocado === true;
}
