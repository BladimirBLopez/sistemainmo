import { z } from "zod";

const id = z.string().trim().regex(/^[1-9]\d{0,17}$/);
const idOpcional = z.union([id, z.literal(""), z.null(), z.undefined()])
  .transform(v => (typeof v === "string" && v ? v : null));
const textoOpcional = max =>
  z.union([z.string().trim().max(max), z.literal(""), z.null(), z.undefined()])
    .transform(v => (typeof v === "string" ? v || null : null));

export const validarContrato = z.object({
  tipo: z.enum(["contrato_reserva", "promesa_compraventa", "compraventa"]),
  reserva_id: idOpcional.default(null),
  venta_id: idOpcional.default(null),
  lugar_firma: textoOpcional(120).default(null),
  observaciones: textoOpcional(1000).default(null)
}).superRefine((d, ctx) => {
  const err = (campo, message) =>
    ctx.addIssue({ code: "custom", path: [campo], message });
  if (d.tipo === "contrato_reserva" && !d.reserva_id)
    err("reserva_id", "El contrato de reserva exige una reserva.");
  if (d.tipo !== "contrato_reserva" && !d.venta_id)
    err("venta_id", "Este tipo de contrato exige una venta.");
});
