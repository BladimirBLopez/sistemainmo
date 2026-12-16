const cabeceras = {
  indigo: "bg-brand-300 text-brand-950",
  naranja: "bg-orange-300 text-orange-950",
  amarillo: "bg-amber-200 text-amber-950",
  verde: "bg-emerald-300 text-emerald-950"
};

export default function TarjetasResumen({ items }) {
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {items.map(({ titulo, valor, detalle, color }) => (
        <article key={titulo} className="overflow-hidden rounded-3xl bg-white shadow-soft">
          <p className={`px-5 py-2.5 text-sm font-semibold ${cabeceras[color] || cabeceras.indigo}`}>{titulo}</p>
          <div className="px-5 py-4">
            <p className="num font-display text-3xl font-bold text-slate-900">{valor}</p>
            {detalle && <p className="mt-1 text-xs text-slate-400">{detalle}</p>}
          </div>
        </article>
      ))}
    </div>
  );
}
