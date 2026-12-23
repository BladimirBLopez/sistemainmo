import { rutasPanel, responder, error, idValido } from "@/lib/panel/actor";
import { leerCambio } from "@/lib/http-json";
import { marcarComision } from "@/lib/comisiones";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Marcar la comision de una venta como pagada (o deshacerlo).
export const { POST } = rutasPanel("admin", {
  async POST(actor, request) {
    const { datos, respuesta } = await leerCambio(request, 512);
    if (respuesta) return respuesta;

    const { venta_id: id, pagada } = datos;
    if (!idValido(id) || typeof pagada !== "boolean") return error("Solicitud incorrecta");

    try {
      const r = await marcarComision(id, pagada);
      return r ? responder({ ok: true, pagada_en: r.pagada_en }) : error("Venta no encontrada", 404);
    } catch (fallo) {
      console.error("comisiones:", fallo?.code);
      return error("No se pudo guardar. Intenta de nuevo.", 503);
    }
  }
});
