import Link from "next/link";
import { LuArrowRight, LuBriefcase, LuHouse, LuKey, LuWrench, LuTrendingUp } from "react-icons/lu";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";

const SERVICIOS = [
  {
    Icono: LuHouse,
    titulo: "Proyectos propios",
    texto: "Casas y departamentos que construimos nosotros. Pagas en cuotas, directo con la constructora.",
    accion: ["Ver proyectos", "#proyectos"]
  },
  {
    Icono: LuKey,
    titulo: "Comprar, alquilar o anticrético",
    texto: "Inmuebles revisados por un asesor, que te acompaña en la visita y en el contrato.",
    accion: ["Ver inmuebles", "#inmuebles"]
  },
  {
    Icono: LuTrendingUp,
    titulo: "Vende o alquila tu inmueble",
    texto: "Publicar es gratis. Cobramos comisión solo si se vende o se alquila.",
    accion: ["Publicar mi inmueble", "/publicar"]
  },
  {
    Icono: LuWrench,
    titulo: "Construcción a pedido",
    texto: "Construimos en tu terreno, con presupuesto claro y seguimiento de cada etapa.",
    accion: ["Pedir presupuesto", "whatsapp:Hola, quiero un presupuesto para construir."]
  },
  {
    Icono: LuBriefcase,
    titulo: "Administración de alquileres",
    texto: "Cobramos el alquiler y cuidamos tu inmueble por ti.",
    accion: ["Consultar", "whatsapp:Hola, quiero que administren mi alquiler."]
  }
];

// Que hace la empresa, en palabras simples. Banda gris con tarjetas
// blancas: en el celular se deslizan de lado, 2 por fila en tableta y
// las 5 en una fila en computadora.
export default function Servicios({ hayProyectos = true }) {
  return (
    <section id="servicios" className="mt-14 scroll-mt-4 bg-lienzo py-12" aria-labelledby="titulo-servicios">
      <div className="mx-auto max-w-6xl px-4">
        <h2 id="titulo-servicios" className="font-display text-2xl font-semibold text-slate-900 sm:text-[1.75rem]">Qué hacemos por ti</h2>
        <p className="mt-1 max-w-[60ch] text-sm text-slate-600 sm:text-base">
          Construimos, vendemos, alquilamos y administramos. Todo con un mismo equipo.
        </p>
        <ul className="-mx-4 mt-6 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-5">
          {SERVICIOS.map(({ Icono, titulo, texto, accion: [etiqueta, destino] }) => {
            // Sin proyectos publicados, "Ver proyectos" lleva a WhatsApp.
            const sinProyectos = destino === "#proyectos" && !hayProyectos;
            const externo = destino.startsWith("whatsapp:") || sinProyectos;
            const href = sinProyectos ? enlaceWhatsappEmpresa("Hola, quiero conocer sus proyectos.")
              : destino.startsWith("whatsapp:") ? enlaceWhatsappEmpresa(destino.slice(9))
              : destino;
            const clase = "mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 group-hover:underline";
            const contenido = (
              <>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icono size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-semibold text-slate-900">{titulo}</h3>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-600">{texto}</p>
                <span className={clase}>{etiqueta} <LuArrowRight size={14} aria-hidden="true" /></span>
              </>
            );
            const tarjeta = "group flex h-full flex-col rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md";
            return (
              <li key={titulo} className="w-[78%] shrink-0 snap-start sm:w-auto">
                {externo ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className={tarjeta}>{contenido}</a>
                ) : (
                  <Link href={href} className={tarjeta}>{contenido}</Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
