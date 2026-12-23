import { sql } from "@/lib/db";
import { validarCliente } from "@/lib/validacion-cliente";
import {
  error, idValido, noEncontrado, responder
} from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";

// Editar un contacto: el admin cualquiera; el asesor los que ve
// (asignados o de sus consultas). Que el asesor este activo ya lo
// comprueba su sesion.
export async function editarCliente(actor, request, { params }) {
  const { id } = await params;
  if (!idValido(id)) return error("ID inválido");

  const { datos, respuesta } = await leerCambio(request);
  if (respuesta) return respuesta;

  const validacion = validarCliente.safeParse(datos);

  if (!validacion.success) {
    const campo = validacion.error.issues[0]?.path?.[0] || "datos";
    return error("Dato inválido: " + campo);
  }

  const p = validacion.data;

  try {
    const [cliente] = await sql`
      UPDATE public.clientes
      SET
        nombre_completo = ${p.nombre_completo},
        telefono = ${p.telefono},
        telefono_secundario = ${p.telefono_secundario},
        email = ${p.email},
        tipo_documento = ${p.tipo_documento},
        numero_documento = ${p.numero_documento},
        departamento = ${p.departamento},
        ciudad = ${p.ciudad},
        zona = ${p.zona},
        direccion = ${p.direccion},
        notas = ${p.notas},
        estado = ${p.estado},
        actualizado_en = NOW()
      WHERE id = ${id}
        AND (
          ${actor.alcance}::bigint IS NULL
          OR public.agente_ve_contacto(${actor.alcance}::bigint, public.clientes.id)
        )
      RETURNING id
    `;

    if (!cliente) return noEncontrado(actor, "Contacto no encontrado");

    return responder({
      ok: true,
      id: String(cliente.id),
      mensaje: "Contacto actualizado"
    });
  } catch {
    return error("No se pudo actualizar el contacto", 503);
  }
}
