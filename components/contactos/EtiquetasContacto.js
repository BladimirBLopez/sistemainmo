import { ETIQUETAS_CONTACTO } from "@/lib/contactos-opciones";

// Lo que es la persona (calculado): Cliente, Propietario, Interesado.
export default function EtiquetasContacto({ etiquetas = [] }) {
  if (!etiquetas.length) return <span className="badge-neutral text-[11px]">Sin actividad</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {etiquetas.map(e => {
        const [texto, clase] = ETIQUETAS_CONTACTO[e] || [e, "badge-neutral"];
        return <span key={e} className={`${clase} text-[11px]`}>{texto}</span>;
      })}
    </span>
  );
}
