"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { fecha } from "@/lib/formato";

// "Marcar pagada" / "Pagada el ..." (con opcion de deshacer).
export default function BotonPagoComision({ ventaId, pagadaEn }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);

  async function cambiar(pagada) {
    if (ocupado) return;
    setOcupado(true);
    try {
      const r = await fetch("/api/admin/comisiones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ venta_id: ventaId, pagada })
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(datos.error || "No se pudo guardar");
      toast.success(pagada ? "Comisión marcada como pagada" : "Comisión vuelve a por pagar");
      router.refresh();
    } catch (fallo) {
      toast.error(fallo.message);
    } finally {
      setOcupado(false);
    }
  }

  if (pagadaEn) {
    return (
      <span className="flex items-center gap-2">
        <span className="badge-ok">Pagada el {fecha(pagadaEn)}</span>
        <button type="button" disabled={ocupado} onClick={() => cambiar(false)}
          className="text-xs text-slate-500 underline-offset-2 hover:underline">
          Deshacer
        </button>
      </span>
    );
  }

  return (
    <button type="button" disabled={ocupado} onClick={() => cambiar(true)} className="btn-ghost btn-sm">
      {ocupado ? "Guardando…" : "Marcar pagada"}
    </button>
  );
}
