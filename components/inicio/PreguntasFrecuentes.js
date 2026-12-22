import { LuChevronDown } from "react-icons/lu";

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
    "No. Puedes buscar y escribirnos sin cuenta. Para publicar tu inmueble o ver tus cuotas, entras con tu cuenta de Google en un toque."]
];

export default function PreguntasFrecuentes() {
  return (
    <section className="mx-auto max-w-3xl px-4 pt-14" aria-labelledby="titulo-preguntas">
      <h2 id="titulo-preguntas" className="font-display text-2xl font-semibold text-brand-950">Preguntas frecuentes</h2>
      <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
        {PREGUNTAS.map(([pregunta, respuesta]) => (
          <details key={pregunta} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 font-medium text-brand-950 hover:bg-slate-50">
              {pregunta}
              <LuChevronDown className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-4 pb-4 text-sm text-slate-600">{respuesta}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
