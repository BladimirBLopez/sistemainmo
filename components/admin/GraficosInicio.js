import { simboloMoneda } from "@/lib/formato";
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const COLORES = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

function ultimosMeses() {
  const ahora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/La_Paz" }));
  const lista = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    lista.push({
      clave: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"),
      etiqueta: MESES[d.getMonth()]
    });
  }
  return lista;
}

const miles = v => Math.round(v).toLocaleString("es-BO");

export function BarrasVentas({ filas, moneda }) {
  const meses = ultimosMeses();
  const valores = meses.map(m =>
    Number(filas.find(f => f.mes === m.clave && f.moneda === moneda)?.total || 0));
  const max = Math.max(...valores, 1);
  const simbolo = simboloMoneda(moneda) + " ";
  const total = valores.reduce((a, b) => a + b, 0);
  return (
    <section className="card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="section-title">Ventas por mes</h3>
          <p className="mt-0.5 text-xs text-slate-400">Últimos 6 meses · {moneda}</p>
        </div>
        <p className="num font-display text-xl font-bold text-slate-900">{simbolo}{miles(total)}</p>
      </div>
      <div className="mt-5 flex h-44 items-end gap-2 sm:gap-4">
        {meses.map((m, i) => {
          const v = valores[i];
          const actual = i === meses.length - 1;
          return (
            <div key={m.clave} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="num text-[10px] font-medium text-slate-400">{v > 0 ? miles(v) : ""}</span>
              <div
                className={`w-full max-w-[3.5rem] rounded-xl ${actual ? "bg-brand-600" : "bg-brand-200"}`}
                style={{ height: (v > 0 ? Math.max(4, (v / max) * 100) : 2) + "%" }}
              />
              <span className="text-[11px] text-slate-500">{m.etiqueta}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function DonaTipos({ filas }) {
  const total = filas.reduce((a, f) => a + f.n, 0);
  let acum = 0;
  return (
    <section className="card">
      <h3 className="section-title">Propiedades por tipo</h3>
      <p className="mt-0.5 text-xs text-slate-400">Todas las registradas</p>
      {total === 0 ? (
        <p className="vacio mt-4">Aún no hay propiedades.</p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90">
              <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#f1f5f9" strokeWidth="6" />
              {filas.map((f, i) => {
                const pct = (f.n / total) * 100;
                const el = (
                  <circle key={f.tipo} cx="21" cy="21" r="15.9155" fill="none"
                    stroke={COLORES[i % COLORES.length]} strokeWidth="6"
                    strokeDasharray={pct + " " + (100 - pct)} strokeDashoffset={-acum} />
                );
                acum += pct;
                return el;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="num font-display text-2xl font-bold text-slate-900">{total}</span>
              <span className="text-[11px] text-slate-400">total</span>
            </div>
          </div>
          <ul className="min-w-0 flex-1 space-y-2 text-sm">
            {filas.map((f, i) => (
              <li key={f.tipo} className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORES[i % COLORES.length] }} />
                  <span className="truncate capitalize">{f.tipo || "Sin tipo"}</span>
                </span>
                <span className="num font-semibold text-slate-800">{f.n}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
