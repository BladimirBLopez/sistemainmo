import Link from "next/link";
import { LuArrowRight, LuBriefcase, LuHouse, LuKey, LuWrench, LuTrendingUp } from "react-icons/lu";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";

const SERVICIOS = [
  {
    Icono: LuHouse,
    titulo: "Proyectos propios",
    texto: "Departamentos y casas que construimos nosotros. Pagas una cuota inicial y el saldo en cuotas directo con la constructora.",
    accion: ["Ver proyectos", "#proyectos"]
  },
  {
    Icono: LuKey,
    titulo: "Comprar, alquilar o anticrético",
    texto: "Inmuebles de otros dueños, revisados por un asesor antes de publicarlos. Te acompañamos en la visita y en el contrato.",
    accion: ["Ver inmuebles", "#inmuebles"]
  },
  {
    Icono: LuTrendingUp,
    titulo: "Vende o alquila tu inmueble",
    texto: "Publicar es gratis: lo verificamos, lo fotografiamos y lo mostramos. Cobramos comisión solo si se vende o se alquila.",
    accion: ["Publicar mi inmueble", "/publicar"]
  },
  {
    Icono: LuWrench,
    titulo: "Construcción a pedido",
    texto: "Construimos tu casa u obra en tu terreno, con presupuesto claro y un equipo que te acompaña en cada etapa.",
    accion: ["Pedir presupuesto", "whatsapp:Hola, quiero un presupuesto para construir."]
  },
  {
    Icono: LuBriefcase,
    titulo: "Administración de alquileres",
    texto: "Cobramos el alquiler y cuidamos tu inmueble por ti, para que no tengas que ocuparte.",
    accion: ["Consultar", "whatsapp:Hola, quiero que administren mi alquiler."]
  }
];

// Que hace la empresa, en palabras simples.
export default function Servicios({ hayProyectos = true }) {
  return (
    <section id="servicios" className="mx-auto max-w-6xl scroll-mt-4 px-4 pt-12" aria-labelledby="titulo-servicios">
      <h2 id="titulo-servicios" className="font-display text-2xl font-semibold text-brand-950">Qué hacemos por ti</h2>
      <p className="mt-1 text-sm text-slate-500">Construimos, vendemos, alquilamos y administramos. Todo con un mismo equipo.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICIOS.map(({ Icono, titulo, texto, accion: [etiqueta, destino] }) => {
          // Sin proyectos publicados, "Ver proyectos" lleva a WhatsApp.
          const sinProyectos = destino === "#proyectos" && !hayProyectos;
          const externo = destino.startsWith("whatsapp:") || sinProyectos;
          const href = sinProyectos ? enlaceWhatsappEmpresa("Hola, quiero conocer sus proyectos.")
            : destino.startsWith("whatsapp:") ? enlaceWhatsappEmpresa(destino.slice(9))
            : destino;
          return (
            <li key={titulo} className="flex flex-col rounded-2xl bg-slate-50 p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icono size={20} aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-semibold text-brand-950">{titulo}</h3>
              <p className="mt-1 flex-1 text-sm text-slate-600">{texto}</p>
              {externo ? (
                <a href={href} target="_blank" rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
                  {etiqueta} <LuArrowRight size={14} aria-hidden="true" />
                </a>
              ) : (
                <Link href={href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
                  {etiqueta} <LuArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
