import Link from "next/link";
import { LuPhone as Phone, LuMessageCircle as MessageCircle } from "react-icons/lu";
import {
  EtiquetaEstado,
  PuntoPrioridad,
  AvatarAgente,
  linkWhatsapp,
  resumenBusqueda
} from "@/components/leads/UiLead";
import PanelActividadesLead from "@/components/leads/PanelActividadesLead";
import MatchingPropiedadesLead from "@/components/leads/MatchingPropiedadesLead";
import PestanasFicha from "@/components/leads/PestanasFicha";
import { fechaHora, hace } from "@/lib/formato";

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
  const idx = ETAPAS.findIndex(([c]) => c === lead.estado);
  const busca = resumenBusqueda(lead);
  const nombre = String(lead.nombre_contacto || "Sin nombre");
  const iniciales = nombre
    .split(/\s+/)
    .slice(0, 2)
    .map(x => x[0]?.toUpperCase() || "")
    .join("");
  const textoWa =
    "Hola " +
    nombre.split(" ")[0] +
    ", te escribo por tu consulta" +
    (lead.propiedad_titulo ? " sobre " + lead.propiedad_titulo : "") +
    ". ¿Cuándo podemos hablar?";
  const wa = linkWhatsapp(lead.telefono, textoWa);
  const tel = String(lead.telefono || "").replace(/[^\d+]/g, "");

  const ORIGEN = { web: "la web", whatsapp: "WhatsApp", facebook: "Facebook", instagram: "Instagram",
    portal: "un portal", llamada: "una llamada", referido: "un referido", oficina: "la oficina", otro: "otro medio" };

  return (
    <>
      <section className="card space-y-5">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-900 text-base font-semibold text-white">
            {iniciales}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="page-title break-words">{nombre}</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Llegó por {ORIGEN[lead.origen] || lead.origen}{lead.origen_detalle ? ` (${lead.origen_detalle})` : ""} · {hace(lead.creado_en)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <EtiquetaEstado estado={lead.estado} />
              <PuntoPrioridad prioridad={lead.prioridad} />
              {esAdmin && <AvatarAgente nombre={lead.agente_nombre} />}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
              <MessageCircle size={14} aria-hidden="true" /> WhatsApp
            </a>
          )}
          {tel && (
            <a href={`tel:${tel}`} className="btn-ghost btn-sm">
              <Phone size={14} aria-hidden="true" /> Llamar
            </a>
          )}
          {esAdmin && (
            <Link href={`/admin/leads/${id}/editar`} className="btn-ghost btn-sm">Editar</Link>
          )}
        </div>

        {idx >= 0 ? (
          <div>
            <div className="grid grid-cols-6 gap-1" aria-hidden="true">
              {ETAPAS.map(([clave], i) => (
                <span key={clave} className={`h-1.5 rounded-full ${i <= idx ? "bg-brand-700" : "bg-slate-200"}`} />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Etapa {idx + 1} de {ETAPAS.length}: <strong className="font-semibold text-slate-800">{ETAPAS[idx][1]}</strong>
            </p>
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            Esta consulta está <strong>{cap(lead.estado)}</strong>
            {lead.motivo_perdida ? `. Motivo: ${lead.motivo_perdida}` : "."}
          </p>
        )}

        <dl className="grid gap-x-6 gap-y-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <Dato titulo="Lo que busca">{busca || "Aún no lo sabemos"}</Dato>
          {lead.propiedad_titulo && (
            <Dato titulo="Inmueble consultado">
              {propiedadId ? (
                <Link href={`${base}/propiedades/${propiedadId}`} className="text-brand-700 hover:underline">
                  {lead.propiedad_titulo}
                </Link>
              ) : lead.propiedad_titulo}
            </Dato>
          )}
          <Dato titulo="Celular">{lead.telefono}</Dato>
          <Dato titulo="Correo">{lead.email}</Dato>
          {lead.mensaje && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Lo que escribió</dt>
              <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{lead.mensaje}</dd>
            </div>
          )}
        </dl>

        {clienteId && (
          <Link href={`${base}/clientes/${clienteId}`} className="inline-flex text-sm font-medium text-brand-700 hover:underline">
            Ver ficha de {lead.cliente_nombre || "la persona"} y sus otras consultas
          </Link>
        )}
      </section>

      <PestanasFicha
        pestanas={[
          ["actividad", `Actividad (${actividades.length})`],
          ["casas", "Inmuebles sugeridos"]
        ]}
        paneles={{
          actividad: (
            <PanelActividadesLead leadId={id} modo={modo} actividades={actividades} />
          ),
          casas: <MatchingPropiedadesLead leadId={id} modo={modo} />
        }}
      />

      <details className="card">
        <summary className="cursor-pointer text-sm font-semibold text-slate-600">
          Datos del sistema
        </summary>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Dato titulo="Registrado">{lead.creado_en ? fechaHora(lead.creado_en) : null}</Dato>
          <Dato titulo="Último contacto">{lead.ultimo_contacto_en ? fechaHora(lead.ultimo_contacto_en) : null}</Dato>
          <Dato titulo="Última actualización">{lead.actualizado_en ? fechaHora(lead.actualizado_en) : null}</Dato>
          <Dato titulo="Ganado el">{lead.convertido_en ? fechaHora(lead.convertido_en) : null}</Dato>
          <Dato titulo="Número de consulta">#{id}</Dato>
        </dl>
      </details>
    </>
  );
}
