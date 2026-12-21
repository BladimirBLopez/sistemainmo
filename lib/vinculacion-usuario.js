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

  const { tipo, destinoId, email } = datos;

  if (
    Object.keys(datos).some(
      k => !["tipo", "destinoId", "email"].includes(k)
    ) ||
    !idValido(destinoId) ||
    !obtenerTipoPerfil(tipo)
  ) return null;

  const correo = validarEmailUsuario.safeParse(email);

  if (!correo.success) return null;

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
      ${hash}::text
    )::text AS id
  `);

  if (!resultado?.id) return null;

  // El enlace solo lo recibe el administrador (pantalla
  // Accesos); funciona solo con Google del mismo correo.
  return Object.freeze({
    id: resultado.id,
    email: correo.data,
    token
  });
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
