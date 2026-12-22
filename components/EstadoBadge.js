const ESTILOS = {
  disponible: "badge-ok",
  reservado: "badge-warn",
  reservada: "badge-warn",
  "en negociacion": "badge-warn",
  vendido: "badge-neutral",
  vendida: "badge-neutral",
  alquilado: "badge-neutral",
  alquilada: "badge-neutral",
  retirada: "badge-neutral",
  anticretado: "badge-neutral"
};

function normalizar(valor) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function EstadoBadge({ estado }) {
  const texto = String(estado || "").trim();
  if (!texto) {
    return <span className="badge-neutral">Sin estado</span>;
  }
  const clase = ESTILOS[normalizar(texto)] || "badge-brand";
  return <span className={`${clase} capitalize`}>{texto}</span>;
}
