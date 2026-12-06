import { z } from "zod";
import {
  CAMPOS_POR_TIPO,
  OPERACIONES,
  TIPOS
} from "@/lib/tipos-propiedad";

const entero = z.union([
  z.string().regex(/^(0|[1-9]\d{0,3})$/),
  z.literal(""),
  z.null(),
  z.undefined()
]).transform(v => v == null || v === "" ? null : Number(v));

const superficie = z.union([
  z.string().regex(/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/),
  z.literal(""),
  z.null(),
  z.undefined()
]).transform(v => v == null || v === "" ? null : v);

const textoOpcional = (maximo) =>
  z.union([
    z.string().max(maximo),
    z.null(),
    z.undefined()
  ]).transform(v =>
    typeof v === "string" ? v.trim() || null : null
  );

const coordenada = (minimo, maximo) =>
  z.union([
    z.string().regex(/^-?\d{1,3}(\.\d{1,10})?$/),
    z.literal(""),
    z.null(),
    z.undefined()
  ])
  .transform(v =>
    v == null || v === "" ? null : Number(v)
  )
  .refine(v =>
    v === null ||
    (Number.isFinite(v) && v >= minimo && v <= maximo)
  );

const proyectoOpcional = z.union([
  z.string().regex(/^[1-9]\d{0,17}$/),
  z.literal(""),
  z.null(),
  z.undefined()
]).transform(v => typeof v === "string" ? v || null : null);

export const validarPropiedad = z.object({
  tipo_operacion: z.enum(["venta", "alquiler", "anticretico"]),
  moneda: z.enum(["BOB", "USD"]),
  precio: z.string()
    .regex(/^\d{1,12}(\.\d{1,2})?$/)
    .refine(v => Number(v) > 0),
  dormitorios: entero,
  banos: entero,
  parqueos: entero,
  superficie_terreno_m2: superficie,
  superficie_construida_m2: superficie,
  geo_place_id: textoOpcional(200),
  latitud: coordenada(-90, 90),
  longitud: coordenada(-180, 180),
  proyecto_id: proyectoOpcional
});

export const validarEdicionPropiedad = z.object({
  titulo: z.string().trim().min(1).max(150),
  tipo: z.enum([
    "Casa", "Departamento", "Terreno",
    "Local comercial", "Oficina", "Galpon",
    "Quinta", "Otro"
  ]),
  descripcion: textoOpcional(4000),
  departamento: textoOpcional(80),
  ciudad: textoOpcional(100),
  zona: textoOpcional(120),
  direccion_privada: textoOpcional(300),

  estado_publicacion: z.enum([
    "borrador", "pendiente", "publicada", "oculta"
  ]),

  estado_comercial: z.enum([
    "disponible", "reservada", "vendida",
    "alquilada", "anticretada", "retirada"
  ]),

  ...validarPropiedad.shape
});



// =====================================================
// VALIDACIÓN DINÁMICA POR TIPO DE INMUEBLE
// =====================================================

const numeroDinamico = (def = {}) => {
  const decimales = Number.isInteger(def.decimales)
    ? def.decimales
    : 0;

  const decimalRegex = decimales > 0
    ? `(?:\\.\\d{1,${decimales}})?`
    : "";

  const patron = new RegExp(
    `^-?(?:0|[1-9]\\d*)${decimalRegex}$`
  );

  return z.union([
    z.string().trim().regex(patron),
    z.number().finite(),
    z.literal(""),
    z.null(),
    z.undefined()
  ])
  .transform(v =>
    v == null || v === "" ? null : Number(v)
  )
  .refine(v => {
    if (v === null) return true;

    if (
      !Number.isFinite(v) ||
      v < (def.min ?? 0) ||
      v > (def.max ?? 9999999)
    ) return false;

    if (decimales === 0) {
      return Number.isInteger(v);
    }

    const escala = 10 ** decimales;

    return Math.abs(
      v * escala - Math.round(v * escala)
    ) < 1e-7;

  }, {
    message: "Número fuera de rango o con demasiados decimales."
  });
};

const textoDinamico = (def = {}) =>
  z.union([
    z.string().max(def.maxLength ?? 120),
    z.null(),
    z.undefined()
  ]).transform(v =>
    typeof v === "string" ? v.trim() || null : null
  );

const booleanoOpcional = z.union([
  z.boolean(),
  z.enum(["true", "false", "si", "sí", "no"]),
  z.literal(""),
  z.null(),
  z.undefined()
]).transform(v => {
  if (v == null || v === "") return null;
  if (typeof v === "boolean") return v;

  return ["true", "si", "sí"].includes(v);
});

