import { z } from "zod";
import { id, idOpcional, fecha } from "@/lib/zod-campos";

const notas = z.union([z.string().trim().max(1000), z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" ? v || null : null);

export const validarReserva = z.object({
  propiedad_id: id,
  cliente_id: id,
  agente_id: idOpcional.default(null),
  anticipo: z.union([z.string(), z.number()]).transform(v => String(v).trim())
    .refine(v => /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v)),
  vence_en: fecha,
  metodo_anticipo: z.enum(["efectivo", "qr", "transferencia", "deposito"]).default("efectivo"),
  notas: notas.default(null)
});
