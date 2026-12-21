import { sql } from "@/lib/db";
import { validarCliente } from "@/lib/validacion-cliente";
import {
  error, idValido, leerCambio, noEncontrado, responder
} from "@/lib/panel/actor";

// Editar un cliente: el admin cualquiera; el asesor solo los
// clientes asignados a el (y si sigue activo).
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
        roles = ${p.roles},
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
          OR EXISTS (
            SELECT 1
            FROM public.agente_clientes ac
            JOIN public.agentes a ON a.id = ac.agente_id
            WHERE ac.agente_id = ${actor.alcance}::bigint
              AND ac.cliente_id = public.clientes.id
              AND a.estado = 'activo'
          )
        )
      RETURNING id
    `;

    if (!cliente) return noEncontrado(actor, "Cliente no encontrado");

    return responder({
      ok: true,
      id: String(cliente.id),
      mensaje: "Cliente actualizado correctamente"
    });
  } catch {
    return error("No se pudo actualizar el cliente", 503);
  }
}
