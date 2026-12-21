"use client";
import MenuCuenta from "@/components/MenuCuenta";
import { Indicadores } from "@/components/ui";
import { dinero, fecha } from "@/lib/formato";
import { estadoParaPropietario } from "@/lib/captacion-opciones";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FiHome, FiCreditCard, FiCalendar, FiCheck, FiClock, FiAlertCircle, FiPlus, FiImage } from "react-icons/fi";

// Estados que ve el cliente: cuotas (pagada, pendiente, vencida),
// pagos (registrado, anulado) y compras (activa, completada).
const ESTADOS = {
  pagada: ["Pagada", "badge-ok"],
  pendiente: ["Pendiente", "badge-warn"],
  vencida: ["Vencida", "badge-bad"],
  registrado: ["Recibido", "badge-ok"],
  anulado: ["Anulado", "badge-neutral"],
  activa: ["En curso", "badge-brand"],
  completada: ["Pagada", "badge-ok"]
};
const METODOS = { efectivo: "Efectivo", qr: "QR", transferencia: "Transferencia", deposito: "Depósito" };
const CONCEPTOS = { anticipo: "Anticipo", inicial: "Cuota inicial", cuota: "Cuota", desembolso_banco: "Desembolso del banco", pago_unico: "Pago único" };

const Estado = ({ e }) => {
  const [texto, clase] = ESTADOS[e] || [e, "badge-neutral"];
  return <span className={clase}>{texto}</span>;
};
const estadoIcon = (e) => {
  if (e === "pagada" || e === "registrado") return <FiCheck size={14} className="text-emerald-600" />;
  if (e === "vencida") return <FiAlertCircle size={14} className="text-red-600" />;
  return <FiClock size={14} className="text-amber-600" />;
};

// Suma por moneda: "$us 20.000 + Bs 1.500".
const sumaPorMoneda = (lista, valor) => {
  const t = {};
  for (const x of lista) t[x.moneda] = (t[x.moneda] || 0) + valor(x);
  return Object.entries(t).filter(([, v]) => v > 0).map(([m, v]) => dinero(v, m)).join(" + ") || "—";
};

