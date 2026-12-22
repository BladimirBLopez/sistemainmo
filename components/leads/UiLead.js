import { dinero } from "@/lib/formato";
const ESTADOS = {
  nuevo: ["Nuevo", "bg-blue-50 text-blue-700 ring-blue-200"],
  contactado: ["Contactado", "bg-sky-50 text-sky-700 ring-sky-200"],
  calificado: ["Calificado", "bg-brand-50 text-brand-700 ring-brand-200"],
  visita_programada: ["Visita programada", "bg-gold-50 text-gold-700 ring-gold-200"],
  negociacion: ["En negociación", "bg-amber-50 text-amber-700 ring-amber-200"],
  ganado: ["Ganado", "bg-emerald-50 text-emerald-700 ring-emerald-200"],
  perdido: ["Perdido", "bg-red-50 text-red-700 ring-red-200"],
  pausado: ["Pausado", "bg-slate-100 text-slate-600 ring-slate-200"]
};

const PRIORIDADES = {
  baja: ["Baja", "bg-slate-400"],
  media: ["Media", "bg-sky-500"],
  alta: ["Alta", "bg-amber-500"],
  urgente: ["Urgente", "bg-red-600"]
};

export function EtiquetaEstado({ estado }) {
  const [texto, color] = ESTADOS[estado] || [estado, "bg-slate-100 text-slate-600 ring-slate-200"];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color}`}>
      {texto}
    </span>
  );
}

export function PuntoPrioridad({ prioridad }) {
  const [texto, color] = PRIORIDADES[prioridad] || PRIORIDADES.media;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
      {texto}
    </span>
  );
}

export function AvatarAgente({ nombre }) {
  if (!nombre) {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
        Sin asesor
      </span>
    );
  }
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2)
    .map(x => x[0]?.toUpperCase() || "").join("");
  return (
    <span className="inline-flex items-center gap-2 text-xs text-slate-700">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800 text-[11px] font-bold text-white">
        {iniciales}
      </span>
      {nombre}
    </span>
  );
}

const ZONA = "America/La_Paz";
const dia = d => new Date(d).toLocaleDateString("en-CA", { timeZone: ZONA });
const hora = d => new Date(d).toLocaleTimeString("es-BO", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false });

export function AlertaSeguimiento({ fecha }) {
  if (!fecha) {
    return <span className="text-xs text-slate-400">Sin próxima acción</span>;
  }
  const ahora = new Date();
  const f = new Date(fecha);
  const hoy = dia(ahora);
  const dias = Math.round((new Date(dia(f)) - new Date(hoy)) / 86400000);

  let texto, color;
  if (f < ahora) {
    const horas = Math.max(1, Math.round((ahora - f) / 3600000));
    texto = horas < 24 ? `Vencido hace ${horas} h` : `Vencido hace ${Math.floor(horas / 24)} d`;
    color = "bg-red-50 text-red-700 ring-red-200";
  } else if (dias === 0) {
    texto = `Hoy ${hora(f)}`;
    color = "bg-amber-50 text-amber-700 ring-amber-200";
  } else if (dias === 1) {
    texto = `Mañana ${hora(f)}`;
    color = "bg-emerald-50 text-emerald-700 ring-emerald-200";
  } else {
    texto = `${dia(f).slice(8, 10)}/${dia(f).slice(5, 7)} ${hora(f)}`;
    color = "bg-emerald-50 text-emerald-700 ring-emerald-200";
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color}`}>
      {texto}
    </span>
  );
}

// Mismo enlace de WhatsApp de todo el sistema.
export { enlaceWhatsapp as linkWhatsapp } from "@/lib/formato";

export function franjaLead(estado, prioridad) {
  if (prioridad === "urgente") return "border-l-red-500";
  if (prioridad === "alta") return "border-l-amber-500";
  const m = {
    nuevo: "border-l-blue-400",
    contactado: "border-l-sky-400",
    calificado: "border-l-brand-400",
    visita_programada: "border-l-gold-500",
    negociacion: "border-l-amber-400",
    ganado: "border-l-emerald-500",
    perdido: "border-l-red-300",
    pausado: "border-l-slate-300"
  };
  return m[estado] || "border-l-slate-300";
}

const OPERACION_BUSCA = { venta: "Comprar", alquiler: "Alquilar", anticretico: "Anticrético" };

// "Comprar · Departamento · Equipetrol, Santa Cruz · hasta $us 150.000"
export function resumenBusqueda(l) {
  const zona = l.zona && String(l.zona).toLowerCase() !== "cualquiera" ? l.zona : null;
  const lugar = [zona, l.ciudad || l.departamento].filter(Boolean).join(", ");
  const tipo = l.tipo_inmueble ? l.tipo_inmueble[0].toUpperCase() + l.tipo_inmueble.slice(1) : null;
  const m = v => dinero(v, l.moneda);
  const pres = l.presupuesto_min != null && l.presupuesto_max != null ? `${m(l.presupuesto_min)} a ${m(l.presupuesto_max)}`
    : l.presupuesto_max != null ? `hasta ${m(l.presupuesto_max)}`
    : l.presupuesto_min != null ? `desde ${m(l.presupuesto_min)}` : null;
  return [OPERACION_BUSCA[l.tipo_operacion] || null, tipo, lugar, pres].filter(Boolean).join(" · ");
}
