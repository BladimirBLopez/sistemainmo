"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const metodos = [
  ["efectivo", "Efectivo"],
  ["qr", "QR"],
  ["transferencia", "Transferencia"],
  ["deposito", "Depósito"]
];
const etiqueta = "mb-2 block text-sm font-semibold";

export default function FormularioReserva({
  propiedades = [],
  clientes = [],
  agentes = []
}) {
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [propiedadId, setPropiedadId] = useState("");
  const propiedad = propiedades.find(p => p.id === propiedadId);
  const simbolo = propiedad?.moneda === "USD" ? "$us" : "Bs";

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    try {
      const datos = Object.fromEntries(
        new FormData(evento.currentTarget).entries()
      );
      datos.anticipo = String(datos.anticipo || "").trim().replace(",", ".");
      const respuesta = await fetch("/api/admin/reservas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo registrar la reserva");
      }
      toast.success(resultado.mensaje || "Reserva registrada");
      router.push("/admin/ventas?vista=reservas");
      router.refresh();
    } catch (fallo) {
      toast.error(
        fallo instanceof Error ? fallo.message : "No se pudo registrar la reserva"
      );
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-6">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="mb-4 text-lg font-bold text-slate-900">Reserva</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={etiqueta}>Propiedad *</label>
            <select name="propiedad_id" required className="input"
              value={propiedadId} onChange={e => setPropiedadId(e.target.value)}>
              <option value="">Elige una propiedad</option>
              {propiedades.map(p => (
                <option key={p.id} value={p.id}>
                  {p.titulo} ({p.moneda === "USD" ? "$us" : "Bs"} {p.precio})
                </option>
              ))}
            </select>
            {propiedades.length === 0 && (
              <p className="mt-2 text-xs text-amber-700">
                No hay propiedades disponibles para venta.
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className={etiqueta}>Cliente *</label>
            <select name="cliente_id" required className="input" defaultValue="">
              <option value="">Elige un cliente</option>
              {clientes.map(c => (
                <option key={c.id} value={c.id}>{c.nombre_completo}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={etiqueta}>Anticipo ({simbolo}) *</label>
            <input name="anticipo" required inputMode="decimal"
              placeholder="0.00" className="input" />
          </div>
          <div>
            <label className={etiqueta}>Método del anticipo</label>
            <select name="metodo_anticipo" className="input" defaultValue="efectivo">
              {metodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className={etiqueta}>Vence el *</label>
            <input name="vence_en" type="date" required className="input" />
          </div>
          <div>
            <label className={etiqueta}>Agente</label>
            <select name="agente_id" className="input" defaultValue="">
              <option value="">Sin agente</option>
              {agentes.map(a => (
                <option key={a.id} value={a.id}>{a.nombre_completo}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={etiqueta}>Notas</label>
            <textarea name="notas" rows={3} maxLength={1000} className="input" />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={guardando} className="btn-primary px-6 py-3">
          {guardando ? "Guardando..." : "Registrar reserva"}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-ghost px-6 py-3">
          Cancelar
        </button>
      </div>
    </form>
  );
}
