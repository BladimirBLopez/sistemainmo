import Link from "next/link";
import { LuPhone as Phone, LuMessageCircle as MessageCircle } from "react-icons/lu";
import { dinero, enlaceWhatsapp } from "@/lib/formato";
import { EtiquetaEstado, PuntoPrioridad, AvatarAgente, AlertaSeguimiento, franjaLead } from "@/components/leads/UiLead";

const CERRADOS = ["ganado", "perdido", "pausado"];

// Una fila de la lista de interesados (admin y asesor).
// base: "/admin/leads" o "/agente/leads". El asesor no ve el
// nombre del responsable (siempre es el mismo).
export default function FilaLead({ l, base, mostrarAsesor = true }) {
  const whatsapp = enlaceWhatsapp(l.telefono);
  const presupuesto = l.presupuesto_min != null || l.presupuesto_max != null
    ? `${l.presupuesto_min != null ? dinero(l.presupuesto_min, l.moneda) : "—"} a ${l.presupuesto_max != null ? dinero(l.presupuesto_max, l.moneda) : "—"}`
    : null;

  return (
    <article className={`relative border-l-[3px] ${franjaLead(l.estado, l.prioridad)} py-3.5 pl-3.5`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`${base}/${l.id}`} className="font-display text-base font-semibold text-brand-950 after:absolute after:inset-0 hover:underline">
            {l.nombre_contacto}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Phone size={14} aria-hidden="true" /> {l.telefono}
            </span>
            {l.email ? <span>{l.email}</span> : null}
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            {[l.tipo_operacion, l.tipo_inmueble, l.ciudad, l.zona]
              .filter(Boolean).join(", ") || "Sin preferencias registradas"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <EtiquetaEstado estado={l.estado} />
          <PuntoPrioridad prioridad={l.prioridad} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {mostrarAsesor && <AvatarAgente nombre={l.agente_nombre} />}
          <AlertaSeguimiento fecha={CERRADOS.includes(l.estado) ? null : l.proximo_seguimiento_en} />
        </div>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer"
            className="relative z-10 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:border-emerald-300">
            <MessageCircle size={14} aria-hidden="true" /> WhatsApp
          </a>
        )}
      </div>

      <p className="mt-2.5 text-xs text-slate-400">
        Llegó por {l.origen}. {l.actividades} {Number(l.actividades) === 1 ? "actividad" : "actividades"}.
        {presupuesto ? ` Presupuesto: ${presupuesto}.` : ""}
      </p>
    </article>
  );
}
