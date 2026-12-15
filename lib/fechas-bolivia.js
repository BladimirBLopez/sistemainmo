export const ZONA_BO = "America/La_Paz";

// 15/12/2026, 6:57 p. m.  (siempre en hora de Bolivia)
export function fechaHora(valor) {
  if (!valor) return null;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: ZONA_BO
  });
}

// "hace 10 min", "hace 3 h", "hace 2 días"
export function hace(valor, ahora = Date.now()) {
  if (!valor) return null;
  const t = new Date(valor).getTime();
  if (Number.isNaN(t)) return null;
  const min = Math.round((ahora - t) / 60000);
  if (min < 1) return "justo ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "hace 1 día" : `hace ${d} días`;
}
