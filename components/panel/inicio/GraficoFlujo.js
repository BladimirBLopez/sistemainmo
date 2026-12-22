"use client";

import { useState } from "react";
import { compacto, dinero } from "@/lib/formato";
import { cn } from "@/lib/cn";

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MESES_LARGOS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function etiquetas(ini, tramo) {
  const [, m, d] = ini.split("-").map(Number);
  return tramo === "month"
    ? { corta: MESES[m - 1], larga: MESES_LARGOS[m - 1] }
    : { corta: `${d} ${MESES[m - 1].toLowerCase()}`, larga: `Semana del ${d} ${MESES[m - 1].toLowerCase()}` };
}

// Cobrado y gastos por tramo (mes o semana). Al tocar una barra se ve
// el detalle de ese tramo; al entrar se ve el actual.
// series: { USD: [{ ini, cobrado, gastos }], BOB: [...] }
export default function GraficoFlujo({ series, tramo, descripcion }) {
  const monedas = Object.keys(series);
  const [moneda, setMoneda] = useState(monedas[0]);
  const datos = series[moneda] ?? [];
  const [sel, setSel] = useState(datos.length - 1);
  const actual = datos[sel] ?? datos[datos.length - 1];

  const max = Math.max(1, ...datos.flatMap(d => [d.cobrado, d.gastos]));
  // Tope redondo para las lineas de guia (3 lineas).
  const paso = 10 ** Math.floor(Math.log10(max));
  const tope = Math.ceil(max / paso) * paso;
  const guias = [tope, tope * 2 / 3, tope / 3];
  const neto = actual ? actual.cobrado - actual.gastos : 0;
  const sinDatos = datos.every(d => !d.cobrado && !d.gastos);

  return (
    <section className="card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Cobrado y gastos</h2>
          <p className="mt-0.5 text-xs text-slate-500">{descripcion}</p>
        </div>
        {monedas.length > 1 && (
          <div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Moneda">
            {monedas.map(m => (
              <button key={m} type="button" onClick={() => setMoneda(m)} aria-pressed={moneda === m}
                className={cn("rounded-md px-2.5 py-1 text-xs font-medium transition",
                  moneda === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900")}>
                {m === "USD" ? "$us" : "Bs"}
              </button>
            ))}
          </div>
        )}
      </div>

      {sinDatos && (
        <p className="vacio mt-4">Todavía no hay cobros ni gastos en este tiempo.</p>
      )}

      {!sinDatos && actual && (
        <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-1 rounded-xl bg-slate-50 p-3" aria-live="polite">
          <p className="col-span-3 text-xs font-medium text-slate-500">{etiquetas(actual.ini, tramo).larga}</p>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-brand-600" />Cobrado</p>
            <p className="num text-[13px] font-semibold text-slate-900 sm:text-base">{dinero(actual.cobrado, moneda)}</p>
          </div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-amber-400" />Gastos</p>
            <p className="num text-[13px] font-semibold text-slate-900 sm:text-base">{dinero(actual.gastos, moneda)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Diferencia</p>
            <p className={cn("num text-[13px] font-semibold sm:text-base", neto < 0 ? "text-red-700" : "text-emerald-700")}>
              {neto < 0 ? "−" : ""}{dinero(Math.abs(neto), moneda)}
            </p>
          </div>
        </div>
      )}

      {!sinDatos && (<>
      <div className="mt-4 flex gap-2">
        {/* Eje con cifras cortas */}
        <div className="relative w-8 shrink-0 text-right text-[10px] text-slate-400" aria-hidden="true">
          {guias.map((g, i) => (
            <span key={i} className="num absolute right-0 -translate-y-1/2" style={{ top: `${(i / 3) * 100}%` }}>{compacto(g)}</span>
          ))}
          <span className="num absolute right-0 -translate-y-1/2" style={{ top: "100%" }}>0</span>
        </div>

        <div className="relative h-44 flex-1 sm:h-52">
          {[0, 1, 2, 3].map(i => (
            <span key={i} aria-hidden="true"
              className={cn("absolute inset-x-0 border-t", i === 3 ? "border-slate-200" : "border-dashed border-slate-100")}
              style={{ top: `${(i / 3) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-stretch">
            {datos.map((d, i) => {
              const et = etiquetas(d.ini, tramo);
              const activo = i === sel;
              return (
                <button key={d.ini} type="button" onClick={() => setSel(i)} aria-pressed={activo}
                  aria-label={`${et.larga}: cobrado ${dinero(d.cobrado, moneda)}, gastos ${dinero(d.gastos, moneda)}`}
                  className={cn("group relative flex flex-1 items-end justify-center gap-1 rounded-lg px-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
                    activo ? "bg-brand-50/70" : "hover:bg-slate-50")}>
                  {["cobrado", "gastos"].map(k => (
                    <span key={k}
                      className={cn("w-full max-w-[0.875rem] rounded-t-[5px] transition-opacity",
                        k === "cobrado" ? "bg-brand-600" : "bg-amber-400",
                        !activo && "opacity-60 group-hover:opacity-100")}
                      style={{ height: d[k] > 0 ? `${Math.max(2, (d[k] / tope) * 100)}%` : "0%" }} />
                  ))}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="ml-10 mt-1.5 flex">
        {datos.map((d, i) => (
          <span key={d.ini} className={cn("flex-1 truncate text-center text-[10.5px]", i === sel ? "font-semibold text-slate-900" : "text-slate-500")}>
            {etiquetas(d.ini, tramo).corta}
          </span>
        ))}
      </div>
      </>)}
    </section>
  );
}
