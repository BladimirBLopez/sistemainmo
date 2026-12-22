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

// "14 dic, 10:30" (con año si no es el actual: "3 mar 2025, 10:30")
export function fechaHora(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  const otroAnio = diaBolivia(d).slice(0, 4) !== diaBolivia().slice(0, 4);
  return d.toLocaleString("es-BO", {
    day: "numeric", month: "short", year: otroAnio ? "numeric" : undefined,
    hour: "2-digit", minute: "2-digit", hour12: false,
    timeZone: ZONA
  }).replace(/\./g, "");
}

// "hace 10 min", "hace 3 h", "hace 2 días"
export function hace(v, ahora = Date.now()) {
  const t = v ? new Date(v).getTime() : NaN;
  if (Number.isNaN(t)) return "—";
  const min = Math.max(0, Math.round((ahora - t) / 60000));
  if (min < 1) return "justo ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hace 1 día" : `hace ${d} días`;
}

// Día en Bolivia como "2026-12-22" (hoy si no se da fecha).
export function diaBolivia(v = new Date()) {
  return new Date(v).toLocaleDateString("en-CA", { timeZone: ZONA });
}

// Mes en Bolivia como "2026-12".
export function mesBolivia() {
  return diaBolivia().slice(0, 7);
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

// Cifra corta para ejes de graficos: "850", "12k", "1,2M".
export function compacto(v) {
  const n = Math.abs(Number(v) || 0);
  const signo = Number(v) < 0 ? "-" : "";
  if (n >= 1e6) return signo + numero(n / 1e6, 1) + "M";
  if (n >= 1e3) return signo + numero(n / 1e3, n >= 1e4 ? 0 : 1) + "k";
  return signo + numero(n, 0);
}

// Calendario de un mes "2026-12": huecos (null) hasta el lunes de la
// primera semana y luego los dias 1..n. nombre: "Diciembre 2026".
export function celdasMes(mes) {
  const [anio, numeroMes] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(anio, numeroMes, 0)).getUTCDate();
  const primerDia = (new Date(Date.UTC(anio, numeroMes - 1, 1)).getUTCDay() + 6) % 7;
  const nombre = new Intl.DateTimeFormat("es-BO", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(anio, numeroMes - 1, 1))).replace(/^./, c => c.toUpperCase());
  return {
    nombre,
    celdas: [...Array(primerDia).fill(null), ...Array.from({ length: dias }, (_, i) => i + 1)]
  };
}

// "1 dormitorio", "3 dormitorios".
export function cantidad(n, uno, varios) {
  const valor = Number(n);
  return `${numero(valor, 0)} ${valor === 1 ? uno : varios}`;
}
