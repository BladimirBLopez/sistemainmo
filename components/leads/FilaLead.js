import Link from "next/link";
import { LuMessageCircle as MessageCircle } from "react-icons/lu";
import { enlaceWhatsapp } from "@/lib/formato";
import {
  EtiquetaEstado, PuntoPrioridad, AvatarAgente, AlertaSeguimiento, franjaLead, resumenBusqueda
} from "@/components/leads/UiLead";

const CERRADOS = ["ganado", "perdido", "pausado"];

// Una fila de la lista de interesados (admin y asesor), en tres
// lineas: quien y en que etapa / que busca / quien lo atiende y
// cuando es la proxima accion. base: "/admin/leads" o "/agente/leads".
export default function FilaLead({ l, base, mostrarAsesor = true }) {
  const whatsapp = enlaceWhatsapp(l.telefono, `Hola ${String(l.nombre_contacto).split(" ")[0]}, `);
  const busca = resumenBusqueda(l);

  return (
    <article className={`relative flex gap-3 border-l-[3px] ${franjaLead(l.estado, l.prioridad)} py-3.5 pl-3.5 pr-1`}>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-3">
          <Link href={`${base}/${l.id}`} className="min-w-0 truncate font-semibold text-brand-950 after:absolute after:inset-0 hover:underline">
            {l.nombre_contacto}
          </Link>
          <EtiquetaEstado estado={l.estado} />
        </div>

        <p className={`line-clamp-2 text-sm ${busca ? "text-slate-700" : "text-slate-400"}`}>
          {busca || "Aún no sabemos qué busca"}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
          <PuntoPrioridad prioridad={l.prioridad} />
          {mostrarAsesor && <AvatarAgente nombre={l.agente_nombre} />}
          <AlertaSeguimiento fecha={CERRADOS.includes(l.estado) ? null : l.proximo_seguimiento_en} />
          <span>{l.telefono}</span>
        </div>
      </div>

      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${l.nombre_contacto}`}
          className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400">
          <MessageCircle size={18} aria-hidden="true" />
        </a>
      )}
    </article>
  );
}
