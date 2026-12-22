import { FiHome } from "react-icons/fi";

// Logo con el nombre del espacio (Administración, Asesor, Cliente...).
// oscuro: sobre el encabezado azul.
export default function Marca({ etiqueta, oscuro = false }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gold-400 ${oscuro ? "bg-white/10" : "bg-brand-950"}`}>
        <FiHome size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className={`block truncate font-display text-[15px] font-bold ${oscuro ? "text-white" : "text-brand-950"}`}>Bolivia Market</span>
        <span className={`block truncate text-xs ${oscuro ? "text-brand-300" : "text-slate-500"}`}>{etiqueta}</span>
      </span>
    </span>
  );
}