const esquemaCampoDinamico = def => {
  switch (def.tipo) {
    case "numero":
      return numeroDinamico(def);

    case "texto":
      return textoDinamico(def);

    case "si_no":
      return booleanoOpcional;

    case "lista": {
      const opciones = z.enum(def.opciones);

      if (def.multiple) {
        return z.union([
          z.array(opciones).max(def.opciones.length),
          z.literal(""),
          z.null(),
          z.undefined()
        ])
        .transform(v =>
          v == null || v === "" ? [] : v
        )
        .superRefine((valores, ctx) => {
          if (new Set(valores).size !== valores.length) {
            ctx.addIssue({
              code: "custom",
              message: "No se permiten opciones repetidas."
            });
          }
        });
      }

      return z.union([
        opciones,
        z.literal(""),
        z.null(),
        z.undefined()
      ]).transform(v =>
        v == null || v === "" ? null : v
      );
    }

    default:
      return z.never();
  }
};


// Esquema estricto: rechaza campos de otros tipos.
export const esquemaDetallePorTipo = tipo => {
  if (!TIPOS.includes(tipo)) {
    return z.never();
  }

  const campos = (CAMPOS_POR_TIPO[tipo] || [])
    .filter(def => !def.columna);

  const shape = Object.fromEntries(
    campos.map(def => [
      def.key,
      esquemaCampoDinamico(def)
    ])
  );

  return z.object(shape).strict();
};


// =====================================================
// VALIDACIÓN DE OPERACIONES COMERCIALES
// =====================================================

const booleanoRequerido = z.union([
  z.boolean(),
  z.enum(["true", "false"])
]).transform(v =>
  typeof v === "boolean" ? v : v === "true"
);

const esquemaCondicionesOperacion = operacion => {
  const shape = Object.fromEntries(
    operacion.condiciones.map(def => [
      def.key,
      esquemaCampoDinamico(def)
    ])
  );

  return z.object(shape).strict();
};

const esquemasOperacion = OPERACIONES.map(operacion =>
  z.object({
    tipo_operacion: z.literal(operacion.value),

    precio: numeroDinamico({
      min: 0.01,
      max: 999999999999,
      decimales: 2
    }).refine(valor => valor !== null, {
      message: "El precio es obligatorio."
    }),

    moneda: z.enum(["BOB", "USD"]),

    es_principal: booleanoRequerido,

    activa: booleanoRequerido
      .optional()
      .default(true),

    condiciones: esquemaCondicionesOperacion(operacion)
      .optional()
      .default({})
  }).strict()
);

export const esquemaOperacion = z.discriminatedUnion(
  "tipo_operacion",
  esquemasOperacion
);


// Exactamente una principal y ninguna operación repetida.
export const validarOperaciones = z.array(esquemaOperacion)
  .min(1)
  .max(3)
  .superRefine((operaciones, ctx) => {
    const tipos = new Set();
    let principales = 0;

    operaciones.forEach((operacion, index) => {
      if (tipos.has(operacion.tipo_operacion)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "tipo_operacion"],
          message: "Operación repetida."
        });
      }

      tipos.add(operacion.tipo_operacion);

      if (operacion.es_principal) {
        principales++;

        if (!operacion.activa) {
          ctx.addIssue({
            code: "custom",
            path: [index, "activa"],
            message: "La operación principal debe estar activa."
          });
        }
      }
    });

    if (principales !== 1) {
      ctx.addIssue({
        code: "custom",
        path: [],
        message: "Debe existir exactamente una operación principal."
      });
    }
  });


// Esquema completo de los datos nuevos.
// Completa con null las claves que el formulario no envio
// (campos que el usuario dejo sin tocar), para el esquema estricto.
export function completarDatosDinamicos(tipo, entrada) {
  if (!entrada || typeof entrada !== "object") return entrada;

  const rellenar = (defs, origen) => {
    const base =
      origen && typeof origen === "object" && !Array.isArray(origen)
        ? origen
        : {};
    const salida = { ...base };

    for (const def of defs) {
      if (!(def.key in salida)) salida[def.key] = null;
    }

    return salida;
  };

  const defsDetalle = (CAMPOS_POR_TIPO[tipo] || [])
    .filter(def => !def.columna);

  return {
    ...entrada,
    operaciones: Array.isArray(entrada.operaciones)
      ? entrada.operaciones.map(op => {
          const def = OPERACIONES.find(
            item => item.value === op?.tipo_operacion
          );

          if (!def || !op || typeof op !== "object") return op;

          return {
            ...op,
            condiciones: rellenar(def.condiciones, op.condiciones)
          };
        })
      : entrada.operaciones,
    detalle: rellenar(defsDetalle, entrada.detalle)
  };
}

export const esquemaDatosDinamicos = tipo =>
  z.object({
    operaciones: validarOperaciones,
    detalle: esquemaDetallePorTipo(tipo)
  }).strict();
