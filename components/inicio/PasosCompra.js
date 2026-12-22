const PASOS = [
  ["Eliges", "Un departamento de nuestros proyectos o un inmueble de la lista."],
  ["Lo visitas", "Un asesor te acompaña y resuelve tus dudas."],
  ["Lo reservas", "Con un anticipo queda separado para ti mientras preparamos todo."],
  ["Firmas y pagas en cuotas", "Contrato claro y plan de pagos directo con la constructora."],
  ["Lo sigues en línea", "Ves tus cuotas, pagos y el avance de tu obra desde tu celular."]
];

// El camino de compra, tal como funciona el sistema (reserva,
// contrato, cuotas y portal del cliente). Linea de tiempo: vertical
// en el celular y horizontal en computadora.
export default function PasosCompra() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="titulo-pasos">
      <h2 id="titulo-pasos" className="font-display text-2xl font-semibold text-slate-900 sm:text-[1.75rem]">Cómo comprar con nosotros</h2>
      <p className="mt-1 text-sm text-slate-600 sm:text-base">Cinco pasos, con un asesor a tu lado en cada uno.</p>
      <ol className="relative mt-8 grid gap-6 lg:grid-cols-5 lg:gap-4">
        <span aria-hidden="true" className="absolute bottom-4 left-[1.125rem] top-4 w-px bg-brand-100 lg:bottom-auto lg:left-6 lg:right-6 lg:top-[1.125rem] lg:h-px lg:w-auto" />
        {PASOS.map(([titulo, texto], i) => (
          <li key={titulo} className="relative flex gap-4 lg:flex-col lg:gap-3">
            <span className="num relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white ring-4 ring-white">
              {i + 1}
            </span>
            <div>
              <h3 className="font-semibold text-slate-900">{titulo}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
