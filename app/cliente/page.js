"use client";
import { Encabezado, Pestanas } from "@/components/ui";
import ConsultaWhatsapp from "@/components/panel/ConsultaWhatsapp";
import { dinero, fecha } from "@/lib/formato";
import { estadoParaPropietario } from "@/lib/captacion-opciones";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { LuHouse, LuCheck, LuClock, LuCircleAlert, LuPlus, LuImage, LuCircleCheck, LuWallet } from "react-icons/lu";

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
  const [Icono, clase] = e === "pagada" || e === "registrado"
    ? [LuCheck, "bg-emerald-50 text-emerald-600"]
    : e === "vencida" ? [LuCircleAlert, "bg-red-50 text-red-600"]
    : e === "anulado" ? [LuCircleAlert, "bg-slate-100 text-slate-400"]
    : [LuClock, "bg-amber-50 text-amber-600"];
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${clase}`}>
      <Icono size={16} aria-hidden="true" />
    </span>
  );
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

  if (loading) return <div className="flex justify-center py-24" aria-label="Cargando"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" /></div>;
  if (errorCarga) return (
    <div className="card mx-auto mt-8 max-w-md space-y-4">
      <p role="alert">{errorCarga}</p>
      <button className="btn-primary" onClick={cargar}>
        Reintentar
      </button>
    </div>
  );

  if (!data) return null;

  const ventas = data.ventas || [];
  const pagos = data.pagos || [];
  const cuotas = data.cuotas || [];
  const propias = data.propiedades || [];

  const totalPagado = sumaPorMoneda(pagos.filter(p => p.estado === "registrado"), p => Number(p.monto || 0));
  const totalPendiente = sumaPorMoneda(cuotas, c => Number(c.monto || 0) - Number(c.pagado || 0));

  const nombre = (data.cliente?.nombre_completo || "").trim().split(/\s+/)[0];
  // La cuota que toca pagar: la vencida más antigua o la siguiente.
  const proxima = cuotas.find(c => c.estado === "vencida") || cuotas.find(c => c.estado !== "pagada");
  const descripcion = ventas.length && propias.length
    ? "Tus compras y tus inmuebles, al día."
    : ventas.length
      ? "Tu compra, tus cuotas y tus pagos, al día."
      : "Los inmuebles que nos confiaste y en qué estado están.";

  return (
    <>
      <Encabezado titulo={nombre ? `Hola, ${nombre}` : "Mi portal"} descripcion={descripcion} />

      {/* Propiedades que el cliente nos dio para vender o alquilar */}
      {(propias.length > 0 || ventas.length === 0) && (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="section-title">Mis propiedades</h2>
              <p className="text-xs text-slate-500">Las que nos confiaste para vender o alquilar.</p>
            </div>
            <Link href="/publicar" className="btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-sm">
              <LuPlus size={16} /> Publicar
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
                        : <LuImage size={22} />}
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
      <section className="space-y-4">
      <h2 className="section-title">Mis compras</h2>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <aside className="space-y-4 lg:sticky lg:top-20 lg:order-2">
      {proxima && (
        <div className={`rounded-2xl p-5 ${proxima.estado === "vencida" ? "bg-red-50 ring-1 ring-red-100" : "bg-brand-700 text-white"}`}>
          <p className={`text-sm ${proxima.estado === "vencida" ? "font-medium text-red-700" : "text-brand-100"}`}>
            {proxima.estado === "vencida" ? "Tienes una cuota vencida" : "Tu próxima cuota"}
          </p>
          <p className={`num mt-1 font-display text-3xl font-semibold tracking-tight ${proxima.estado === "vencida" ? "text-red-800" : ""}`}>
            {dinero(Number(proxima.monto) - Number(proxima.pagado || 0), proxima.moneda)}
          </p>
          <p className={`mt-1 text-sm ${proxima.estado === "vencida" ? "text-red-700" : "text-brand-100"}`}>
            {CONCEPTOS[proxima.concepto] || "Cuota"} {proxima.concepto === "cuota" ? proxima.numero : ""} · vence el {fecha(proxima.vence)}
          </p>
        </div>
      )}

      <dl className="card divide-y divide-slate-100 !py-2">
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="flex items-center gap-2 text-sm text-slate-500"><LuCircleCheck size={16} className="text-emerald-600" aria-hidden="true" /> Pagado</dt>
          <dd className="num text-right font-semibold text-emerald-700">{totalPagado}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <dt className="flex items-center gap-2 text-sm text-slate-500"><LuWallet size={16} className="text-amber-600" aria-hidden="true" /> Por pagar</dt>
          <dd className="num text-right font-semibold text-slate-900">{totalPendiente}</dd>
        </div>
      </dl>

      {ventas.map(v => (
        <div key={v.id} className="card">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <LuHouse size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display font-semibold text-slate-900">{v.propiedad || "Propiedad"}</p>
              <p className="text-xs text-slate-500">{[v.proyecto, dinero(v.precio, v.moneda)].filter(Boolean).join(" · ")}</p>
            </div>
            <Estado e={v.estado} />
          </div>
          {v.avance_proyecto != null && (
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                <span>Avance de la obra</span>
                <span className="num font-semibold">{v.avance_proyecto}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gold-500" style={{ width: v.avance_proyecto + "%" }} />
              </div>
            </div>
          )}
        </div>
      ))}
      </aside>

      <div className="min-w-0 space-y-4 lg:order-1">
      <Pestanas items={[["cuotas", "Cuotas"], ["pagos", "Pagos"]]} activa={tab} alCambiar={setTab} />

      {tab === "cuotas" && (
        cuotas.length === 0 ? <div className="vacio">Sin cuotas programadas.</div> : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            {cuotas.map(c => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {estadoIcon(c.estado)}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{CONCEPTOS[c.concepto] || "Cuota"} {c.concepto === "cuota" ? c.numero : ""}</p>
                    <p className="text-xs text-slate-400">Vence {fecha(c.vence)}{Number(c.pagado) > 0 && c.estado !== "pagada" ? ` · pagado ${dinero(c.pagado, c.moneda)}` : ""}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num text-sm font-semibold text-slate-900">{dinero(c.monto, c.moneda)}</p>
                  <Estado e={c.estado} />
                </div>
              </li>
            ))}
          </ul>
        )
      )}

      {tab === "pagos" && (
        pagos.length === 0 ? <div className="vacio">Sin pagos registrados.</div> : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            {pagos.map(p => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  {estadoIcon(p.estado)}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{METODOS[p.metodo] || "Pago"}</p>
                    <p className="text-xs text-slate-400">{fecha(p.fecha)}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num text-sm font-semibold text-emerald-700">{dinero(p.monto, p.moneda)}</p>
                  <Estado e={p.estado} />
                </div>
              </li>
            ))}
          </ul>
        )
      )}
      </div>
      </div>
      </section>
      )}

      <ConsultaWhatsapp
        pregunta={ventas.length ? "¿Tienes una duda sobre tu compra o tus cuotas?" : "¿Tienes una duda sobre tu inmueble?"}
        mensaje={`Hola, soy ${data.cliente?.nombre_completo || "cliente"}. Tengo una consulta.`}
      />
    </>
  );
}
