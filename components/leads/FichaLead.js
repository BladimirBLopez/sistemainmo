import { simboloMoneda } from "@/lib/formato";
import Link from "next/link";
import { LuPhone as Phone, LuMessageCircle as MessageCircle } from "react-icons/lu";
import {
  EtiquetaEstado,
  PuntoPrioridad,
  AlertaSeguimiento,
  AvatarAgente,
  linkWhatsapp
} from "@/components/leads/UiLead";
import BotonConvertirCliente from "@/components/leads/BotonConvertirCliente";
import PanelActividadesLead from "@/components/leads/PanelActividadesLead";
import MatchingPropiedadesLead from "@/components/leads/MatchingPropiedadesLead";
import PestanasFicha from "@/components/leads/PestanasFicha";
import { fechaHora, hace } from "@/lib/fechas-bolivia";

const ETAPAS = [
  ["nuevo", "Nuevo"],
  ["contactado", "Contactado"],
  ["calificado", "Calificado"],
  ["visita_programada", "Visita"],
  ["negociacion", "Negociación"],
  ["ganado", "Ganado"]
];

const cap = s => {
  const t = String(s || "").replace(/_/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};

function resumenBusqueda(l) {
  const zona =
    l.zona && String(l.zona).toLowerCase() !== "cualquiera" ? l.zona : null;
  const lugar = [zona, l.ciudad, l.departamento].filter(Boolean).join(", ");
  const mon = simboloMoneda(l.moneda);
  const fmt = n => Number(n).toLocaleString("es-BO");
  let pres = null;
  if (l.presupuesto_min != null && l.presupuesto_max != null) {
    pres = `${mon} ${fmt(l.presupuesto_min)} – ${fmt(l.presupuesto_max)}`;
  } else if (l.presupuesto_max != null) {
    pres = `hasta ${mon} ${fmt(l.presupuesto_max)}`;
  } else if (l.presupuesto_min != null) {
    pres = `desde ${mon} ${fmt(l.presupuesto_min)}`;
  }
  return [cap(l.tipo_operacion), cap(l.tipo_inmueble), lugar, pres]
    .filter(Boolean)
    .join(" · ");
}

function Dato({ titulo, children }) {
  if (children == null || children === "") return null;
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{titulo}</dt>
      <dd className="mt-0.5 break-words text-sm font-semibold text-slate-800">
        {children}
      </dd>
    </div>
  );
}

