"use client";

import { useState } from "react";
import { dinero } from "@/lib/formato";

const PLAZOS = [12, 24, 36, 48, 60];

// Cuánto pagaría al mes: el cálculo se actualiza mientras escribe.
// Referencial, sin intereses (el asesor confirma las condiciones).
export default function SimuladorCuotas({ precio, moneda }) {
  const total = Number(precio) || 0;
  const [anticipo, setAnticipo] = useState(String(Math.round(total * 0.3)));
  const [meses, setMeses] = useState(24);

  const inicial = Math.min(Math.max(Number(anticipo) || 0, 0), total);
  const financiar = total - inicial;
  const cuota = financiar / meses;
  const porcentaje = total ? Math.round((inicial / total) * 100) : 0;

  return (
    <div className="grid gap-5 rounded-2xl border border-slate-200/80 bg-white p-5 sm:grid-cols-[1fr_auto] sm:items-stretch sm:p-6">
      <div className="space-y-4">
        <div>
          <label htmlFor="anticipo" className="label">
            Anticipo <span className="font-normal text-slate-500">({porcentaje}% del precio)</span>
          </label>
          <input id="anticipo" type="number" inputMode="decimal" min="0" max={total} step="100"
            value={anticipo} onChange={e => setAnticipo(e.target.value)} className="input num" />
        </div>

        <fieldset>
          <legend className="label">Plazo</legend>
          <div className="flex flex-wrap gap-2">
            {PLAZOS.map(m => (
              <button key={m} type="button" onClick={() => setMeses(m)} aria-pressed={meses === m}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${meses === m
                  ? "bg-brand-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
                {m} meses
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-col justify-center rounded-xl bg-brand-50 px-5 py-4 sm:min-w-[220px]">
        <p className="text-sm text-brand-800">Pagarías al mes</p>
        <p className="num mt-1 font-display text-3xl font-semibold tracking-tight text-brand-900">{dinero(Math.round(cuota), moneda)}</p>
        <p className="mt-1 text-xs text-brand-800/80">Financias {dinero(Math.round(financiar), moneda)} en {meses} cuotas</p>
      </div>

      <p className="text-xs text-slate-500 sm:col-span-2">
        Cálculo referencial sin intereses. Tu asesor te confirma las condiciones de pago.
      </p>
    </div>
  );
}
