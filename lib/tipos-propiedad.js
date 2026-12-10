/**
 * BOLIVIA MARKET
 * Catálogo central de tipos de inmuebles y operaciones.
 * Los valores almacenados conservan sus nombres originales.
 */

const campo = (key, label, tipo, extra = {}) => ({
  key,
  label,
  tipo,
  obligatorio: false,
  ...extra
});

const numero = (key, label, extra = {}) =>
  campo(key, label, "numero", {
    min: 0,
    max: 9999999,
    decimales: 0,
    ...extra
  });

const superficie = (key, label, extra = {}) =>
  numero(key, label, {
    max: 9999999,
    decimales: 2,
    unidad: "m²",
    columna: true,
    ...extra
  });

const texto = (key, label, extra = {}) =>
  campo(key, label, "texto", {
    maxLength: 120,
    ...extra
  });

const siNo = (key, label) =>
  campo(key, label, "si_no");

const lista = (key, label, opciones, extra = {}) =>
  campo(key, label, "lista", {
    opciones,
    multiple: false,
    ...extra
  });

// Valores exactos admitidos por el sistema.
export const TIPOS = [
  "Casa",
  "Departamento",
  "Terreno",
  "Local comercial",
  "Oficina",
  "Galpon",
  "Quinta",
  "Otro"
];

// Columnas existentes que se conservan en propiedades.
export const COLUMNAS_PLANAS = [
  "dormitorios",
  "banos",
  "parqueos",
  "superficie_terreno_m2",
  "superficie_construida_m2"
];

// Operaciones comerciales disponibles.
export const OPERACIONES = [
  {
    value: "venta",
    label: "Venta",
    condiciones: [
      texto("forma_pago", "Forma de pago", { maxLength: 200 }),
      texto("notas", "Notas", { maxLength: 1000 })
    ]
  },
  {
    value: "alquiler",
    label: "Alquiler",
    condiciones: [
      numero("garantia_meses", "Garantía (meses)", {
        max: 9999
      }),
      numero("plazo_meses", "Plazo (meses)", {
        min: 1,
        max: 9999
      }),
      siNo("mantenimiento_incluido", "Mantenimiento incluido"),
      texto("notas", "Notas", { maxLength: 1000 })
    ]
  },
  {
    value: "anticretico",
    label: "Anticrético",
    condiciones: [
      numero("monto_anticretico", "Monto anticrético", {
        min: 0.01,
        max: 999999999,
        decimales: 2
      }),
      numero("plazo_meses", "Plazo (meses)", {
        min: 1,
        max: 9999
      }),
      texto("notas", "Notas", { maxLength: 1000 })
    ]
  }
];

// Características específicas por tipo de inmueble.
export const CAMPOS_POR_TIPO = {

  "Casa": [
    superficie("superficie_terreno_m2", "Superficie de terreno"),
    superficie("superficie_construida_m2", "Superficie construida"),
    numero("plantas", "Número de plantas", { min: 1, max: 999 }),
    numero("dormitorios", "Dormitorios", { max: 9999, columna: true }),
    numero("banos", "Baños", { max: 9999, columna: true }),
    siNo("patio", "Patio"),
    siNo("jardin", "Jardín"),
    siNo("garaje", "Garaje"),
    numero("parqueos", "Cantidad de parqueos", {
      max: 9999,
      columna: true
    })
  ],

  "Departamento": [
    superficie("superficie_construida_m2", "Superficie privada"),
    numero("piso", "Piso", { min: -10, max: 999 }),
    texto("torre", "Torre", { maxLength: 80 }),
    numero("dormitorios", "Dormitorios", { max: 9999, columna: true }),
    numero("banos", "Baños", { max: 9999, columna: true }),
    siNo("balcon", "Balcón"),
    siNo("ascensor", "Ascensor"),
    numero("parqueos", "Parqueos", { max: 9999, columna: true }),
    numero("expensas", "Expensas", {
      max: 999999999,
      decimales: 2,
      nota: "FALTA: confirmar moneda y periodicidad."
    })
  ],

  "Terreno": [
    superficie("superficie_terreno_m2", "Superficie"),
    numero("frente_m", "Frente", {
      max: 999999,
      decimales: 2,
      unidad: "m"
    }),
    numero("fondo_m", "Fondo", {
      max: 999999,
      decimales: 2,
      unidad: "m"
    }),
    lista("topografia", "Topografía", [
      "plana",
      "inclinada",
      "irregular"
    ]),
    texto("uso_suelo", "Uso de suelo", { maxLength: 200 }),
    lista("servicios", "Servicios disponibles", [
      "agua",
      "electricidad",
      "alcantarillado",
      "gas",
      "internet"
    ], {
      multiple: true,
      nota: "FALTA: confirmar catálogo de servicios."
    })
  ],

  "Local comercial": [
    superficie("superficie_construida_m2", "Superficie"),
    numero("ambientes", "Ambientes", { max: 9999 }),
    numero("banos", "Baños", { max: 9999, columna: true }),
    numero("frente_comercial_m", "Frente comercial", {
      max: 999999,
      decimales: 2,
      unidad: "m"
    }),
    siNo("estacionamiento", "Estacionamiento"),
    numero("parqueos", "Parqueos", { max: 9999, columna: true })
  ],

  "Oficina": [
    superficie("superficie_construida_m2", "Superficie"),
    numero("ambientes", "Ambientes", { max: 9999 }),
    numero("banos", "Baños", { max: 9999, columna: true }),
    numero("frente_comercial_m", "Frente comercial", {
      max: 999999,
      decimales: 2,
      unidad: "m"
    }),
    siNo("estacionamiento", "Estacionamiento"),
    numero("parqueos", "Parqueos", { max: 9999, columna: true })
  ],

  "Galpon": [
    superficie("superficie_terreno_m2", "Superficie de terreno"),
    superficie("superficie_construida_m2", "Superficie construida"),
    numero("altura_libre_m", "Altura libre", {
      max: 999,
      decimales: 2,
      unidad: "m"
    }),
    numero("ambientes", "Ambientes", { max: 9999 }),
    numero("banos", "Baños", { max: 9999, columna: true }),
    numero("parqueos", "Parqueos", { max: 9999, columna: true }),
    siNo("acceso_camiones", "Acceso para camiones"),
    siNo("energia_trifasica", "Energía trifásica"),
    siNo("patio_maniobras", "Patio de maniobras")
  ],

  "Quinta": [],
  "Otro": []
};

// Rangos de los selectores [desde, hasta] por tipo de inmueble.
// FALTA: confirmar estos rangos con el dueño.
export const RANGOS_COLUMNAS = {
  "Casa": {
    dormitorios: [1, 8],
    banos: [1, 8],
    parqueos: [0, 6]
  },
  "Departamento": {
    dormitorios: [0, 5],
    banos: [1, 4],
    parqueos: [0, 3]
  },
  "Local comercial": {
    banos: [0, 4],
    parqueos: [0, 5]
  },
  "Oficina": {
    banos: [0, 4],
    parqueos: [0, 5]
  },
  "Galpon": {
    banos: [0, 6],
    parqueos: [0, 10]
  }
};

// Aspectos pendientes de confirmación comercial.
export const FALTAS_POR_TIPO = {
  "Galpon": "FALTA: confirmar características específicas.",
  "Departamento": "FALTA: confirmar moneda y periodicidad de expensas.",
  "Terreno": "FALTA: confirmar catálogo de servicios."
};
