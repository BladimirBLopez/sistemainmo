"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function CrearContrato({ ventaId }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function crear(evento) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      const d = Object.fromEntries(new FormData(evento.currentTarget).entries());
      const respuesta = await fetch("/api/admin/contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...d, venta_id: String(ventaId) })
      });
      const r = await respuesta.json();
      if (!respuesta.ok) throw new Error(r.error || "No se pudo crear el contrato");
      toast.success(r.mensaje || "Contrato creado");
      router.push("/admin/contratos/" + r.id);
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : "No se pudo crear el contrato");
      setEnviando(false);
    }
  }

  if (!abierto) {
    return (
      <button type="button" onClick={() => setAbierto(true)}
        className="btn-primary mt-2 px-4 py-2 text-sm">
        Crear contrato
      </button>
    );
  }

  return (
    <form onSubmit={crear} className="mt-2 space-y-3 rounded-xl bg-slate-50 p-3">
      <div>
        <label className="mb-1 block text-sm font-semibold">Tipo *</label>
        <select name="tipo" className="input" defaultValue="promesa_compraventa">
          <option value="promesa_compraventa">Promesa de compraventa</option>
          <option value="compraventa">Compraventa</option>
        </select>
      </div>
      <div>
        <label className="mb-1 block text-sm font-semibold">Lugar de firma</label>
        <input name="lugar_firma" maxLength={120} className="input" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className="btn-primary px-4 py-2 text-sm">
          {enviando ? "Creando..." : "Crear borrador"}
        </button>
        <button type="button" onClick={() => setAbierto(false)}
          className="btn-ghost px-4 py-2 text-sm">
          Volver
        </button>
      </div>
    </form>
  );
}
