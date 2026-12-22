"use client";

import { normalizarNumero } from "@/lib/normalizar-numero";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const metodos = [
  ["efectivo", "Efectivo"],
  ["qr", "QR"],
  ["transferencia", "Transferencia"],
  ["deposito", "Depósito"]
];
const etiqueta = "mb-1 block text-sm font-semibold";

async function enviar(url, metodo, cuerpo, fallo) {
  const respuesta = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
  });
  const resultado = await respuesta.json();
  if (!respuesta.ok) throw new Error(resultado.error || fallo);
  return resultado;
}

// destacado: la proxima cuota a cobrar (boton principal); las
// demas muestran un boton discreto.
export function RegistrarPago({ ventaId, cuotaId, saldo, destacado = true }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const inicial = (Math.round(Number(saldo) * 100) / 100).toFixed(2);

  async function guardar(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      const d = Object.fromEntries(new FormData(evento.currentTarget).entries());
      const t = String(d.monto || "").trim();
      if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t))
        throw new Error("Escribe el monto sin punto de miles, por ejemplo 1500 o 1500,50");
      d.monto = normalizarNumero(t);
      const r = await enviar("/api/admin/pagos", "POST",
        { ...d, venta_id: ventaId, cuota_id: cuotaId },
        "No se pudo registrar el pago");
      toast.success(r.mensaje || "Pago registrado");
      setAbierto(false);
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo registrar el pago");
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className={`${destacado ? "btn-primary" : "btn-ghost"} btn-sm`}>
        Registrar pago
      </button>
    );
  }

  return (
    <form onSubmit={guardar} className="mt-2 space-y-3 rounded-xl bg-slate-50 p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className={etiqueta}>Monto *</label>
          <input name="monto" required inputMode="decimal"
            defaultValue={inicial} className="input" />
        </div>
        <div>
          <label className={etiqueta}>Método *</label>
          <select name="metodo" className="input" defaultValue="efectivo">
            {metodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className={etiqueta}>Fecha (vacío = hoy)</label>
          <input name="fecha_pago" type="date" className="input" />
        </div>
      </div>
      <div>
        <label className={etiqueta}>Notas</label>
        <input name="notas" maxLength={1000} className="input" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className="btn-primary px-4 py-2 text-sm">
          {enviando ? "Guardando..." : "Guardar pago"}
        </button>
        <button type="button" onClick={() => setAbierto(false)}
          className="btn-ghost px-4 py-2 text-sm">
          Volver
        </button>
      </div>
    </form>
  );
}

function Anular({ url, texto, exito, error }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function anular() {
    if (enviando) return;
    if (motivo.trim().length < 3) return toast.error("Escribe el motivo (mínimo 3 letras)");
    setEnviando(true);
    try {
      const r = await enviar(url, "PATCH", { accion: "anular", motivo }, error);
      toast.success(r.mensaje || exito);
      setAbierto(false);
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : error);
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className="text-xs font-semibold text-red-700 hover:underline">
        {texto}
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3">
      <label className="block text-sm font-semibold">Motivo *</label>
      <textarea rows={2} maxLength={500} value={motivo}
        onChange={e => setMotivo(e.target.value)} className="input" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={anular} disabled={enviando}
          className="btn-danger px-4 py-2 text-sm">
          {enviando ? "Anulando..." : "Confirmar anulación"}
        </button>
        <button type="button" onClick={() => setAbierto(false)}
          className="btn-ghost px-4 py-2 text-sm">
          Volver
        </button>
      </div>
    </div>
  );
}

export const AnularPago = ({ id }) => (
  <Anular url={`/api/admin/pagos/${id}`} texto="Anular pago"
    exito="Pago anulado" error="No se pudo anular el pago" />
);

export const AnularVenta = ({ id }) => (
  <Anular url={`/api/admin/ventas/${id}`} texto="Anular venta"
    exito="Venta anulada" error="No se pudo anular la venta" />
);
