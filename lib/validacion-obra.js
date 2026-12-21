import { z } from "zod";

const id = z.union([z.string(), z.number()])
  .transform(String)
  .refine(v => /^[1-9]\d{0,18}$/.test(v));

// .nullish(): el campo puede faltar, venir vacio o en null.
const idOpcional = z.union([id, z.literal("")]).nullish()
  .transform(v => v || null);

const texto = maximo => z.string().trim().max(maximo).nullish()
  .transform(v => v || null);

export const validarGasto = z.object({
  proyecto_id: id,
  etapa_id: idOpcional,
  proveedor_id: idOpcional,
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoria: z.enum(["materiales", "mano_de_obra", "subcontrato", "equipo", "permisos", "otros"]),
  concepto: z.string().trim().min(2).max(250),
  monto: z.coerce.number().positive().max(1e12),
  moneda: z.enum(["BOB", "USD"]),
  comprobante_url: texto(500)
});

export const validarProveedor = z.object({
  id: idOpcional,
  nombre: z.string().trim().min(2).max(150),
  tipo: z.enum(["proveedor", "contratista", "ambos"]).default("proveedor"),
  telefono: texto(25),
  email: z.union([z.string().trim().email().max(180), z.literal("")]).nullish()
    .transform(v => v || null),
  nit: texto(30),
  notas: texto(1000),
  estado: z.enum(["activo", "inactivo"]).default("activo")
});

export const validarId = z.object({ id });
