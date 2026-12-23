import { z } from "zod";
import { sql } from "@/lib/db";
import { rutasPanel, responder, error, idValido } from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fechaValida = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const nuevo = z.object({
  tipo: z.enum(["aporte", "devolucion", "ganancia"]),
  monto: z.coerce.number().positive().max(1e11),
  fecha: fechaValida,
  metodo: z.enum(["efectivo", "qr", "transferencia", "deposito"]),
  notas: z.string().trim().max(500).nullish()
}).strict();

// Registrar un aporte, devolucion o ganancia de una inversion, o
// anular uno ({ anular: idMovimiento }).
export const { POST } = rutasPanel("admin", {
  async POST(actor, request, { params }) {
    const { id } = await params;
    if (!idValido(id)) return error("ID inválido");

    const { datos, respuesta } = await leerCambio(request, 2048);
    if (respuesta) return respuesta;

    try {
      if (datos.anular !== undefined) {
        if (!idValido(datos.anular)) return error("Solicitud incorrecta");
        const filas = await sql`
          UPDATE public.inversion_movimientos SET estado = 'anulado'
          WHERE id = ${datos.anular}::bigint AND inversion_id = ${id}::bigint AND estado = 'registrado'
          RETURNING id
        `;
        return filas.length ? responder({ ok: true }) : error("Movimiento no encontrado", 404);
      }

      const v = nuevo.safeParse(datos);
      if (!v.success) return error("Revisa el monto, la fecha y el método.");
      const d = v.data;

      const filas = await sql`
        INSERT INTO public.inversion_movimientos (inversion_id, tipo, monto, fecha, metodo, notas)
        SELECT ${id}::bigint, ${d.tipo}, ${d.monto}::numeric, ${d.fecha}::date, ${d.metodo}, ${d.notas ?? null}
        WHERE EXISTS (SELECT 1 FROM public.inversiones WHERE id = ${id}::bigint AND estado = 'vigente')
        RETURNING id::text
      `;
      return filas.length
        ? responder({ ok: true, id: filas[0].id }, 201)
        : error("La inversión no está vigente", 404);
    } catch (fallo) {
      console.error("movimientos inversion:", fallo?.code);
      return error("No se pudo guardar. Intenta de nuevo.", 503);
    }
  }
});
