import { z } from "zod";
import { opcional, fechaOpcional } from "@/lib/zod-campos";

export const validarProyecto = z.object({
  nombre: z.string().trim().min(3).max(160),
  descripcion: opcional(4000),
  tipo: z.enum(["residencial", "comercial", "lotizacion", "otro"]).default("residencial"),
  departamento: opcional(80),
  ciudad: opcional(100),
  zona: opcional(120),
  direccion: opcional(250),
  estado: z.enum(["planificacion", "en_obra", "pausado", "terminado", "cancelado"]).default("planificacion"),
  avance_porcentaje: z.union([z.string(), z.number()])
    .transform(v => Number(v))
    .refine(v => Number.isInteger(v) && v >= 0 && v <= 100),
  presupuesto: z.string().trim().regex(/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/),
  moneda: z.enum(["BOB", "USD"]).default("BOB"),
  avance_modo: z.enum(["auto", "manual"]).default("manual"),
  fecha_inicio: fechaOpcional,
  fecha_fin_estimada: fechaOpcional,
  fecha_fin_real: fechaOpcional
}).superRefine((d, ctx) => {
  if (d.fecha_inicio && d.fecha_fin_estimada && d.fecha_fin_estimada < d.fecha_inicio) {
    ctx.addIssue({ code: "custom", path: ["fecha_fin_estimada"],
      message: "La fecha final no puede ser anterior a la inicial." });
  }
});
