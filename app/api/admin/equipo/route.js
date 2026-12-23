import { z } from "zod";
import { COOKIE_NAME } from "@/lib/auth";
import { leerTokenUsuario } from "@/lib/auth-usuario";
import { obtenerAdministradorCentral } from "@/lib/autorizacion-usuario";
import { leerJsonLimitado } from "@/lib/http-json";
import { agregarAdministrador, cambiarEstadoAdministrador } from "@/lib/equipo";
import { darAccesoConClave } from "@/lib/clave-usuario";
import { aprobarSolicitud, rechazarSolicitud } from "@/lib/solicitudes";
import { responder, error } from "@/lib/panel/actor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const id = z.string().regex(/^[1-9][0-9]{0,17}$/);

const esquema = z.discriminatedUnion("accion", [
  z.object({
    accion: z.literal("agregar_admin"),
    nombre: z.string().trim().min(2).max(150),
    email: z.string().trim().toLowerCase().email().max(180)
  }).strict(),
  z.object({ accion: z.literal("estado_admin"), id, activo: z.boolean() }).strict(),
  z.object({
    accion: z.literal("dar_clave"),
    nombre: z.string().trim().min(2).max(150),
    email: z.string().trim().toLowerCase().email().max(180),
    clave: z.string().min(1).max(256)
  }).strict(),
  z.object({ accion: z.literal("aprobar"), id }).strict(),
  z.object({ accion: z.literal("rechazar"), id }).strict()
]);

// Acciones de la pagina Equipo. El middleware ya exige un
// administrador en /api/admin; ademas, agregar o quitar a un
// administrador, o darle una contraseña a alguien, pide haber
// confirmado su identidad hace poco.
export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return error("Origen no permitido", 403);
  }

  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return error("Se requiere JSON", 415);
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  let identidad;

  try {
    identidad = (await obtenerAdministradorCentral(token)) && await leerTokenUsuario(token);
  } catch {
    return error("No se pudo verificar la sesión", 503);
  }

  if (!identidad) return error("No autorizado", 401);

  const lectura = await leerJsonLimitado(request, 2048);

  if (!lectura.ok) return error("Solicitud incorrecta", lectura.status);

  const v = esquema.safeParse(lectura.datos);

  if (!v.success) {
    const campo = v.error.issues[0]?.path?.[0];
    return error(campo === "email" ? "Escribe un correo válido." : campo === "nombre" ? "Escribe el nombre completo."
      : campo === "clave" ? "Escribe la contraseña." : "Solicitud incorrecta");
  }

  const d = v.data;

  try {
    const r =
      d.accion === "agregar_admin" ? await agregarAdministrador(identidad, d.nombre, d.email)
      : d.accion === "estado_admin" ? await cambiarEstadoAdministrador(identidad, d.id, d.activo)
      : d.accion === "dar_clave" ? await darAccesoConClave(identidad, d)
      : d.accion === "aprobar" ? await aprobarSolicitud(identidad, d.id)
      : await rechazarSolicitud(identidad.id, d.id);

    if (!r.ok) {
      return responder({ error: r.error, confirmar: r.confirmar === true }, r.status);
    }

    return responder(r);
  } catch (fallo) {
    console.error("admin equipo:", d.accion, fallo?.code, fallo?.message);
    return error("No se pudo completar. Intenta de nuevo.", 503);
  }
}
