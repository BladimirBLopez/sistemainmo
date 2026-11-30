"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function BotonCancelarReserva({ id }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function cancelar() {
    if (enviando) return;
    setEnviando(true);
    try {
      const respuesta = await fetch(`/api/admin/reservas/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "cancelar", motivo })
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo cancelar la reserva");
      }
      toast.success(resultado.mensaje || "Reserva cancelada");
      setAbierto(false);
      router.refresh();
    } catch (fallo) {
      toast.error(
        fallo instanceof Error ? fallo.message : "No se pudo cancelar la reserva"
      );
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className="btn-ghost mt-3 px-4 py-2 text-sm">
        Cancelar reserva
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
      <label className="block text-sm font-semibold">Motivo (opcional)</label>
      <textarea rows={2} maxLength={500} value={motivo}
        onChange={e => setMotivo(e.target.value)} className="input" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={cancelar} disabled={enviando}
          className="btn-primary px-4 py-2 text-sm">
          {enviando ? "Cancelando..." : "Confirmar cancelación"}
        </button>
        <button type="button" onClick={() => setAbierto(false)}
          className="btn-ghost px-4 py-2 text-sm">
          Volver
        </button>
      </div>
    </div>
  );
}
