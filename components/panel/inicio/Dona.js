import { Seccion } from "@/components/ui";

// Dona con su leyenda: cuantos hay de cada grupo.
// filas: [{ clave, etiqueta, n, color }]
export default function Dona({ titulo, descripcion, filas, centro = "total", enlace, vacio }) {
  const total = filas.reduce((a, f) => a + f.n, 0);
  let acum = 0;
  return (
    <Seccion titulo={titulo} descripcion={descripcion} enlace={enlace}>
      {total === 0 ? (
        <p className="vacio">{vacio}</p>
      ) : (
        <div className="flex flex-col items-center gap-5">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="5" />
              {filas.map(f => {
                const pct = (f.n / total) * 100;
                const el = (
                  <circle key={f.clave} cx="21" cy="21" r="15.9155" fill="none"
                    stroke={f.color} strokeWidth="5"
                    strokeDasharray={`${Math.max(pct - 0.8, 0.1)} ${100 - Math.max(pct - 0.8, 0.1)}`} strokeDashoffset={-acum} />
                );
                acum += pct;
                return el;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="num font-display text-2xl font-semibold text-slate-900">{total}</span>
              <span className="text-[11px] text-slate-500">{centro}</span>
            </div>
          </div>
          <ul className="grid w-full grid-cols-2 gap-x-5 gap-y-2.5 text-sm">
            {filas.map(f => (
              <li key={f.clave} className="flex min-w-0 items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.color }} />
                  <span className="truncate">{f.etiqueta}</span>
                </span>
                <span className="num font-semibold text-slate-900">{f.n}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Seccion>
  );
}
