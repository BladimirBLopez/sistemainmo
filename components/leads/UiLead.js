import { LuClock } from "react-icons/lu";
import { dinero, diaBolivia } from "@/lib/formato";
import { Avatar } from "@/components/ui";
const ESTADOS = {
  nuevo: ["Nuevo", "badge-brand"],
  contactado: ["Contactado", "badge-brand"],
  calificado: ["Calificado", "badge-brand"],
  visita_programada: ["Visita programada", "badge-warn"],
  negociacion: ["En negociación", "badge-warn"],
  ganado: ["Ganado", "badge-ok"],
  perdido: ["Perdido", "badge-bad"],
  pausado: ["Pausado", "badge-neutral"]
};

const PRIORIDADES = {
  baja: ["Baja", "bg-slate-400"],
  media: ["Media", "bg-sky-500"],
  alta: ["Alta", "bg-amber-500"],
  urgente: ["Urgente", "bg-red-600"]
};

export function EtiquetaEstado({ estado }) {
  const [texto, clase] = ESTADOS[estado] || [estado, "badge-neutral"];
  return <span className={clase}>{texto}</span>;
}

export function PuntoPrioridad({ prioridad }) {
  const [texto, color] = PRIORIDADES[prioridad] || PRIORIDADES.media;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {texto}
    </span>
  );
}

export function AvatarAgente({ nombre }) {
  if (!nombre) return <span className="badge-warn">Sin asesor</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
      <Avatar nombre={nombre} tam="sm" className="!h-5 !w-5 !text-[9px]" />
      {nombre}
    </span>
  );
}

const ZONA = "America/La_Paz";
const hora = d => new Date(d).toLocaleTimeString("es-BO", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false });

// Proxima accion: texto con reloj; rojo si ya paso, ambar si es hoy.
export function AlertaSeguimiento({ fecha }) {
  if (!fecha) {
    return <span className="text-xs text-slate-400">Sin próxima acción</span>;
  }
  const ahora = new Date();
  const f = new Date(fecha);
  const hoy = diaBolivia(ahora);
  const dias = Math.round((new Date(diaBolivia(f)) - new Date(hoy)) / 86400000);

  let texto, color = "text-slate-600";
  if (f < ahora) {
    const horas = Math.max(1, Math.round((ahora - f) / 3600000));
    texto = horas < 24 ? `Vencido hace ${horas} h` : `Vencido hace ${Math.floor(horas / 24)} d`;
    color = "font-semibold text-red-600";
  } else if (dias === 0) {
    texto = `Hoy ${hora(f)}`;
    color = "font-semibold text-amber-700";
  } else if (dias === 1) {
    texto = `Mañana ${hora(f)}`;
  } else {
    texto = `${diaBolivia(f).slice(8, 10)}/${diaBolivia(f).slice(5, 7)} ${hora(f)}`;
  }
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${color}`}>
      <LuClock size={13} aria-hidden="true" /> {texto}
    </span>
  );
}

// Mismo enlace de WhatsApp de todo el sistema.
export { enlaceWhatsapp as linkWhatsapp } from "@/lib/formato";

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
