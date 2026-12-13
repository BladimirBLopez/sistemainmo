"use client";
import { useState, useEffect, useCallback } from "react";
import PanelShell from "@/components/admin/PanelShell";
import { FiChevronDown, FiChevronUp, FiDollarSign } from "react-icons/fi";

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
        <div>
          <h2 className="page-title">Comisiones de asesores</h2>
          <p className="page-sub">Comisiones generadas por ventas activas y completadas</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {totalBOB > 0 && (
            <div className="card border-l-4 border-emerald-400">
              <p className="kpi-label">Total comisiones BOB</p>
              <p className="kpi-valor text-emerald-700">{dinero(totalBOB, "BOB")}</p>
            </div>
          )}
          {totalUSD > 0 && (
            <div className="card border-l-4 border-emerald-400">
              <p className="kpi-label">Total comisiones USD</p>
              <p className="kpi-valor text-emerald-700">{dinero(totalUSD, "USD")}</p>
            </div>
          )}
        </div>

        {data.length === 0 ? (
          <div className="vacio">Sin asesores registrados.</div>
        ) : (
          <div className="space-y-3">
            {data.map(a => (
              <div key={a.agente_id} className="card !p-0 overflow-hidden">
                <button className="flex w-full items-center justify-between p-5 text-left transition hover:bg-slate-50/50" onClick={() => setAbierto(abierto === a.agente_id ? null : a.agente_id)}>
                  <div className="flex items-center gap-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <FiDollarSign size={18} />
                    </span>
                    <div>
                      <p className="font-display font-semibold text-slate-900">{a.nombre_completo}</p>
                      <p className="text-xs text-slate-400">{a.email} · {a.total_ventas} venta{a.total_ventas !== 1 ? "s" : ""}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      {Number(a.comision_bob) > 0 && <p className="text-sm font-bold num text-emerald-700">{dinero(a.comision_bob, "BOB")}</p>}
                      {Number(a.comision_usd) > 0 && <p className="text-sm font-bold num text-emerald-700">{dinero(a.comision_usd, "USD")}</p>}
                      {Number(a.comision_bob) === 0 && Number(a.comision_usd) === 0 && <p className="text-sm text-slate-400">Sin comisiones</p>}
                    </div>
                    {abierto === a.agente_id ? <FiChevronUp size={18} className="text-slate-400" /> : <FiChevronDown size={18} className="text-slate-400" />}
                  </div>
                </button>
                {abierto === a.agente_id && a.ventas && (
                  <div className="border-t border-slate-100 bg-slate-50/30 px-5 pb-5">
                    <table className="tabla mt-2">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Propiedad</th>
                          <th className="text-right">Precio</th>
                          <th className="text-right">%</th>
                          <th className="text-right">Comisión</th>
                        </tr>
                      </thead>
                      <tbody>
                        {a.ventas.map((v, i) => (
                          <tr key={i}>
                            <td className="num">{v.fecha?.slice(0,10) || "—"}</td>
                            <td className="font-medium text-slate-800">{v.propiedad || "—"}</td>
                            <td className="text-right num">{dinero(v.precio, v.moneda)}</td>
                            <td className="text-right text-slate-500">{v.comision_pct || 0}%</td>
                            <td className="text-right font-semibold num text-emerald-700">{dinero(Number(v.precio||0) * (v.comision_pct||0) / 100, v.moneda)}</td>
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