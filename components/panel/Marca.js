import { LuHouse } from "react-icons/lu";
import { EMPRESA } from "@/lib/empresa";

// Logo con el nombre del espacio (Administración, Asesor, Cliente...).
// soloIcono: solo el cuadro con la casa (menu lateral plegado).
export default function Marca({ etiqueta, soloIcono = false }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30">
        <LuHouse size={18} aria-hidden="true" />
      </span>
      {soloIcono ? (
        <span className="sr-only">{EMPRESA.nombre} · {etiqueta}</span>
      ) : (
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-display text-[15px] font-semibold text-slate-900">{EMPRESA.nombre}</span>
          <span className="block truncate text-xs text-slate-500">{etiqueta}</span>
        </span>
      )}
    </span>
  );
}
