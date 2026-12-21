// Opciones compartidas entre el formulario /publicar
// (navegador) y la validacion del servidor.

export const DEPARTAMENTOS = [
  "Santa Cruz", "La Paz", "Cochabamba", "Chuquisaca", "Tarija",
  "Oruro", "Potosí", "Beni", "Pando"
];

export const NOMBRES_OPERACION = {
  venta: "venta",
  alquiler: "alquiler",
  anticretico: "anticrético"
};

// Lo que ve el dueno segun el estado de su propiedad:
// [texto, clase de etiqueta].
export function estadoParaPropietario(publicacion, comercial) {
  if (comercial === "vendida") return ["Vendida", "badge-ok"];
  if (comercial === "alquilada") return ["Alquilada", "badge-ok"];
  if (comercial === "anticretada") return ["En anticrético", "badge-ok"];
  if (comercial === "reservada") return ["Reservada", "badge-neutral"];
  if (comercial === "retirada") return ["Retirada", "badge-neutral"];
  if (publicacion === "publicada") return ["Publicada", "badge-ok"];
  if (publicacion === "oculta") return ["Pausada", "badge-neutral"];
  return ["En revisión", "badge-warn"];
}
