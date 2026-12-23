import { z } from "zod";
import { id, idOpcional, fecha } from "@/lib/zod-campos";

const notas = z.union([z.string().trim().max(1000), z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" ? v || null : null);
const monto = z.union([z.string(), z.number()]).transform(v => String(v).trim())
  .refine(v => /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v));
const montoOpcional = z.union([monto, z.literal(""), z.null(), z.undefined()])
  .transform(v => v || null);
const cuotasOpcional = z.union([z.string(), z.number(), z.null(), z.undefined()])
  .transform(v => (v === "" || v == null) ? null : Number(v))
  .refine(v => v === null || (Number.isInteger(v) && v >= 1 && v <= 360));
const porcentajeOpcional = z.union([z.string(), z.number(), z.null(), z.undefined()])
  .transform(v => (v === "" || v == null) ? null : String(v).trim())
  .refine(v => v === null || /^(100(\.0{1,2})?|[1-9]?\d(\.\d{1,2})?)$/.test(v));

export const validarVenta = z.object({
  propiedad_id: id,
  cliente_id: id,
  agente_id: idOpcional.default(null),
  reserva_id: idOpcional.default(null),
  modalidad: z.enum(["contado", "cuotas", "reserva_anticipo", "credito_bancario"]),
  precio_total: montoOpcional.default(null),
  inicial: montoOpcional.default(null),
  num_cuotas: cuotasOpcional.default(null),
  primer_vencimiento: fecha,
  metodo_anticipo: z.enum(["efectivo", "qr", "transferencia", "deposito"]).default("efectivo"),
  comision_porcentaje: porcentajeOpcional.default(null),
  notas: notas.default(null)
}).superRefine((d, ctx) => {
  const err = (campo, message) =>
    ctx.addIssue({ code: "custom", path: [campo], message });
  if (d.modalidad === "reserva_anticipo" && !d.reserva_id)
    err("reserva_id", "Esta modalidad exige una reserva.");
  if ((d.modalidad === "cuotas" || d.modalidad === "reserva_anticipo") && !d.num_cuotas)
    err("num_cuotas", "Indica la cantidad de cuotas.");
  if ((d.modalidad === "contado" || d.modalidad === "reserva_anticipo")
      && d.inicial && Number(d.inicial) > 0)
    err("inicial", "Esta modalidad no lleva inicial.");
});
