"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FiLogOut, FiCalendar, FiCheckCircle, FiClock, FiAlertCircle } from "react-icons/fi";

const dinero = (v, m) => Number(v||0).toLocaleString("es-BO",{minimumFractionDigits:2}) + " " + m;
const estadoBadge = {
  pendiente: "bg-yellow-50 text-yellow-700",
  pagada: "bg-emerald-50 text-emerald-700",
  verificado: "bg-emerald-50 text-emerald-700",
  vencida: "bg-red-50 text-red-700",
  activa: "bg-blue-50 text-blue-700",
  completada: "bg-emerald-50 text-emerald-700",
};

export default function ClientePortal() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("cuotas");

  const cargar = useCallback(async () => {
    const r = await fetch("/api/cliente/mis-datos");
    if (r.status === 401) return router.push("/cliente/login");
    if (r.ok) setData(await r.json());
  }, [router]);
  useEffect(() => { cargar(); }, [cargar]);

  const salir = async () => {
    document.cookie = "sistemainmo_cliente_session=; path=/; max-age=0";
    router.push("/cliente/login");
  };

  if (!data) return <div className="flex min-h-screen items-center justify-center"><p className="text-slate-400">Cargando...</p></div>;

  const cuotasPend = data.cuotas.filter(c => c.estado === "pendiente");
  const cuotasVenc = data.cuotas.filter(c => c.estado === "vencida");
  const totalPagado = data.pagos.filter(p => p.estado === "verificado").reduce((s, p) => { s[p.moneda] = (s[p.moneda]||0) + Number(p.monto||0); return s; }, {});

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-brand-900 px-4 py-4 text-white shadow-lg">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <h1 className="font-display text-lg font-bold">Mi portal</h1>
          <button onClick={salir} className="flex items-center gap-1 text-sm text-brand-200 hover:text-white">
            <FiLogOut size={16} /> Salir
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-6 p-4">
        {data.ventas.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Mis propiedades</h2>
            {data.ventas.map(v => (
              <div key={v.id} className="rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{v.propiedad}</p>
                    <p className="text-xs text-slate-400">{v.tipo} · {v.modalidad}</p>
                  </div>
                  <span className={"rounded-full px-2 py-0.5 text-xs font-medium " + (estadoBadge[v.estado]||"")}>{v.estado}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-sm">
                  <span className="text-slate-600">Precio: <strong>{dinero(v.precio, v.moneda)}</strong></span>
                  <span className="text-slate-600">Fecha: {v.fecha?.slice(0,10)}</span>
                </div>
                {v.proyecto && (
                  <div className="mt-3">
                    <p className="text-xs text-slate-400">Proyecto: {v.proyecto}</p>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-600 transition-all" style={{width: (v.avance_proyecto||0)+"%"}} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{v.avance_proyecto||0}% avance de obra</p>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}

        <div className="flex flex-wrap gap-3">
          {cuotasPend.length > 0 && (
            <div className="rounded-xl bg-yellow-50 px-4 py-3">
              <p className="flex items-center gap-1 text-xs text-yellow-600"><FiClock size={13} /> Cuotas pendientes</p>
              <p className="font-display text-xl font-bold text-yellow-700">{cuotasPend.length}</p>
            </div>
          )}
          {cuotasVenc.length > 0 && (
            <div className="rounded-xl bg-red-50 px-4 py-3">
              <p className="flex items-center gap-1 text-xs text-red-600"><FiAlertCircle size={13} /> Vencidas</p>
              <p className="font-display text-xl font-bold text-red-700">{cuotasVenc.length}</p>
            </div>
          )}
          {Object.entries(totalPagado).map(([m, t]) => (
            <div key={m} className="rounded-xl bg-emerald-50 px-4 py-3">
              <p className="flex items-center gap-1 text-xs text-emerald-600"><FiCheckCircle size={13} /> Pagado {m}</p>
              <p className="font-display text-xl font-bold text-emerald-700">{dinero(t, m)}</p>
            </div>
          ))}
        </div>

        <div className="flex gap-2 border-b">
          {["cuotas","pagos"].map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={"px-4 py-2 text-sm font-medium " + (tab===t ? "border-b-2 border-brand-600 text-brand-700" : "text-slate-400")}>
              {t === "cuotas" ? "Mis cuotas" : "Mis pagos"}
            </button>
          ))}
        </div>

        {tab === "cuotas" && (
          data.cuotas.length === 0
            ? <p className="py-8 text-center text-sm text-slate-400">Sin cuotas registradas.</p>
            : <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead className="border-b bg-slate-50 text-left text-xs text-slate-500">
                    <tr><th className="px-4 py-3">#</th><th className="px-4 py-3">Propiedad</th><th className="px-4 py-3">Vence</th><th className="px-4 py-3 text-right">Monto</th><th className="px-4 py-3">Estado</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.cuotas.map(c => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-600">{c.numero}</td>
                        <td className="px-4 py-3 text-slate-800">{c.propiedad}</td>
                        <td className="px-4 py-3 text-slate-600">{c.vence?.slice(0,10)}</td>
                        <td className="px-4 py-3 text-right font-semibold">{dinero(c.monto, c.moneda)}</td>
                        <td className="px-4 py-3"><span className={"rounded-full px-2 py-0.5 text-xs font-medium " + (estadoBadge[c.estado]||"")}>{c.estado}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
        )}

        {tab === "pagos" && (
          data.pagos.length === 0
            ? <p className="py-8 text-center text-sm text-slate-400">Sin pagos registrados.</p>
            : <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead className="border-b bg-slate-50 text-left text-xs text-slate-500">
                    <tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Método</th><th className="px-4 py-3">Referencia</th><th className="px-4 py-3 text-right">Monto</th><th className="px-4 py-3">Estado</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {data.pagos.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-600">{p.fecha?.slice(0,10)}</td>
                        <td className="px-4 py-3 text-slate-800">{p.metodo_pago}</td>
                        <td className="px-4 py-3 text-slate-500">{p.referencia || "—"}</td>
                        <td className="px-4 py-3 text-right font-semibold">{dinero(p.monto, p.moneda)}</td>
                        <td className="px-4 py-3"><span className={"rounded-full px-2 py-0.5 text-xs font-medium " + (estadoBadge[p.estado]||"")}>{p.estado}</span></td>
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
