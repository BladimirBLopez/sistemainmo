import Link from "next/link";
import { LuMessageCircle } from "react-icons/lu";
import { enlaceWhatsapp } from "@/lib/formato";
import { Avatar } from "@/components/ui";
import {
  EtiquetaEstado, PuntoPrioridad, AvatarAgente, AlertaSeguimiento, resumenBusqueda
} from "@/components/leads/UiLead";

const CERRADOS = ["ganado", "perdido", "pausado"];

// Una fila de la lista de interesados (admin y asesor): primero quien
// y en que etapa, luego que busca y al final lo que hay que hacer.
// La prioridad solo se muestra si es alta o urgente (menos ruido).
// base: "/admin/leads" o "/agente/leads".
export default function FilaLead({ l, base, mostrarAsesor = true }) {
  const whatsapp = enlaceWhatsapp(l.telefono, `Hola ${String(l.nombre_contacto).split(" ")[0]}, `);
  const busca = resumenBusqueda(l);
  const importante = l.prioridad === "alta" || l.prioridad === "urgente";

  return (
    <article className="relative flex items-start gap-3 px-1 py-3.5">
      <Avatar nombre={l.nombre_contacto} />

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <Link href={`${base}/${l.id}`} className="min-w-0 truncate font-semibold text-slate-900 after:absolute after:inset-0 hover:underline">
            {l.nombre_contacto}
          </Link>
          <EtiquetaEstado estado={l.estado} />
        </div>

        <p className={`line-clamp-2 text-sm ${busca ? "text-slate-600" : "text-slate-400"}`}>
          {busca || "Aún no sabemos qué busca"}
        </p>

        <div className="flex items-end justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <AlertaSeguimiento fecha={CERRADOS.includes(l.estado) ? null : l.proximo_seguimiento_en} />
            {importante && <PuntoPrioridad prioridad={l.prioridad} />}
            {mostrarAsesor && <AvatarAgente nombre={l.agente_nombre} />}
          </div>
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp a ${l.nombre_contacto}`}
              className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700">
              <LuMessageCircle size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
