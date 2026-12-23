import Link from "next/link";
import { LuPhone as Phone, LuMessageCircle as MessageCircle } from "react-icons/lu";
import {
  EtiquetaEstado,
  PuntoPrioridad,
  AvatarAgente,
  resumenBusqueda
} from "@/components/leads/UiLead";
import PanelActividadesLead from "@/components/leads/PanelActividadesLead";
import MatchingPropiedadesLead from "@/components/leads/MatchingPropiedadesLead";
import PestanasFicha from "@/components/leads/PestanasFicha";
import { enlaceWhatsapp, fechaHora, hace } from "@/lib/formato";
import { CabeceraFicha, ColumnasFicha, Detalles } from "@/components/panel/Ficha";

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
  const textoWa =
    "Hola " +
    nombre.split(" ")[0] +
    ", te escribo por tu consulta" +
    (lead.propiedad_titulo ? " sobre " + lead.propiedad_titulo : "") +
    ". ¿Cuándo podemos hablar?";
  const wa = enlaceWhatsapp(lead.telefono, textoWa);
  const tel = String(lead.telefono || "").replace(/[^\d+]/g, "");

  const ORIGEN = { web: "la web", whatsapp: "WhatsApp", facebook: "Facebook", instagram: "Instagram",
    portal: "un portal", llamada: "una llamada", referido: "un referido", oficina: "la oficina", otro: "otro medio" };

  const acciones = (
    <>
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
          <MessageCircle size={14} aria-hidden="true" /> WhatsApp
        </a>
      )}
      {tel && (
        <a href={`tel:${tel}`} className="btn-secondary btn-sm">
          <Phone size={14} aria-hidden="true" /> Llamar
        </a>
      )}
      {esAdmin && (
        <Link href={`/admin/leads/${id}/editar`} className="btn-ghost btn-sm">Editar</Link>
      )}
    </>
  );

  const lateral = (
    <>
      <Detalles titulo="Contacto" filas={[
        ["Celular", lead.telefono],
        ["Correo", lead.email],
        ["Llegó por", `${ORIGEN[lead.origen] || lead.origen}${lead.origen_detalle ? ` (${lead.origen_detalle})` : ""}`],
        esAdmin && ["Asesor", lead.agente_nombre || "Sin asignar"]
      ].filter(Boolean)}>
        {clienteId && (
          <Link href={`${base}/clientes/${clienteId}`} className="text-sm font-medium text-brand-700 hover:underline">
            Ver la ficha de {lead.cliente_nombre?.split(" ")[0] || "la persona"} y sus otras consultas
          </Link>
        )}
      </Detalles>

      <Detalles titulo="Lo que busca" filas={[
        ["Búsqueda", busca || "Aún no lo sabemos"],
        lead.propiedad_titulo && ["Inmueble consultado", propiedadId ? (
          <Link href={`${base}/propiedades/${propiedadId}`} className="text-brand-700 hover:underline">
            {lead.propiedad_titulo}
          </Link>
        ) : lead.propiedad_titulo]
      ].filter(Boolean)} />

      <Detalles titulo="Datos del sistema" filas={[
        ["Registrado", lead.creado_en ? fechaHora(lead.creado_en) : null],
        ["Último contacto", lead.ultimo_contacto_en ? fechaHora(lead.ultimo_contacto_en) : null],
        ["Actualizado", lead.actualizado_en ? fechaHora(lead.actualizado_en) : null],
        ["Ganado el", lead.convertido_en ? fechaHora(lead.convertido_en) : null],
        ["Número", `#${id}`]
      ]} />
    </>
  );

  return (
    <div className="space-y-5">
      <CabeceraFicha
        volver={{ href: `${base}/leads`, texto: esAdmin ? "Interesados" : "Mis interesados" }}
        nombre={nombre}
        titulo={nombre}
        subtitulo={`Llegó por ${ORIGEN[lead.origen] || lead.origen} · ${hace(lead.creado_en)}`}
        etiquetas={
          <>
            <EtiquetaEstado estado={lead.estado} />
            <PuntoPrioridad prioridad={lead.prioridad} />
            {esAdmin && <AvatarAgente nombre={lead.agente_nombre} />}
          </>
        }
        acciones={acciones}
      />

      <ColumnasFicha lateral={lateral}>
        <section className="card">
          {idx >= 0 ? (
            <ol className="grid grid-cols-6 gap-1.5">
              {ETAPAS.map(([clave, texto], i) => (
                <li key={clave} aria-current={i === idx ? "step" : undefined}>
                  <span className={`block h-1.5 rounded-full ${i <= idx ? "bg-brand-700" : "bg-slate-200"}`} />
                  <span className={`mt-2 hidden truncate text-xs sm:block ${i === idx ? "font-semibold text-slate-900" : i < idx ? "text-slate-600" : "text-slate-400"}`}>
                    {texto}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
          {idx >= 0 ? (
            <p className="mt-2 text-xs text-slate-500 sm:hidden">
              Etapa {idx + 1} de {ETAPAS.length}: <strong className="font-semibold text-slate-800">{ETAPAS[idx][1]}</strong>
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              Esta consulta está <strong>{cap(lead.estado)}</strong>
              {lead.motivo_perdida ? `. Motivo: ${lead.motivo_perdida}` : "."}
            </p>
          )}
          {lead.mensaje && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-medium text-slate-500">Lo que escribió</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{lead.mensaje}</p>
            </div>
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
      </ColumnasFicha>
    </div>
  );
}
