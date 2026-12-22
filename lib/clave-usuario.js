import "server-only";

import { sqlAuth as sql } from "@/lib/db";
import { USUARIO_COOKIE_NAME, leerTokenUsuario, iniciarSesionUsuario, hashSesionAnterior } from "@/lib/auth-usuario";
import { generarHashPassword, verificarPassword } from "@/lib/password";
import { validarPasswordNueva } from "@/lib/validacion-usuario";
import { obtenerClaveIntentoUsuario } from "@/lib/login-ip";
import { reservarIntentoUsuario } from "@/lib/limites";
import { hashDispositivoDe } from "@/lib/dispositivo-confiable";

// Contraseñas: el administrador da una provisoria y cada persona
// crea o cambia la suya.

export const MINIMO_CLAVE = 15;

const DAR_ACCESO = {
  sin_confirmar: { status: 403, confirmar: true, error: "Confirma que eres tú con tu huella o llave para continuar." },
  clave_invalida: { status: 400, error: `La contraseña debe tener al menos ${MINIMO_CLAVE} caracteres.` },
  sin_ficha: { status: 404, error: "Ese correo no está en el equipo, contactos ni inversionistas. Regístralo primero." },
  cuenta_inactiva: { status: 409, error: "Esa cuenta está desactivada." },
  es_usted: { status: 409, error: "Tu propia contraseña la cambias en Mi cuenta." }
};

// identidad: { id, version, hash } de la sesion del administrador.
export async function darAccesoConClave(identidad, { nombre, email, clave }) {
  const v = validarPasswordNueva.safeParse(clave);
  if (!v.success) return DAR_ACCESO.clave_invalida;

  const hash = await generarHashPassword(v.data);
  const [r] = await sql`
    SELECT public.dar_acceso_con_clave(
      ${identidad.id}::bigint, ${identidad.version}::bigint, ${identidad.hash}::text,
      ${nombre}, ${email}, ${hash}
    ) AS codigo
  `;

  return r?.codigo === "ok"
    ? { ok: true }
    : DAR_ACCESO[r?.codigo] ?? { status: 503, error: "No se pudo completar. Intenta de nuevo." };
}

// Estado de la contraseña de quien tiene la sesion abierta.
export async function estadoClave(token) {
  const sesion = await leerTokenUsuario(token).catch(() => null);
  if (!sesion) return null;

  const [u] = await sql`
    SELECT u.password_hash IS NOT NULL AS tiene, u.debe_cambiar_clave AS debe
    FROM public.usuario_sesiones s
    JOIN public.usuarios u ON u.id = s.usuario_id
    WHERE s.jti_hash = ${sesion.hash}
      AND s.usuario_id = ${sesion.id}::bigint
      AND s.session_version = ${sesion.version}::bigint
      AND u.session_version = s.session_version
      AND s.revocado_en IS NULL
      AND s.expira_en > now()
      AND u.estado = 'activo'
    LIMIT 1
  `;

  return u ? { usuarioId: sesion.id, version: sesion.version, tieneClave: u.tiene, debeCambiar: u.debe } : null;
}

// Crear o cambiar la propia contraseña. Pide la actual si ya tiene
// una, salvo que sea la provisoria recien usada para entrar.
// Al cambiarla se cierran las demas sesiones y se abre una nueva
// en este navegador.
export async function cambiarClavePropia(almacen, datos) {
  const token = almacen.get(USUARIO_COOKIE_NAME)?.value;
  const estado = await estadoClave(token);
  if (!estado) return { estado: "sin_sesion" };

  const nueva = validarPasswordNueva.safeParse(datos?.nueva);
  if (!nueva.success) return { estado: "clave_corta" };

  if (!(await reservarIntentoUsuario(obtenerClaveIntentoUsuario("cambio_clave", estado.usuarioId), 5))) {
    return { estado: "limite" };
  }

  const [actual] = await sql`
    SELECT password_hash FROM public.usuarios
    WHERE id = ${estado.usuarioId}::bigint AND session_version = ${estado.version}::bigint
  `;
  if (!actual) return { estado: "sin_sesion" };

  if (estado.tieneClave && !estado.debeCambiar) {
    if (!(await verificarPassword(String(datos?.actual ?? ""), actual.password_hash))) {
      return { estado: "actual_incorrecta" };
    }
  }

  if (actual.password_hash && (await verificarPassword(nueva.data, actual.password_hash))) {
    return { estado: "igual" };
  }

  const hash = await generarHashPassword(nueva.data);
  const [cambio] = await sql`
    UPDATE public.usuarios
    SET password_hash = ${hash},
        debe_cambiar_clave = false,
        session_version = session_version + 1,
        actualizado_en = now()
    WHERE id = ${estado.usuarioId}::bigint
      AND session_version = ${estado.version}::bigint
    RETURNING session_version::text AS version
  `;
  if (!cambio) return { estado: "sin_sesion" };

  const { token: nuevo } = await iniciarSesionUsuario(
    estado.usuarioId, cambio.version, await hashSesionAnterior(almacen), hashDispositivoDe(almacen)
  );
  return { estado: "ok", token: nuevo };
}