export default function FichaLead({
  lead,
  actividades,
  modo,
  clienteId,
  propiedadId
}) {
  const esAdmin = modo === "admin";
  const base = `/${modo}`;
  const id = String(lead.id);
  const cerrado = ["ganado", "perdido", "pausado"].includes(lead.estado);
  const idx = ETAPAS.findIndex(([c]) => c === lead.estado);
  const busca = resumenBusqueda(lead);
  const nombre = String(lead.nombre_contacto || "Sin nombre");
  const iniciales = nombre
    .split(/\s+/)
    .slice(0, 2)
    .map(x => x[0]?.toUpperCase() || "")
    .join("");
  const origen = [lead.origen, lead.origen_detalle].filter(Boolean).join(" · ");
  const textoWa =
    "Hola " +
    nombre.split(" ")[0] +
    ", te escribo por tu consulta" +
    (lead.propiedad_titulo ? " sobre " + lead.propiedad_titulo : "") +
    ". ¿Cuándo podemos hablar?";
  const wa = linkWhatsapp(lead.telefono, textoWa);
  const tel = String(lead.telefono || "").replace(/[^\d+]/g, "");

  return (
    <>
      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">
              {iniciales}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">Lead #{id}</p>
              <h1 className="page-title break-words">{nombre}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <EtiquetaEstado estado={lead.estado} />
                <PuntoPrioridad prioridad={lead.prioridad} />
                <span className="text-xs text-slate-500">
                  {[origen, hace(lead.creado_en)].filter(Boolean).join(" · ")}
                </span>
              </div>
              {esAdmin && (
                <div className="mt-2">
                  <AvatarAgente nombre={lead.agente_nombre} />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {tel && (
              <a
                href={`tel:${tel}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <Phone size={14} /> Llamar
              </a>
            )}
            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"
              >
                <MessageCircle size={14} /> WhatsApp
              </a>
            )}
            {esAdmin && (
              <Link href={`/admin/leads/${id}/editar`} className="btn-primary">
                Editar
              </Link>
            )}
          </div>
        </div>

        {idx >= 0 ? (
          <ol className="mt-5 flex gap-1 overflow-x-auto">
            {ETAPAS.map(([clave, texto], i) => (
              <li
                key={clave}
                className={`min-w-[84px] flex-1 rounded-lg px-2 py-2 text-center text-xs font-semibold ${
                  i === idx
                    ? "bg-brand-600 text-white"
                    : i < idx
                    ? "bg-brand-50 text-brand-700"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                {texto}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-5 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            Este lead está <strong>{cap(lead.estado)}</strong>
            {lead.motivo_perdida ? `. Motivo: ${lead.motivo_perdida}` : "."}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
          <span className="text-xs font-semibold uppercase text-slate-500">
            Próxima acción
          </span>
          <AlertaSeguimiento fecha={cerrado ? null : lead.proximo_seguimiento_en} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <aside className="order-2 space-y-5 lg:order-1">
          <section className="card">
            <h3 className="section-title mb-3">Lo que busca</h3>
            <p className="text-sm font-semibold text-slate-800">
              {busca || "Sin datos de búsqueda"}
            </p>
          </section>

          <section className="card">
            <h3 className="section-title mb-4">Contacto</h3>
            <dl className="space-y-3">
              <Dato titulo="Teléfono">{lead.telefono}</Dato>
              <Dato titulo="Correo">{lead.email}</Dato>
            </dl>
          </section>

          <section className="card">
            <h3 className="section-title mb-4">Vínculos</h3>
            <dl className="space-y-3">
              <Dato titulo="Cliente">
                {lead.cliente_nombre && clienteId ? (
                  <Link
                    href={`${base}/clientes/${clienteId}`}
                    className="text-brand-600 hover:underline"
                  >
                    {lead.cliente_nombre}
                  </Link>
                ) : (
                  lead.cliente_nombre
                )}
              </Dato>
              <Dato titulo="Propiedad">
                {lead.propiedad_titulo && propiedadId ? (
                  <Link
                    href={`${base}/propiedades/${propiedadId}`}
                    className="text-brand-600 hover:underline"
                  >
                    {lead.propiedad_titulo}
                  </Link>
                ) : (
                  lead.propiedad_titulo
                )}
              </Dato>
            </dl>
            {!lead.cliente_nombre && !lead.propiedad_titulo && (
              <p className="text-sm text-slate-500">Sin vínculos todavía.</p>
            )}
            {esAdmin && !lead.cliente_id && (
              <BotonConvertirCliente leadId={id} clienteId={null} />
            )}
          </section>

          <details className="card">
            <summary className="cursor-pointer text-sm font-semibold text-slate-600">
              Datos del sistema
            </summary>
            <dl className="mt-4 space-y-3">
              <Dato titulo="Registrado">{fechaHora(lead.creado_en)}</Dato>
              <Dato titulo="Último contacto">{fechaHora(lead.ultimo_contacto_en)}</Dato>
              <Dato titulo="Próximo seguimiento">{fechaHora(lead.proximo_seguimiento_en)}</Dato>
              <Dato titulo="Última actualización">{fechaHora(lead.actualizado_en)}</Dato>
              <Dato titulo="Convertido">{fechaHora(lead.convertido_en)}</Dato>
            </dl>
          </details>
        </aside>

        <div className="order-1 space-y-5 lg:order-2 lg:col-span-2">
          {lead.mensaje && (
            <section className="card">
              <h3 className="section-title">Lo que escribió</h3>
              <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">
                {lead.mensaje}
              </p>
            </section>
          )}

          <PestanasFicha
            pestanas={[
              ["actividad", `Actividad (${actividades.length})`],
              ["casas", "Propiedades sugeridas"]
            ]}
            paneles={{
              actividad: (
                <PanelActividadesLead leadId={id} modo={modo} actividades={actividades} />
              ),
              casas: <MatchingPropiedadesLead leadId={id} modo={modo} />
            }}
          />
        </div>
      </div>
    </>
  );
}
