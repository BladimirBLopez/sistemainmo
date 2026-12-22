const PASOS = [
  ["Eliges", "Un departamento de nuestros proyectos o un inmueble de la lista."],
  ["Lo visitas", "Un asesor te acompaña y resuelve tus dudas."],
  ["Lo reservas", "Con un anticipo queda separado para ti mientras preparamos todo."],
  ["Firmas y pagas en cuotas", "Contrato claro y plan de pagos directo con la constructora."],
  ["Lo sigues en línea", "Ves tus cuotas, pagos y el avance de tu obra desde tu celular."]
];

// El camino de compra, tal como funciona el sistema (reserva,
// contrato, cuotas y portal del cliente).
export default function PasosCompra() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14" aria-labelledby="titulo-pasos">
      <h2 id="titulo-pasos" className="font-display text-2xl font-semibold text-brand-950">Cómo comprar con nosotros</h2>
      <ol className="mt-4 grid gap-px overflow-hidden rounded-xl border border-slate-200/80 bg-slate-200 sm:grid-cols-5">
        {PASOS.map(([titulo, texto], i) => (
          <li key={titulo} className="flex gap-3 bg-white p-4 sm:flex-col sm:gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-900 text-sm font-semibold text-white">
              {i + 1}
            </span>
            <div>
              <h3 className="text-sm font-semibold text-brand-950">{titulo}</h3>
              <p className="mt-0.5 text-sm text-slate-600">{texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
