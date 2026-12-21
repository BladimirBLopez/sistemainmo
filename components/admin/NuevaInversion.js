"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ofrecerInvitacion } from "@/components/admin/ofrecerInvitacion";
import { normalizarNumero } from "@/lib/normalizar-numero";

export default function NuevaInversion({ inversionistaId, proyectos }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  async function guardar(evento) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    try {
      const datos = Object.fromEntries(new FormData(evento.currentTarget).entries());
      for (const el of evento.currentTarget.elements) {
        if (el.name && el.inputMode === "decimal") datos[el.name] = normalizarNumero(el.value);
      }
      const respuesta = await fetch(`/api/admin/inversionistas/${inversionistaId}/inversiones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || "No se pudo guardar");
      toast.success("Inversión registrada");
      ofrecerInvitacion(resultado.invitacion);
      setAbierto(false);
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message || "Error al guardar");
    } finally {
      setGuardando(false);
    }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)} className="btn-primary">
        + Nueva inversión
      </button>
    );
  }

  return (
    <form onSubmit={guardar} className="space-y-4 rounded-xl bg-slate-50 p-4">
      <div>
        <label className="label">Proyecto *</label>
        <select name="proyecto_id" required defaultValue="" className="input">
          <option value="" disabled>Elige un proyecto</option>
          {proyectos.map(p => (
            <option key={String(p.id)} value={String(p.id)}>{p.nombre}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Tipo</label>
          <select name="tipo" defaultValue="participacion" className="input">
            <option value="participacion">Participación</option>
            <option value="prestamo">Préstamo</option>
            <option value="terreno">Terreno</option>
          </select>
        </div>
        <div>
          <label className="label">Moneda</label>
          <select name="moneda" defaultValue="BOB" className="input">
            <option value="BOB">Bolivianos (Bs)</option>
            <option value="USD">Dólares (USD)</option>
          </select>
        </div>
        <div>
          <label className="label">Monto pactado *</label>
          <input name="monto" type="text" inputMode="decimal" required className="input" />
        </div>
        <div>
          <label className="label">Porcentaje pactado (opcional)</label>
          <input name="porcentaje" type="text" inputMode="decimal" className="input" />
        </div>
        <div>
          <label className="label">Fecha del contrato</label>
          <input name="fecha_contrato" type="date" className="input" />
        </div>
      </div>
      <div>
        <label className="label">Notas internas</label>
        <textarea name="notas" rows={2} maxLength={2000} className="input" />
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={guardando} onClick={() => setAbierto(false)} className="btn-ghost px-5 py-3">
          Cancelar
        </button>
        <button type="submit" disabled={guardando} className="btn-primary px-6 py-3">
          {guardando ? "Guardando..." : "Registrar inversión"}
        </button>
      </div>
    </form>
  );
}
