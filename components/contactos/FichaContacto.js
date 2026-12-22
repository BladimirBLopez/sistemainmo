import Link from "next/link";
import { LuMessageCircle, LuPhone } from "react-icons/lu";
import { Seccion, Volver } from "@/components/ui";
import { EtiquetaEstado } from "@/components/leads/UiLead";
import EtiquetasContacto from "@/components/contactos/EtiquetasContacto";
import { dinero, enlaceWhatsapp, fecha } from "@/lib/formato";

const OPERACION = { venta: "Comprar", alquiler: "Alquilar", anticretico: "Anticrético" };
const RELACION = {
  propietario: ["Suyo", "badge-gold"],
  compra: ["Compró", "badge-ok"],
  reserva: ["Reservó", "badge-warn"]
};

function queBusca(l) {
  if (l.propiedad) return `Consultó por: ${l.propiedad}`;
  const partes = [OPERACION[l.tipo_operacion], l.tipo_inmueble, [l.zona, l.ciudad || l.departamento].filter(Boolean).join(", ")]
    .filter(Boolean);
  const texto = partes.length ? partes.join(" · ") : "Consulta general";
  return l.presupuesto ? `${texto} · hasta ${dinero(l.presupuesto, l.moneda)}` : texto;
}

// Ficha de un contacto (admin y asesor). base: "/admin" o "/agente".
export default function FichaContacto({ c, base, extra = null }) {
  const whatsapp = enlaceWhatsapp(c.telefono, `Hola ${c.nombre_completo.split(" ")[0]}, `);
  const datos = [
    ["Celular", c.telefono],
    ["Otro teléfono", c.telefono_secundario],
    ["Correo", c.email],
    ["Documento", [c.tipo_documento, c.numero_documento].filter(Boolean).join(" ")],
    ["Ubicación", [c.zona, c.ciudad, c.departamento].filter(Boolean).join(", ")],
    ["Dirección", c.direccion]
  ].filter(([, v]) => v);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Volver href={`${base}/clientes`} texto={base === "/admin" ? "Contactos" : "Mis contactos"} />
        <Link href={`${base}/clientes/${c.id}/editar`} className="btn-ghost btn-sm">Editar datos</Link>
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="page-title">{c.nombre_completo}</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Contacto desde el {fecha(c.creado_en)}{c.estado !== "activo" ? " · inactivo" : ""}
            </p>
          </div>
          <EtiquetasContacto etiquetas={c.etiquetas} />
        </div>

        <div className="flex flex-wrap gap-2">
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
              <LuMessageCircle size={14} aria-hidden="true" /> WhatsApp
            </a>
          )}
          <a href={`tel:${c.telefono.replace(/[^\d+]/g, "")}`} className="btn-ghost btn-sm">
            <LuPhone size={14} aria-hidden="true" /> Llamar
          </a>
        </div>

        <dl className="grid gap-x-6 gap-y-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          {datos.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className="mt-0.5 text-sm font-medium text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>

        {c.notas && (
          <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{c.notas}</p>
        )}
      </section>

      <Seccion titulo="Consultas" extra={`${c.consultas.length}`}>
        {c.consultas.length === 0 ? (
          <p className="text-sm text-slate-500">Aún no hizo ninguna consulta.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {c.consultas.map(l => {
              const contenido = (
                <>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{queBusca(l)}</p>
                    <p className="text-xs text-slate-500">
                      {fecha(l.creado_en)}{l.asesor ? ` · ${l.asesor}` : " · sin asesor"}
                    </p>
                  </div>
                  <EtiquetaEstado estado={l.estado} />
                </>
              );
              return (
                <li key={l.id}>
                  {l.propia ? (
                    <Link href={`${base}/leads/${l.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                      {contenido}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between gap-3 py-3">{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Seccion>

      <Seccion titulo="Inmuebles">
        {c.inmuebles.length === 0 ? (
          <p className="text-sm text-slate-500">No compró, reservó ni registró inmuebles todavía.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {c.inmuebles.map(p => {
              const [texto, clase] = RELACION[p.relacion];
              const contenido = (
                <>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{p.titulo}</p>
                    <p className="text-xs text-slate-500">{p.tipo ? p.tipo[0].toUpperCase() + p.tipo.slice(1) : ""}{p.precio ? ` · ${dinero(p.precio, p.moneda)}` : ""}</p>
                  </div>
                  <span className={`${clase} text-[11px]`}>{texto}</span>
                </>
              );
              // El asesor solo abre los inmuebles que tiene asignados.
              return (
                <li key={`${p.relacion}-${p.id}`}>
                  {p.propia ? (
                    <Link href={`${base}/propiedades/${p.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                      {contenido}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between gap-3 py-3">{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Seccion>

      {extra}
    </div>
  );
}
