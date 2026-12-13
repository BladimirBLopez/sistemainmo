import { z } from "zod";

const opcional = maximo =>
  z.union([z.string().trim().max(maximo), z.literal(""), z.null(), z.undefined()])
    .transform(v => typeof v === "string" ? v || null : null);

export const validarInversionista = z.object({
  nombre: z.string().trim().min(3, "El nombre es muy corto.").max(160),
  documento: opcional(40),
  telefono: opcional(30),
  email: opcional(160),
  notas: opcional(2000),
  estado: z.enum(["activo", "inactivo"]).default("activo")
}).superRefine((d, ctx) => {
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
    ctx.addIssue({ code: "custom", path: ["email"], message: "El correo no es válido." });
  }
});
