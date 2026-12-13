/**
 * Formatea un valor numérico como moneda boliviana.
 * @param {number} v - Valor
 * @param {string} [m="BOB"] - Moneda (BOB o USD)
 * @returns {string} Ej: "1.250,00 BOB"
 */
export function dinero(v, m = "BOB") {
  return Number(v || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + " " + m;
}

/**
 * Formatea con prefijo Bs/$us (usado en módulos originales).
 */
export function dineroLabel(v, moneda = "BOB") {
  return `${moneda === "USD" ? "$us" : "Bs"} ${Number(v || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}
