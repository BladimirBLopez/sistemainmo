// Etiquetas calculadas de un contacto (ver etiquetas_contacto en
// la base). Compartido entre servidor y navegador.
export const ETIQUETAS_CONTACTO = {
  cliente: ["Cliente", "badge-ok"],
  propietario: ["Propietario", "badge-gold"],
  interesado: ["Interesado", "badge-brand"]
};

export const FILTROS_CONTACTO = [
  ["", "Todos"],
  ["interesado", "Interesados"],
  ["cliente", "Clientes"],
  ["propietario", "Propietarios"],
  ["sin_actividad", "Sin actividad"]
];
