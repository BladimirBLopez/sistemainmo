// Formatos unicos para todo el sistema (montos, numeros, fechas).
// Montos: "Bs 4.200" o "$us 145.000"; los centavos solo se
// muestran cuando existen ("$us 1.250,50").

const ZONA = "America/La_Paz";

function decimales(valor) {
  return Number.isInteger(Math.round(valor * 100) / 100) ? 0 : 2;
}

export function numero(v, maximo = 2) {
  const valor = Number(v || 0);
  return valor.toLocaleString("es-BO", {
    minimumFractionDigits: Math.min(decimales(valor), maximo),
    maximumFractionDigits: maximo
  });
}

export function simboloMoneda(moneda = "BOB") {
  return moneda === "USD" ? "$us" : "Bs";
}

export function dinero(v, moneda = "BOB") {
  return `${simboloMoneda(moneda)} ${numero(v)}`;
}

const opcionesFecha = { day: "numeric", month: "short", year: "numeric", timeZone: ZONA };

// "14 dic 2026" (acepta Date, texto ISO o "2026-12-14").
export function fecha(v) {
  if (!v) return "—";
  const d = typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
    ? new Date(v + "T12:00:00")
    : new Date(v);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("es-BO", opcionesFecha).replace(/\./g, "");
}

// "14 dic, 10:30"
export function fechaHora(v) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("es-BO", {
        day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hour12: false,
        timeZone: ZONA
      }).replace(/\./g, "");
}

// Enlace de WhatsApp para un celular boliviano (8 digitos).
export function enlaceWhatsapp(telefono, texto) {
  let d = String(telefono || "").replace(/\D/g, "");
  if (d.length === 8) d = "591" + d;
  if (d.length < 11) return null;
  return `https://wa.me/${d}` + (texto ? `?text=${encodeURIComponent(texto)}` : "");
}

// Precio en paginas publicas: sin precio, "Consultar precio".
export function precioPublico(precio, moneda) {
  const valor = precio == null ? NaN : Number(precio);
  return Number.isFinite(valor) ? dinero(valor, moneda) : "Consultar precio";
}

// "1 dormitorio", "3 dormitorios".
export function cantidad(n, uno, varios) {
  const valor = Number(n);
  return `${numero(valor, 0)} ${valor === 1 ? uno : varios}`;
}
