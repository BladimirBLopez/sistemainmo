import { LuChevronDown, LuMessageCircle } from "react-icons/lu";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";

export const PREGUNTAS = [
  ["¿Qué es el anticrético?",
    "Entregas al dueño una suma de dinero acordada y, a cambio, vives en el inmueble durante el plazo del contrato sin pagar alquiler. Al terminar, devuelves el inmueble y el dueño te devuelve el dinero."],
  ["¿Puedo pagar en cuotas?",
    "Sí, en nuestros proyectos propios: pagas una cuota inicial y el saldo en cuotas directo con la constructora, sin trámites de banco. Ves cada cuota y cada pago en tu cuenta."],
  ["¿Cómo reservo un inmueble?",
    "Escríbenos o pide una visita. Si te gusta, lo separas con un anticipo y el asesor te guía hasta la firma del contrato."],
  ["¿Cuánto cuesta publicar mi inmueble?",
    "Publicar es gratis. Lo revisamos y lo publicamos; cobramos comisión solo si se vende o se alquila. El porcentaje lo acuerdas con tu asesor."],
  ["¿Necesito crear una cuenta para consultar?",
    "No. Puedes buscar y escribirnos sin cuenta. Para publicar tu inmueble o ver tus cuotas, entras con Google o con el correo y la contraseña que te damos."]
];

// Titulo y contacto a la izquierda; preguntas a la derecha.
export default function PreguntasFrecuentes() {
  return (
    <section className="mx-auto grid max-w-6xl gap-6 px-4 pt-16 lg:grid-cols-[1fr_1.6fr] lg:gap-12" aria-labelledby="titulo-preguntas">
      <div>
        <h2 id="titulo-preguntas" className="font-display text-2xl font-semibold text-slate-900 sm:text-[1.75rem]">Preguntas frecuentes</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
          Lo que más nos preguntan antes de comprar, alquilar o publicar.
          Si tu duda no está aquí, escríbenos.
        </p>
        <a href={enlaceWhatsappEmpresa("Hola, tengo una consulta.")} target="_blank" rel="noopener noreferrer"
          className="btn-ghost mt-5">
          <LuMessageCircle size={16} aria-hidden="true" /> Preguntar por WhatsApp
        </a>
      </div>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
        {PREGUNTAS.map(([pregunta, respuesta]) => (
          <details key={pregunta} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-medium text-slate-900 hover:bg-slate-50">
              {pregunta}
              <LuChevronDown className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-5 pb-4 text-sm leading-relaxed text-slate-600">{respuesta}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
