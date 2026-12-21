import "server-only";

import { sqlAuth as sql } from "@/lib/db";
import { ORIGEN_PUBLICO } from "@/lib/origen-publico";
import { emitirInvitacion } from "@/lib/vinculacion-usuario";

// Invitaciones para activar el acceso de un agente,
// cliente o inversionista. Se usan desde la pantalla
// Accesos y automaticamente al registrar una venta, una
// inversion o un asesor.

const PERFILES = {
  cliente: { tabla: "clientes", nombre: "nombre_completo" },
  agente: { tabla: "agentes", nombre: "nombre_completo" },
  inversionista: { tabla: "inversionistas", nombre: "nombre" }
};

// Devuelve { estado, ... }:
//   "lista"       -> { nombre, email, telefono, enlace }
//   "vinculado"   -> ya tiene acceso
//   "pendiente"   -> ya hay una invitacion vigente
//   "sin_correo" | "inactivo" | "no_encontrado"
//   "verificar"   -> la sesion no puede invitar
export async function prepararInvitacion(tokenSesion, tipo, id) {
  const cfg = PERFILES[tipo];

  if (!cfg || typeof id !== "string" || !/^[1-9][0-9]{0,17}$/.test(id)) {
    return { estado: "no_encontrado" };
  }

  // Nombres de tabla y columna fijos (nunca del request).
  const [perfil] = await sql.query(`
    SELECT ${cfg.nombre} AS nombre, lower(btrim(email)) AS email,
           telefono, estado, usuario_id IS NOT NULL AS vinculado
    FROM public.${cfg.tabla}
    WHERE id = $1::bigint
  `, [id]);

  if (!perfil) return { estado: "no_encontrado" };
  if (perfil.vinculado) return { estado: "vinculado" };
  if (perfil.estado !== "activo") return { estado: "inactivo" };
  if (!perfil.email) return { estado: "sin_correo" };

  const emision = await emitirInvitacion(tokenSesion, {
    tipo,
    destinoId: id,
    email: perfil.email
  });

  if (!emision) {
    const [pendiente] = await sql.query(`
      SELECT 1 FROM public.invitaciones
      WHERE ${tipo}_id = $1::bigint
        AND utilizada_en IS NULL
        AND revocada_en IS NULL
        AND expira_en > now()
      LIMIT 1
    `, [id]);

    return { estado: pendiente ? "pendiente" : "verificar" };
  }

  // El enlace solo sirve a quien entre con Google usando
  // el mismo correo: por eso puede compartirse por WhatsApp.
  const enlace = new URL("/invitacion", ORIGEN_PUBLICO);
  enlace.hash = new URLSearchParams({ token: emision.token }).toString();

  return {
    estado: "lista",
    nombre: perfil.nombre,
    email: perfil.email,
    telefono: perfil.telefono || "",
    enlace: enlace.toString()
  };
}

// Version automatica: nunca falla la operacion principal.
// Devuelve la invitacion lista o null.
export async function invitarSiCorresponde(tokenSesion, tipo, id) {
  try {
    const r = await prepararInvitacion(tokenSesion, tipo, String(id));
    return r.estado === "lista" ? r : null;
  } catch (error) {
    console.error("invitacion automatica:", tipo, error?.code);
    return null;
  }
}
