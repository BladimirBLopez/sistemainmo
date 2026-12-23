import { Filtros, Vistas } from "@/components/ui";
import { ESTADOS, PRIORIDADES } from "@/components/leads/UiLead";

// Vistas rápidas y filtros de la lista de interesados (admin y asesor).
// enlace(filtros) arma la dirección con los filtros puestos.
export function VistasLeads({ datos, activa, enlace }) {
  return (
    <Vistas activa={activa} items={[
      { clave: "todos", texto: "Todos", n: datos.total, href: enlace({}) },
      { clave: "vencidos", texto: "Seguimiento atrasado", n: datos.pendientes, tono: "peligro", href: enlace({ seguimiento: "vencido" }) },
      { clave: "nuevos", texto: "Nuevos", n: datos.nuevos, href: enlace({ estado: "nuevo" }) },
      { clave: "negociacion", texto: "En negociación", n: datos.negociacion, href: enlace({ estado: "negociacion" }) }
    ]} />
  );
}

export function FiltrosLeads({ q, estado, prioridad, vencidos, limpiar, placeholder, activos, children }) {
  return (
    <Filtros busqueda={q} placeholder={placeholder} activos={activos} limpiar={limpiar}>
      {vencidos && <input type="hidden" name="seguimiento" value="vencido" />}
      <select name="estado" defaultValue={estado} className="input" aria-label="Estado">
        <option value="">Todos los estados</option>
        {Object.entries(ESTADOS).map(([v, [t]]) => <option key={v} value={v}>{t}</option>)}
      </select>

      <select name="prioridad" defaultValue={prioridad} className="input" aria-label="Prioridad">
        <option value="">Todas las prioridades</option>
        {Object.entries(PRIORIDADES).map(([v, [t]]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {children}
    </Filtros>
  );
}
