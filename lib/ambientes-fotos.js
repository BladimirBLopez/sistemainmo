// Ambientes para clasificar las fotos de una propiedad.
export const AMBIENTES = [
  ["fachada", "Fachada", "🏠"],
  ["sala", "Sala", "🛋️"],
  ["comedor", "Comedor", "🍽️"],
  ["cocina", "Cocina", "🍳"],
  ["dormitorio", "Dormitorio", "🛏️"],
  ["bano", "Baño", "🚿"],
  ["patio", "Patio / Jardín", "🌳"],
  ["garaje", "Garaje", "🚗"],
  ["vista", "Vista", "🌄"],
  ["comunes", "Áreas comunes", "🏢"],
  ["plano", "Plano", "📐"],
  ["otros", "Otros", "📷"]
];

export const CLAVES_AMBIENTE = AMBIENTES.map(([k]) => k);

export const nombreAmbiente = k =>
  AMBIENTES.find(([c]) => c === k)?.[1] || "Otros";

// Ambientes recomendados segun el tipo de inmueble.
export function recomendados(tipo) {
  if (["Casa", "Departamento", "Quinta"].includes(tipo))
    return { minimo: 8, claves: ["fachada", "sala", "cocina",
      "dormitorio", "bano"] };
  if (["Local comercial", "Oficina", "Galpon"].includes(tipo))
    return { minimo: 5, claves: ["fachada", "bano"] };
  return { minimo: 4, claves: ["fachada"] };
}
