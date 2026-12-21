"use client";

import { normalizarNumero } from "@/lib/normalizar-numero";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ofrecerInvitacion } from "@/components/admin/ofrecerInvitacion";
import { planCuotas } from "@/lib/plan-cuotas";
import Campo from "./Campo";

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
  return normalizarNumero(t);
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
      ofrecerInvitacion(resultado.invitacion);
      router.push("/admin/ventas");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo registrar la venta");
      setGuardando(false);
    }
  }

  const errPrecio = aviso.startsWith("El precio") ? aviso : "";
  const errInicial = aviso.startsWith("La inicial") ? aviso : "";
  const errPlan = aviso && !errPrecio && !errInicial ? aviso : "";

  return (
    <form onSubmit={guardar} className="space-y-6">
      <section className="card space-y-4">
        <h3 className="section-title">1. Qué se vende</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="v-origen" etiqueta="Propiedad o reserva *" className="sm:col-span-2"
            ayuda="Si eliges una reserva, el cliente y el anticipo se cargan solos.">
            <select id="v-origen" required className="input" value={origen}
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
            {reservas.length === 0 && propiedades.length === 0 && (
              <p className="mt-1.5 text-xs font-medium text-amber-700">
                No hay propiedades disponibles para venta ni reservas activas.
              </p>
            )}
          </Campo>
          <Campo id="v-cliente" etiqueta="Cliente (comprador) *" className="sm:col-span-2">
            <select id="v-cliente" required className="input" value={clienteId}
              disabled={!!reserva} onChange={e => setClienteId(e.target.value)}>
              <option value="">Elige un cliente</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.nombre_completo}</option>
              ))}
            </select>
          </Campo>
        </div>
      </section>

      <section className="card space-y-4">
        <h3 className="section-title">2. Cómo se paga</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="v-modalidad" etiqueta="Forma de pago *">
            <select id="v-modalidad" className="input" value={modalidad}
              onChange={e => setModalidad(e.target.value)}>
              {modalidades
                .filter(([v]) => v !== "reserva_anticipo" || reserva)
                .map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </Campo>
          <Campo id="v-precio" error={errPrecio}
            etiqueta={`Precio negociado (${moneda === "USD" ? "$us" : "Bs"})`}
            ayuda="Déjalo vacío para usar el precio de lista.">
            <input id="v-precio" inputMode="decimal" className="input num" value={precio}
              aria-invalid={errPrecio ? "true" : undefined}
              placeholder={propiedad ? propiedad.precio : "Precio de lista"}
              onChange={e => setPrecio(e.target.value)} />
          </Campo>
          {usaInicial && (
            <Campo id="v-inicial" etiqueta="Inicial" error={errInicial}>
              <input id="v-inicial" inputMode="decimal" className="input num" value={inicial}
                aria-invalid={errInicial ? "true" : undefined}
                placeholder="0.00" onChange={e => setInicial(e.target.value)} />
            </Campo>
          )}
          {usaCuotas && (
            <Campo id="v-cuotas" etiqueta="Cantidad de cuotas *">
              <input id="v-cuotas" inputMode="numeric" required className="input num"
                value={cuotas} onChange={e => setCuotas(e.target.value)} />
            </Campo>
          )}
          <Campo id="v-primer"
            etiqueta={modalidad === "contado" ? "Fecha del pago *"
              : modalidad === "credito_bancario" ? "Desembolso estimado *"
              : "Primera cuota vence *"}>
            <input id="v-primer" type="date" required className="input" value={primer}
              onChange={e => setPrimer(e.target.value)} />
          </Campo>
        </div>

        {(plan || errPlan) && (
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <h4 className="kpi-label">Plan de cobro</h4>
            {errPlan && (
              <p role="alert" className="text-sm font-medium text-red-700">{errPlan}</p>
            )}
            {plan && plan.length === 0 && (
              <p className="text-sm text-slate-500">Sin cuotas pendientes.</p>
            )}
            {plan && plan.length > 0 && (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>N°</th>
                      <th>Concepto</th>
                      <th>Vence</th>
                      <th className="text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.map(i => (
                      <tr key={i.numero}>
                        <td>{i.numero}</td>
                        <td>{conceptos[i.concepto] || i.concepto}</td>
                        <td>{fecha(i.vence_en)}</td>
                        <td className="num text-right">{dinero(i.monto, moneda)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3} className="font-semibold text-slate-900">Total de la venta</td>
                      <td className="num text-right font-semibold text-slate-900">
                        {dinero(precioFinal, moneda)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card space-y-4">
        <h3 className="section-title">3. Detalles</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="v-agente" etiqueta="Agente">
            <select id="v-agente" className="input" value={agenteId}
              onChange={e => setAgenteId(e.target.value)}>
              <option value="">Sin agente</option>
              {agentes.map(a => (
                <option key={a.id} value={a.id}>{a.nombre_completo}</option>
              ))}
            </select>
          </Campo>
          <Campo id="v-comision" etiqueta="Comisión (%)">
            <input id="v-comision" inputMode="decimal" className="input num" value={comision}
              placeholder="Opcional" onChange={e => setComision(e.target.value)} />
          </Campo>
          <Campo id="v-notas" etiqueta="Notas" className="sm:col-span-2">
            <textarea id="v-notas" rows={3} maxLength={1000} className="input" value={notas}
              onChange={e => setNotas(e.target.value)} />
          </Campo>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={guardando} className="btn-primary btn-lg">
          {guardando ? "Guardando..." : "Registrar venta"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-ghost btn-lg">
          Cancelar
        </button>
      </div>
    </form>
  );
}
