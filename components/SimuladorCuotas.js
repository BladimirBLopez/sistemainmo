"use client";

import { simboloMoneda } from "@/lib/formato";
import { useState } from "react";

const formatoNum = (n) =>
  Number(n).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

export default function SimuladorCuotas({ precio, moneda, propiedadId, titulo }) {
  const [enganche, setEnganche] = useState("");
  const [plazo, setPlazo] = useState("12");
  const [resultado, setResultado] = useState(null);

  const mon = simboloMoneda(moneda);
  const precioNum = Number(precio);

  function calcular(e) {
    e.preventDefault();
    const eng = Number(enganche) || 0;
    if (eng < 0 || eng >= precioNum) return;
    const resto = precioNum - eng;
    const meses = Number(plazo);
    const cuotaMensual = resto / meses;
    setResultado({
      enganche: eng,
      resto,
      meses,
      cuota: cuotaMensual
    });
  }

  const plazos = [6, 12, 18, 24, 36, 48, 60];

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">
        Simulador de cuotas
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Calculá cuánto pagarías al mes
      </p>

      <form onSubmit={calcular} className="mt-4 space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Precio total
          </label>
          <p className="text-xl font-bold text-brand-700">
            {mon} {formatoNum(precioNum)}
          </p>
        </div>

        <div>
          <label htmlFor="enganche" className="mb-1.5 block text-sm font-medium text-slate-700">
            Enganche / anticipo ({mon})
          </label>
          <input
            id="enganche"
            type="number"
            inputMode="decimal"
            min="0"
            max={precioNum - 1}
            step="0.01"
            value={enganche}
            onChange={(e) => { setEnganche(e.target.value); setResultado(null); }}
            placeholder="0.00"
            className="input"
          />
        </div>

        <div>
          <label htmlFor="plazo" className="mb-1.5 block text-sm font-medium text-slate-700">
            Plazo en meses
          </label>
          <select
            id="plazo"
            value={plazo}
            onChange={(e) => { setPlazo(e.target.value); setResultado(null); }}
            className="input"
          >
            {plazos.map((m) => (
              <option key={m} value={m}>{m} meses</option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn-primary w-full">
          Calcular cuota
        </button>
      </form>

      {resultado && (
        <div className="mt-5 space-y-3 rounded-xl bg-brand-50 p-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Enganche</span>
            <span className="font-semibold text-slate-900">
              {mon} {formatoNum(resultado.enganche)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Financiar</span>
            <span className="font-semibold text-slate-900">
              {mon} {formatoNum(resultado.resto)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Plazo</span>
            <span className="font-semibold text-slate-900">
              {resultado.meses} meses
            </span>
          </div>
          <hr className="border-brand-200" />
          <div className="flex justify-between">
            <span className="font-bold text-slate-900">Cuota mensual</span>
            <span className="text-xl font-display font-semibold text-brand-700">
              {mon} {formatoNum(resultado.cuota)}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            * Simulación referencial sin intereses. Las condiciones pueden variar.
          </p>
        </div>
      )}
    </div>
  );
}
