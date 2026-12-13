"use client";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiChevronDown, FiChevronUp } from "react-icons/fi";

const dinero = (v, m) => Number(v||0).toLocaleString("es-BO",{minimumFractionDigits:2,maximumFractionDigits:2}) + " " + m;

export default function ComisionesPage() {
  const [data, setData] = useState([]);
  const [abierto, setAbierto] = useState(null);
  const cargar = useCallback(async () => {
    const r = await fetch("/api/admin/comisiones");
    if (r.ok) setData(await r.json());
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const totalBOB = data.reduce((s, a) => s + Number(a.comision_bob || 0), 0);
  const totalUSD = data.reduce((s, a) => s + Number(a.comision_usd || 0), 0);

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <h2 className="text-2xl font-black text-slate-900">Comisiones de asesores</h2>

        <div className="flex flex-wrap gap-3">
          {totalBOB > 0 && (
            <div className="rounded-xl bg-emerald-50 px-4 py-3">
              <p className="text-xs text-emerald-500">Total comisiones BOB</p>
              <p className="font-display text-xl font-bold text-emerald-700">{dinero(totalBOB, "BOB")}</p>
            </div>
          )}
          {totalUSD > 0 && (
            <div className="rounded-xl bg-emerald-50 px-4 py-3">
              <p className="text-xs text-emerald-500">Total comisiones USD</p>
              <p className="font-display text-xl font-bold text-emerald-700">{dinero(totalUSD, "USD")}</p>
            </div>
          )}
        </div>

        {data.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">Sin asesores registrados.</p>
        ) : (
          <div className="space-y-3">
            {data.map(a => (
              <div key={a.agente_id} className="rounded-2xl bg-white shadow-sm">
                <button className="flex w-full items-center justify-between p-5 text-left" onClick={() => setAbierto(abierto === a.agente_id ? null : a.agente_id)}>
                  <div>
                    <p className="font-semibold text-slate-900">{a.nombre_completo}</p>
                    <p className="text-sm text-slate-400">{a.email} · {a.total_ventas} venta{a.total_ventas !== 1 ? "s" : ""}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      {Number(a.comision_bob) > 0 && <p className="text-sm font-bold text-emerald-700">{dinero(a.comision_bob, "BOB")}</p>}
                      {Number(a.comision_usd) > 0 && <p className="text-sm font-bold text-emerald-700">{dinero(a.comision_usd, "USD")}</p>}
                      {Number(a.comision_bob) === 0 && Number(a.comision_usd) === 0 && <p className="text-sm text-slate-400">Sin comisiones</p>}
                    </div>
                    {abierto === a.agente_id ? <FiChevronUp size={18} className="text-slate-400" /> : <FiChevronDown size={18} className="text-slate-400" />}
                  </div>
                </button>
                {abierto === a.agente_id && a.ventas && (
                  <div className="border-t px-5 pb-5">
                    <table className="mt-3 w-full text-sm">
                      <thead className="text-left text-xs text-slate-400">
                        <tr>
                          <th className="pb-2">Fecha</th>
                          <th className="pb-2">Propiedad</th>
                          <th className="pb-2 text-right">Precio</th>
                          <th className="pb-2 text-right">%</th>
                          <th className="pb-2 text-right">Comisión</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {a.ventas.map((v, i) => (
                          <tr key={i}>
                            <td className="py-2 text-slate-600">{v.fecha?.slice(0,10) || "—"}</td>
                            <td className="py-2 text-slate-800">{v.propiedad || "—"}</td>
                            <td className="py-2 text-right text-slate-600">{dinero(v.precio, v.moneda)}</td>
                            <td className="py-2 text-right text-slate-500">{v.comision_pct || 0}%</td>
                            <td className="py-2 text-right font-semibold text-emerald-700">{dinero(Number(v.precio||0) * (v.comision_pct||0) / 100, v.moneda)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </PanelShell>
  );
}
