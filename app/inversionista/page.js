"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FiLogOut, FiTrendingUp, FiArrowUpCircle, FiArrowDownCircle } from "react-icons/fi";

const dinero = (v, m) => Number(v||0).toLocaleString("es-BO",{minimumFractionDigits:2}) + " " + m;
const tipoBadge = { aporte: "bg-blue-50 text-blue-700", devolucion: "bg-orange-50 text-orange-700", ganancia: "bg-emerald-50 text-emerald-700" };
const estadoBadge = { vigente: "bg-blue-50 text-blue-700", liquidada: "bg-emerald-50 text-emerald-700", anulada: "bg-red-50 text-red-700" };

export default function InversionistaPortal() {
  const router = useRouter();
  const [data, setData] = useState(null);

  const cargar = useCallback(async () => {
    const r = await fetch("/api/inversionista/mis-inversiones");
    if (r.status === 401) return router.push("/inversionista/login");
    if (r.ok) setData(await r.json());
  }, [router]);
  useEffect(() => { cargar(); }, [cargar]);

  const salir = () => {
    document.cookie = "sistemainmo_inversionista_session=; path=/; max-age=0";
    router.push("/inversionista/login");
  };

  if (!data) return <div className="flex min-h-screen items-center justify-center"><p className="text-slate-400">Cargando...</p></div>;

  const totalInvertido = data.inversiones.reduce((acc, i) => { acc[i.moneda] = (acc[i.moneda]||0) + Number(i.aportado||0); return acc; }, {});
  const totalGanancias = data.inversiones.reduce((acc, i) => { acc[i.moneda] = (acc[i.moneda]||0) + Number(i.ganancias||0); return acc; }, {});

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-brand-900 px-4 py-4 text-white shadow-lg">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <h1 className="font-display text-lg font-bold">Mi portal de inversiones</h1>
          <button onClick={salir} className="flex items-center gap-1 text-sm text-brand-200 hover:text-white">
            <FiLogOut size={16} /> Salir
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-6 p-4">
        <div className="flex flex-wrap gap-3">
          {Object.entries(totalInvertido).map(([m, t]) => (
            <div key={"inv"+m} className="rounded-xl bg-blue-50 px-4 py-3">
              <p className="flex items-center gap-1 text-xs text-blue-600"><FiArrowUpCircle size={13} /> Invertido {m}</p>
              <p className="font-display text-xl font-bold text-blue-700">{dinero(t, m)}</p>
            </div>
          ))}
          {Object.entries(totalGanancias).map(([m, t]) => Number(t) > 0 && (
            <div key={"gan"+m} className="rounded-xl bg-emerald-50 px-4 py-3">
              <p className="flex items-center gap-1 text-xs text-emerald-600"><FiTrendingUp size={13} /> Ganancias {m}</p>
              <p className="font-display text-xl font-bold text-emerald-700">{dinero(t, m)}</p>
            </div>
          ))}
        </div>

        <h2 className="text-lg font-bold text-slate-900">Mis inversiones</h2>
        {data.inversiones.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">Sin inversiones registradas.</p>
        ) : (
          <div className="space-y-4">
            {data.inversiones.map(inv => (
              <div key={inv.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{inv.proyecto}</p>
                    <p className="text-xs text-slate-400">{inv.tipo} · {inv.fecha_contrato?.slice(0,10) || "sin contrato"}</p>
                  </div>
                  <span className={"rounded-full px-2 py-0.5 text-xs font-medium " + (estadoBadge[inv.estado]||"")}>{inv.estado}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-slate-400">Monto total</p>
                    <p className="font-semibold text-slate-800">{dinero(inv.monto, inv.moneda)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Aportado</p>
                    <p className="font-semibold text-blue-700">{dinero(inv.aportado, inv.moneda)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Ganancias</p>
                    <p className="font-semibold text-emerald-700">{dinero(inv.ganancias, inv.moneda)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Devuelto</p>
                    <p className="font-semibold text-orange-700">{dinero(inv.devuelto, inv.moneda)}</p>
                  </div>
                </div>
                {inv.porcentaje && <p className="mt-2 text-xs text-slate-500">Participación: {inv.porcentaje}%</p>}
                <div className="mt-3">
                  <p className="text-xs text-slate-400">Avance del proyecto</p>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-600 transition-all" style={{width: (inv.avance||0)+"%"}} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{inv.avance||0}% · {inv.proyecto_estado?.replaceAll("_"," ")}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        <h2 className="text-lg font-bold text-slate-900">Movimientos</h2>
        {data.movimientos.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">Sin movimientos registrados.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Proyecto</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Método</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {data.movimientos.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600">{m.fecha?.slice(0,10)}</td>
                    <td className="px-4 py-3 text-slate-800">{m.proyecto}</td>
                    <td className="px-4 py-3">
                      <span className={"rounded-full px-2 py-0.5 text-xs font-medium " + (tipoBadge[m.tipo]||"")}>{m.tipo}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{m.metodo}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">{dinero(m.monto, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
