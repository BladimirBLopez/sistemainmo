import { z } from "zod";

// Campos que se repiten en las validaciones de los formularios.

// Texto opcional: "" o nada se guarda como null.
export const opcional = maximo =>
  z.union([z.string().trim().max(maximo), z.null(), z.undefined()])
    .transform(v => typeof v === "string" ? v || null : null);

// Id de la base (texto con números).
export const id = z.string().trim().regex(/^[1-9]\d{0,17}$/);

export const idOpcional = z.union([id, z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" && v ? v : null);

// Fecha "2026-12-23" que existe de verdad (no 31 de febrero).
export const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const f = new Date(v + "T00:00:00Z");
  return !Number.isNaN(f.getTime()) && f.toISOString().slice(0, 10) === v;
}, { message: "La fecha no es válida." });

export const fechaOpcional = z.union([fecha, z.literal(""), z.null(), z.undefined()])
  .transform(v => typeof v === "string" ? v || null : null);

// Origen de la visita (enlaces de campañas: ?utm_source=...).
export const utmOpcional = z.object({
  utm_source: z.string().trim().max(100).optional(),
  utm_medium: z.string().trim().max(100).optional(),
  utm_campaign: z.string().trim().max(100).optional(),
  utm_content: z.string().trim().max(100).optional(),
  utm_term: z.string().trim().max(100).optional()
}).optional();
