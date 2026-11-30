import { z } from "zod";

const id = z.string().trim().regex(/^[1-9]\d{0,17}$/);
const idOpcional = z.union([id, z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" && v ? v : null);
const notas = z.union([z.string().trim().max(1000), z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" ? v || null : null);
const fechaRequerida = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const f = new Date(v + "T00:00:00Z");
  return !Number.isNaN(f.getTime()) && f.toISOString().slice(0, 10) === v;
}, { message: "La fecha no es válida." });

export const validarReserva = z.object({
  propiedad_id: id,
  cliente_id: id,
  agente_id: idOpcional.default(null),
  anticipo: z.union([z.string(), z.number()]).transform(v => String(v).trim())
    .refine(v => /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v)),
  vence_en: fechaRequerida,
  metodo_anticipo: z.enum(["efectivo", "qr", "transferencia", "deposito"]).default("efectivo"),
  notas: notas.default(null)
});
