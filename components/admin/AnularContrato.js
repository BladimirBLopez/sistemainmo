"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function AnularContrato({ id }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function anular() {
    if (enviando) return;
    if (motivo.trim().length < 3) return toast.error("Escribe el motivo (mínimo 3 letras)");
    setEnviando(true);
    try {
      const respuesta = await fetch(`/api/admin/contratos/${id}/anular`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo })
      });
      const r = await respuesta.json();
      if (!respuesta.ok) throw new Error(r.error || "No se pudo anular el contrato");
      toast.success(r.mensaje || "Contrato anulado");
      setAbierto(false);
      router.refresh();
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo anular el contrato");
    } finally {
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className="btn-ghost w-full px-3 py-2 text-sm">
        Anular contrato
      </button>
    );
  }

  return (
    <div className="card space-y-2">
      <label className="block text-sm font-semibold">Motivo de anulación *</label>
      <textarea rows={2} maxLength={500} value={motivo}
        onChange={e => setMotivo(e.target.value)} className="input" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={anular} disabled={enviando}
          className="btn-primary px-4 py-2 text-sm">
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
