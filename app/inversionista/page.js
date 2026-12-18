"use client";
import BotonSalir from "@/components/BotonSalir";
import { dinero } from "@/lib/formato";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FiTrendingUp, FiDollarSign, FiArrowUpRight, FiArrowDownLeft, FiPieChart } from "react-icons/fi";

const movTipo = { aporte:"Aporte", ganancia:"Ganancia", devolucion:"Devolución", retiro:"Retiro" };
const movIcon = (t) => {
  if (t === "aporte") return <FiArrowUpRight size={14} className="text-brand-500" />;
  if (t === "ganancia") return <FiArrowUpRight size={14} className="text-emerald-500" />;
  return <FiArrowDownLeft size={14} className="text-amber-500" />;
};

export default function InversionistaPortal() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorCarga("");
    setData(null);

    try {
      const r = await fetch("/api/inversionista/mis-inversiones", {
        cache: "no-store"
      });

      if (r.status === 401) {
        const respuesta = await r.json();

        const destino =
          respuesta.destino === "/acceso?seleccionar=1"
            ? respuesta.destino
            : "/inversionista/login";

        router.replace(destino);
        return;
      }

      if (!r.ok) throw new Error("carga_fallida");

      setData(await r.json());
    } catch {
      setErrorCarga("No se pudo cargar el portal.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { cargar(); }, [cargar]);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-gold-200 border-t-gold-500" /></div>;
  if (errorCarga) return (
    <main className="card mx-auto mt-12 max-w-md space-y-4">
      <p role="alert">{errorCarga}</p>
      <button className="btn-primary" onClick={cargar}>
        Reintentar
      </button>
    </main>
  );

  if (!data) return null;

  const inversiones = data.inversiones || [];
  const movimientos = data.movimientos || [];
  const totalInvertido = inversiones.reduce((s, i) => s + Number(i.monto||0), 0);
  const totalAportado = inversiones.reduce((s, i) => s + Number(i.aportado||0), 0);
  const totalGanancias = inversiones.reduce((s, i) => s + Number(i.ganancias||0), 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-gold-50/30">
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">Mis Inversiones</h1>
            <p className="text-xs text-slate-400">{data.inversionista?.nombre || "Inversionista"}</p>
          </div>
          <BotonSalir
            apiUrl="/api/inversionista/logout"
            redirectUrl={data.accesoCentral ? "/acceso" : "/inversionista/login"}
            compacto
          />
        </div>
      </header>

      {data.accesoCentral && (
      <nav className="mx-auto max-w-5xl px-4 py-2 text-right">
        <a
          href="/acceso?seleccionar=1"
          className="text-sm font-medium text-brand-700 hover:underline"
        >
          Cambiar espacio
        </a>
      </nav>
      )}



      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card border-l-4 border-gold-400">
            <p className="kpi-label">Total invertido</p>
            <p className="kpi-valor">{dinero(totalInvertido)}</p>
          </div>
          <div className="card border-l-4 border-brand-400">
            <p className="kpi-label">Total aportado</p>
            <p className="kpi-valor text-brand-700">{dinero(totalAportado)}</p>
          </div>
          <div className="card border-l-4 border-emerald-400">
            <p className="kpi-label">Ganancias</p>
            <p className="kpi-valor text-emerald-700">{dinero(totalGanancias)}</p>
          </div>
        </div>

        <div>
          <h2 className="font-display text-base font-bold text-slate-900 mb-4">Inversiones activas</h2>
          {inversiones.length === 0 ? (
            <div className="vacio">Sin inversiones registradas.</div>
          ) : (
            <div className="space-y-3">
              {inversiones.map(inv => (
                <div key={inv.id} className="card">
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-600">
                      <FiPieChart size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-semibold text-slate-900">{inv.proyecto_nombre || "Proyecto"}</p>
                      <p className="text-xs text-slate-400">{inv.tipo || "Inversión"} · {inv.porcentaje ? inv.porcentaje + "%" : ""}</p>
                    </div>
                    <span className={"badge-" + (inv.estado === "activa" ? "ok" : inv.estado === "completada" ? "brand" : "neutral")}>{inv.estado}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Monto</p>
                      <p className="mt-1 text-sm font-bold num text-slate-900">{dinero(inv.monto, inv.moneda)}</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-3 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-emerald-500">Aportado</p>
                      <p className="mt-1 text-sm font-bold num text-emerald-700">{dinero(inv.aportado, inv.moneda)}</p>
                    </div>
                    <div className="rounded-xl bg-gold-50 p-3 text-center">
                      <p className="text-[10px] uppercase tracking-wider text-gold-500">Ganancias</p>
                      <p className="mt-1 text-sm font-bold num text-gold-700">{dinero(inv.ganancias, inv.moneda)}</p>
                    </div>
                  </div>
                  {inv.avance_porcentaje != null && (
                    <div className="mt-4">
                      <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                        <span>Avance del proyecto</span>
                        <span className="font-semibold num">{inv.avance_porcentaje}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-gold-400 transition-all duration-500" style={{ width: inv.avance_porcentaje + "%" }} />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="font-display text-base font-bold text-slate-900 mb-4">Movimientos recientes</h2>
          {movimientos.length === 0 ? (
            <div className="vacio">Sin movimientos registrados.</div>
          ) : (
            <div className="space-y-2">
              {movimientos.map(m => (
                <div key={m.id} className="card flex items-center justify-between !py-3.5">
                  <div className="flex items-center gap-3">
                    {movIcon(m.tipo)}
                    <div>
                      <p className="text-sm font-medium text-slate-800">{movTipo[m.tipo] || m.tipo}</p>
                      <p className="text-xs text-slate-400">{m.fecha?.slice(0,10) || "—"} · {m.metodo || ""}</p>
                    </div>
                  </div>
                  <p className={"text-sm font-bold num " + (m.tipo === "ganancia" ? "text-emerald-700" : m.tipo === "aporte" ? "text-brand-700" : "text-amber-700")}>
                    {dinero(m.monto, m.moneda)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
