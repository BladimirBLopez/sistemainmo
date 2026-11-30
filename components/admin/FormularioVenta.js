"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { planCuotas } from "@/lib/plan-cuotas";

const etiqueta = "mb-2 block text-sm font-semibold";
const modalidades = [
  ["contado", "Contado"],
  ["cuotas", "Cuotas"],
  ["reserva_anticipo", "Reserva + cuotas"],
  ["credito_bancario", "Crédito bancario"]
];
const conceptos = {
  anticipo: "Anticipo", inicial: "Inicial", pago_unico: "Pago único",
  desembolso_banco: "Desembolso del banco", cuota: "Cuota"
};
const montoOk = v => /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v);
const num = v => {
  const t = String(v || "").trim();
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) return "x";
  return t.replace(",", ".");
};
const fecha = v => v.split("-").reverse().join("/");
const dinero = (v, m) =>
  `${m === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function FormularioVenta({
  reservas = [], propiedades = [], clientes = [], agentes = [], hoy
}) {
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [origen, setOrigen] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [agenteId, setAgenteId] = useState("");
  const [modalidad, setModalidad] = useState("contado");
  const [precio, setPrecio] = useState("");
  const [inicial, setInicial] = useState("");
  const [cuotas, setCuotas] = useState("");
  const [primer, setPrimer] = useState("");
  const [comision, setComision] = useState("");
  const [notas, setNotas] = useState("");

  const reserva = origen.startsWith("r:")
    ? reservas.find(r => r.id === origen.slice(2)) : null;
  const propiedad = reserva
    ? { id: reserva.propiedad_id, precio: reserva.precio, moneda: reserva.moneda }
    : origen.startsWith("p:")
      ? propiedades.find(p => p.id === origen.slice(2)) : null;
  const moneda = propiedad?.moneda;
  const usaInicial = modalidad === "cuotas" || modalidad === "credito_bancario";
  const usaCuotas = modalidad === "cuotas" || modalidad === "reserva_anticipo";

  function elegirOrigen(valor) {
    setOrigen(valor);
    const r = valor.startsWith("r:") ? reservas.find(x => x.id === valor.slice(2)) : null;
    setClienteId(r ? r.cliente_id : "");
    setAgenteId(r?.agente_id || "");
    if (!r && modalidad === "reserva_anticipo") setModalidad("contado");
  }

  const precioFinal = num(precio) || propiedad?.precio || "";
  let plan = null;
  let aviso = "";
  if (propiedad && primer) {
    const ini = usaInicial ? num(inicial) : "";
    if (!montoOk(precioFinal)) aviso = "El precio no es válido.";
    else if (ini && !montoOk(ini)) aviso = "La inicial no es válida.";
    else {
      const r = planCuotas({
        modalidad, precioTotal: precioFinal,
        anticipo: reserva?.anticipo || "0", inicial: ini,
        numCuotas: usaCuotas ? Number(cuotas) : null,
        fechaVenta: hoy, primerVencimiento: primer
      });
      if (r.error) aviso = r.error;
      else plan = r.items.map(i =>
        i.concepto === "anticipo" && reserva
          ? { ...i, vence_en: reserva.fecha_reserva } : i);
    }
  }

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    if (!propiedad) return toast.error("Elige una propiedad o una reserva");
    if (aviso) return toast.error(aviso);
    setGuardando(true);
    try {
      const respuesta = await fetch("/api/admin/ventas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propiedad_id: propiedad.id,
          cliente_id: clienteId,
          reserva_id: reserva ? reserva.id : "",
          agente_id: agenteId,
          modalidad,
          precio_total: num(precio),
          inicial: usaInicial ? num(inicial) : "",
          num_cuotas: usaCuotas ? cuotas : "",
          primer_vencimiento: primer,
          comision_porcentaje: num(comision),
          notas
        })
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo registrar la venta");
      toast.success(resultado.mensaje || "Venta registrada");
      router.push("/admin/ventas");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo registrar la venta");
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-6">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-slate-900">Venta</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={etiqueta}>Propiedad o reserva *</label>
            <select required className="input" value={origen}
              onChange={e => elegirOrigen(e.target.value)}>
              <option value="">Elige una opción</option>
              {reservas.length > 0 && (
                <optgroup label="Reservas activas">
                  {reservas.map(r => (
                    <option key={r.id} value={`r:${r.id}`}>
                      {r.titulo} — {r.cliente} (anticipo {dinero(r.anticipo, r.moneda)})
                    </option>
                  ))}
                </optgroup>
              )}
              {propiedades.length > 0 && (
                <optgroup label="Disponibles">
                  {propiedades.map(p => (
                    <option key={p.id} value={`p:${p.id}`}>
                      {p.titulo} ({dinero(p.precio, p.moneda)})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={etiqueta}>Cliente (comprador) *</label>
            <select required className="input" value={clienteId} disabled={!!reserva}
              onChange={e => setClienteId(e.target.value)}>
              <option value="">Elige un cliente</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.nombre_completo}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={etiqueta}>Modalidad *</label>
            <select className="input" value={modalidad}
              onChange={e => setModalidad(e.target.value)}>
              {modalidades
                .filter(([v]) => v !== "reserva_anticipo" || reserva)
                .map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={etiqueta}>Precio negociado ({moneda === "USD" ? "$us" : "Bs"})</label>
            <input inputMode="decimal" className="input" value={precio}
              placeholder={propiedad ? propiedad.precio : "Precio de lista"}
              onChange={e => setPrecio(e.target.value)} />
          </div>
          {usaInicial && (
            <div>
              <label className={etiqueta}>Inicial</label>
              <input inputMode="decimal" className="input" value={inicial}
                placeholder="0.00" onChange={e => setInicial(e.target.value)} />
            </div>
          )}
          {usaCuotas && (
            <div>
              <label className={etiqueta}>Cantidad de cuotas *</label>
              <input inputMode="numeric" required className="input" value={cuotas}
                onChange={e => setCuotas(e.target.value)} />
            </div>
          )}
          <div>
            <label className={etiqueta}>
              {modalidad === "contado" ? "Fecha del pago *"
                : modalidad === "credito_bancario" ? "Desembolso estimado *"
                : "Primera cuota vence *"}
            </label>
            <input type="date" required className="input" value={primer}
              onChange={e => setPrimer(e.target.value)} />
          </div>
          <div>
            <label className={etiqueta}>Agente</label>
            <select className="input" value={agenteId}
              onChange={e => setAgenteId(e.target.value)}>
              <option value="">Sin agente</option>
              {agentes.map(a => (
                <option key={a.id} value={a.id}>{a.nombre_completo}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={etiqueta}>Comisión (%)</label>
            <input inputMode="decimal" className="input" value={comision}
              placeholder="Opcional" onChange={e => setComision(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className={etiqueta}>Notas</label>
            <textarea rows={3} maxLength={1000} className="input" value={notas}
              onChange={e => setNotas(e.target.value)} />
          </div>
        </div>
      </section>

      {(plan || aviso) && (
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-lg font-bold text-slate-900">Plan de cobro</h3>
          {aviso && <p className="text-sm text-red-700">{aviso}</p>}
          {plan && plan.length === 0 && (
            <p className="text-sm text-slate-500">Sin cuotas pendientes.</p>
          )}
          {plan && plan.length > 0 && (
            <div className="space-y-2 text-sm">
              {plan.map(i => (
                <div key={i.numero} className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                  <span>{i.numero}. {conceptos[i.concepto] || i.concepto} · {fecha(i.vence_en)}</span>
                  <span className="font-medium text-slate-900">{dinero(i.monto, moneda)}</span>
                </div>
              ))}
              <p className="pt-1 font-semibold text-slate-900">
                Total: {dinero(precioFinal, moneda)}
              </p>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={guardando} className="btn-primary px-6 py-3">
          {guardando ? "Guardando..." : "Registrar venta"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-ghost px-6 py-3">
          Cancelar
        </button>
      </div>
    </form>
  );
}
