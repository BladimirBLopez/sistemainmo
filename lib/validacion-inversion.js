import { z } from "zod";

const opcional = maximo =>
  z.union([z.string().trim().max(maximo), z.literal(""), z.null(), z.undefined()])
    .transform(v => typeof v === "string" ? v || null : null);

const fechaOpcional = z.union([
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
    const f = new Date(v + "T00:00:00Z");
    return !Number.isNaN(f.getTime()) && f.toISOString().slice(0, 10) === v;
  }, { message: "La fecha no es válida." }),
  z.literal(""), z.null(), z.undefined()
]).transform(v => typeof v === "string" ? v || null : null);

export const validarInversion = z.object({
  proyecto_id: z.string().trim().regex(/^[1-9]\d{0,17}$/, "Elige un proyecto."),
  tipo: z.enum(["participacion", "prestamo", "terreno"]),
  monto: z.string().trim()
    .regex(/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/, "El monto no es válido.")
    .refine(v => Number(v) > 0, { message: "El monto debe ser mayor a 0." }),
  moneda: z.enum(["BOB", "USD"]).default("BOB"),
  porcentaje: z.union([
    z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/, "El porcentaje no es válido."),
    z.literal(""), z.null(), z.undefined()
  ]).transform(v => typeof v === "string" && v ? v : null)
    .refine(v => v === null || (Number(v) > 0 && Number(v) <= 100),
      { message: "El porcentaje debe estar entre 0 y 100." }),
  fecha_contrato: fechaOpcional,
  notas: opcional(2000)
});
