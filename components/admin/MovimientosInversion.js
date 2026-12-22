"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { dinero, fecha } from "@/lib/formato";
import { normalizarNumero } from "@/lib/normalizar-numero";

const TIPOS = [["aporte", "Aporte"], ["devolucion", "Devolución"], ["ganancia", "Ganancia pagada"]];
const NOMBRE = Object.fromEntries(TIPOS);
const METODOS = [["transferencia", "Transferencia"], ["qr", "QR"], ["deposito", "Depósito"], ["efectivo", "Efectivo"]];

const NOMBRE_METODO = Object.fromEntries(METODOS);

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });

async function enviar(inversionId, cuerpo) {
  const r = await fetch(`/api/admin/inversiones/${inversionId}/movimientos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "No se pudo guardar");
  return d;
}

// Movimientos de una inversion: lista y "Registrar movimiento".
export default function MovimientosInversion({ inversionId, moneda, movimientos, vigente }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    if (ocupado) return;
    const f = new FormData(e.currentTarget);
    setOcupado(true);
    try {
      await enviar(inversionId, {
        tipo: f.get("tipo"),
        monto: normalizarNumero(String(f.get("monto") || "")),
        fecha: f.get("fecha"),
        metodo: f.get("metodo"),
        notas: String(f.get("notas") || "").trim() || null
      });
      toast.success("Movimiento registrado");
      setAbierto(false);
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message);
    } finally {
      setOcupado(false);
    }
  }

  async function anular(m) {
    if (ocupado || !window.confirm(`¿Anular ${NOMBRE[m.tipo]?.toLowerCase()} de ${dinero(m.monto, moneda)}?`)) return;
    setOcupado(true);
    try {
      await enviar(inversionId, { anular: m.id });
      toast.success("Movimiento anulado");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="space-y-3">
      {movimientos.length > 0 && (
        <ul className="divide-y divide-[#eef1f5] text-sm">
          {movimientos.map(m => (
            <li key={m.id} className={`flex items-center justify-between gap-3 py-2 ${m.estado === "anulado" ? "text-slate-400" : ""}`}>
              <div className="min-w-0">
                <p className="font-medium">{NOMBRE[m.tipo] || m.tipo}{m.estado === "anulado" ? " (anulado)" : ""}</p>
                <p className="text-xs text-slate-500">{fecha(m.fecha)} · {NOMBRE_METODO[m.metodo] || m.metodo}{m.notas ? ` · ${m.notas}` : ""}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className={`num font-semibold ${m.estado === "anulado" ? "line-through" : "text-slate-900"}`}>{dinero(m.monto, moneda)}</span>
                {m.estado === "registrado" && vigente && (
                  <button type="button" onClick={() => anular(m)} className="text-xs font-semibold text-red-700 hover:underline">Anular</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {vigente && !abierto && (
        <button type="button" onClick={() => setAbierto(true)} className="btn-ghost btn-sm">Registrar movimiento</button>
      )}

      {abierto && (
        <form onSubmit={guardar} className="space-y-3 rounded-lg bg-slate-50 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-600">
              Tipo
              <select name="tipo" className="input mt-1">{TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Monto ({moneda === "USD" ? "$us" : "Bs"})
              <input name="monto" inputMode="decimal" required placeholder="Ej: 15000" className="input mt-1" />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Fecha
              <input name="fecha" type="date" required defaultValue={hoy()} className="input mt-1" />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Método
              <select name="metodo" className="input mt-1">{METODOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-600">
            Nota (opcional)
            <input name="notas" maxLength={500} className="input mt-1" />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={ocupado} className="btn-primary btn-sm">{ocupado ? "Guardando…" : "Guardar"}</button>
            <button type="button" onClick={() => setAbierto(false)} className="btn-ghost btn-sm">Cancelar</button>
          </div>
        </form>
      )}
    </div>
  );
}
