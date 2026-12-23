// Convierte lo que escribe la persona a un número con punto decimal.
// Acepta: 85,5  85.5  1.200  1,200  1.200,50  1,200.50  1 200  120 m2
export function normalizarNumero(v) {
  let s = String(v ?? "").trim().toLowerCase()
    .replace(/m²|m2|mts?\.?/g, "")
    .replace(/\s+/g, "");
  if (!s) return "";
  const p = s.lastIndexOf("."), c = s.lastIndexOf(",");
  if (p !== -1 && c !== -1) {
    const dec = p > c ? "." : ",";
    const mil = dec === "." ? "," : ".";
    s = s.split(mil).join("").replace(dec, ".");
  } else if (p !== -1 || c !== -1) {
    const sep = p !== -1 ? "." : ",";
    const partes = s.split(sep);
    const ultima = partes[partes.length - 1];
    const esMiles = partes.length > 2 ||
      (ultima.length === 3 && partes[0] !== "0" && partes[0] !== "");
    s = esMiles ? partes.join("") : partes.join(".");
  }
  return s;
}

// Datos de un formulario con los campos numéricos ya normalizados.
export function datosFormulario(formulario) {
  const datos = Object.fromEntries(new FormData(formulario).entries());
  for (const el of formulario.elements) {
    if (el.name && (el.inputMode === "decimal" || el.inputMode === "numeric")) {
      datos[el.name] = normalizarNumero(el.value);
    }
  }
  return datos;
}
