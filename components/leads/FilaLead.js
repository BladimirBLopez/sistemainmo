import Link from "next/link";
import { LuMessageCircle } from "react-icons/lu";
import { enlaceWhatsapp } from "@/lib/formato";
import { Avatar } from "@/components/ui";
import {
  EtiquetaEstado, PuntoPrioridad, AvatarAgente, AlertaSeguimiento, resumenBusqueda
} from "@/components/leads/UiLead";

const CERRADOS = ["ganado", "perdido", "pausado"];

// Una fila de la lista de interesados (admin y asesor), compacta:
// nombre y etapa; que busca (una linea); y abajo lo que hay que hacer,
// la prioridad (solo alta o urgente), el asesor y el WhatsApp.
// base: "/admin/leads" o "/agente/leads".
export default function FilaLead({ l, base, mostrarAsesor = true }) {
  const whatsapp = enlaceWhatsapp(l.telefono, `Hola ${String(l.nombre_contacto).split(" ")[0]}, `);
  const busca = resumenBusqueda(l);
  const importante = l.prioridad === "alta" || l.prioridad === "urgente";

  return (
    <article className="relative -mx-2 flex items-start gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50">
      <Avatar nombre={l.nombre_contacto} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <Link href={`${base}/${l.id}`} className="min-w-0 truncate font-semibold text-slate-900 after:absolute after:inset-0">
            {l.nombre_contacto}
          </Link>
          <EtiquetaEstado estado={l.estado} />
        </div>

        <p className={`mt-0.5 truncate text-[13px] ${busca ? "text-slate-600" : "text-slate-400"}`}>
          {busca || "Aún no sabemos qué busca"}
        </p>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <AlertaSeguimiento fecha={CERRADOS.includes(l.estado) ? null : l.proximo_seguimiento_en} />
            {importante && <PuntoPrioridad prioridad={l.prioridad} />}
            {mostrarAsesor && <AvatarAgente nombre={l.agente_nombre} />}
          </div>
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${l.nombre_contacto}`}
              className="relative z-10 -my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100">
              <LuMessageCircle size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