export default function ClientePortal() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("cuotas");
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorCarga("");
    setData(null);

    try {
      const r = await fetch("/api/cliente/mis-datos", {
        cache: "no-store"
      });

      if (r.status === 401) {
        router.replace("/acceso");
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

  if (loading) return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" /></div>;
  if (errorCarga) return (
    <main className="card mx-auto mt-12 max-w-md space-y-4">
      <p role="alert">{errorCarga}</p>
      <button className="btn-primary" onClick={cargar}>
        Reintentar
      </button>
    </main>
  );

  if (!data) return null;

  const ventas = data.ventas || [];
  const pagos = data.pagos || [];
  const cuotas = data.cuotas || [];
  const propias = data.propiedades || [];

  const totalPagado = sumaPorMoneda(pagos.filter(p => p.estado === "registrado"), p => Number(p.monto || 0));
  const totalPendiente = sumaPorMoneda(cuotas, c => Number(c.monto || 0) - Number(c.pagado || 0));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-brand-50/30">
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">Mi Portal</h1>
            <p className="text-xs text-slate-400">{data.cliente?.nombre_completo || "Cliente"}</p>
          </div>
          <MenuCuenta />
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        {/* Propiedades que el cliente nos dio para vender o alquilar */}
        {(propias.length > 0 || ventas.length === 0) && (
          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">Mis propiedades</h2>
                <p className="text-xs text-slate-500">Las que nos confiaste para vender o alquilar.</p>
              </div>
              <Link href="/publicar" className="btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-sm">
                <FiPlus size={16} /> Publicar
              </Link>
            </div>

            {propias.length === 0 ? (
              <div className="card text-center">
                <p className="font-semibold text-slate-800">¿Quieres vender o alquilar un inmueble?</p>
                <p className="mt-1 text-sm text-slate-500">Envíanos los datos: lo revisamos, lo fotografiamos y lo publicamos por ti.</p>
                <Link href="/publicar" className="btn-primary mt-4 inline-flex">Publicar mi propiedad</Link>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {propias.map(p => {
                  const [texto, clase] = estadoParaPropietario(p.estado_publicacion, p.estado_comercial);
                  return (
                    <article key={p.id} className="card flex gap-4 !p-3">
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">
                        {p.foto
                          ? <img src={p.foto} alt="" className="h-full w-full object-cover" loading="lazy" />
                          : <FiImage size={22} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate font-semibold text-slate-900">{p.titulo}</p>
                          <span className={clase + " shrink-0 text-[10px]"}>{texto}</span>
                        </div>
                        <p className="truncate text-xs text-slate-500">{[p.zona, p.ciudad].filter(Boolean).join(", ")}</p>
                        <p className="mt-1 text-sm font-bold num text-slate-900">{dinero(p.precio, p.moneda)}</p>
                        {p.estado_publicacion === "pendiente" && (
                          <p className="mt-1 text-[11px] text-slate-500">Un asesor te contactará para verificarla.</p>
                        )}
                        {p.estado_publicacion === "publicada" && (
                          <Link href={`/propiedad/${p.id}`} className="mt-1 inline-block text-[11px] font-semibold text-brand-700 hover:underline">
                            Ver publicación →
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Compras: cuotas y pagos */}
        {ventas.length > 0 && (
        <section className="space-y-6">
        <h2 className="font-display text-lg font-bold text-slate-900">Mis compras</h2>
        <Indicadores items={[
          { titulo: "Pagado", valor: totalPagado, tono: "ok" },
          { titulo: "Por pagar", valor: totalPendiente, tono: "alerta" }
        ]} />

        {ventas.map(v => (
          <div key={v.id} className="card">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <FiHome size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold text-slate-900">{v.propiedad || "Propiedad"}</p>
                <p className="text-xs text-slate-400">{[v.proyecto, dinero(v.precio, v.moneda)].filter(Boolean).join(" · ")}</p>
              </div>
              <Estado e={v.estado} />
            </div>
            {v.avance_proyecto != null && (
              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                  <span>Avance del proyecto</span>
                  <span className="font-semibold num">{v.avance_proyecto}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-500 transition-all duration-500" style={{ width: v.avance_proyecto + "%" }} />
                </div>
              </div>
            )}
          </div>
        ))}

        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {[{k:"cuotas",l:"Cuotas",I:FiCalendar},{k:"pagos",l:"Pagos",I:FiCreditCard}].map(t => (
            <button key={t.k} onClick={() => setTab(t.k)} className={"flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition " + (tab === t.k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
              <t.I size={15} /> {t.l}
            </button>
          ))}
        </div>

        {tab === "cuotas" && (
          cuotas.length === 0 ? <div className="vacio">Sin cuotas programadas.</div> : (
            <div className="space-y-2">
              {cuotas.map(c => (
                <div key={c.id} className="card flex items-center justify-between !py-3.5">
                  <div className="flex items-center gap-3">
                    {estadoIcon(c.estado)}
                    <div>
                      <p className="text-sm font-medium text-slate-800">{CONCEPTOS[c.concepto] || "Cuota"} {c.concepto === "cuota" ? c.numero : ""}</p>
                      <p className="text-xs text-slate-400">Vence {fecha(c.vence)}{Number(c.pagado) > 0 && c.estado !== "pagada" ? ` · pagado ${dinero(c.pagado, c.moneda)}` : ""}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold num text-slate-900">{dinero(c.monto, c.moneda)}</p>
                    <Estado e={c.estado} />
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === "pagos" && (
          pagos.length === 0 ? <div className="vacio">Sin pagos registrados.</div> : (
            <div className="space-y-2">
              {pagos.map(p => (
                <div key={p.id} className="card flex items-center justify-between !py-3.5">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{METODOS[p.metodo] || "Pago"}</p>
                    <p className="text-xs text-slate-400">{fecha(p.fecha)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold num text-emerald-700">{dinero(p.monto, p.moneda)}</p>
                    <Estado e={p.estado} />
                  </div>
                </div>
              ))}
            </div>
          )
        )}
        </section>
        )}
      </main>
    </div>
  );
}
