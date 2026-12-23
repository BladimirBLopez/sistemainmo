import { z } from "zod";
import { id, idOpcional, fechaOpcional } from "@/lib/zod-campos";

const notas = z.union([z.string().trim().max(1000), z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" ? v || null : null);
const monto = z.union([z.string(), z.number()]).transform(v => String(v).trim())
  .refine(v => /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v) && Number(v) > 0);

export const validarPago = z.object({
  venta_id: id,
  cuota_id: idOpcional.default(null),
  monto,
  metodo: z.enum(["efectivo", "qr", "transferencia", "deposito"]),
  fecha_pago: fechaOpcional.default(null),
  notas: notas.default(null)
});
