"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import AnularContrato from "@/components/admin/AnularContrato";

export default function AccionesContrato({ id, estado }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });

  async function llamar(url, opciones, ok) {
    if (enviando) return;
    setEnviando(true);
    try {
      const r = await fetch(url, opciones);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo completar la acción");
      toast.success(d.mensaje || ok);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setEnviando(false);
    }
  }

  const generar = () =>
    llamar(`/api/admin/contratos/${id}/pdf`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
    }, "PDF generado");

  const subir = e => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!fd.get("archivo") || !fd.get("archivo").size)
      return toast.error("Elige el PDF firmado");
    llamar(`/api/admin/contratos/${id}/firmado`, { method: "POST", body: fd }, "Contrato firmado");
  };

  return (
    <div className="space-y-4">
      {estado === "borrador" && (
        <button className="btn-primary w-full" disabled={enviando} onClick={generar}>
          {enviando ? "Generando…" : "Generar PDF"}
        </button>
      )}
      {estado === "pendiente_firma" && (
        <form onSubmit={subir} className="card space-y-3">
          <p className="text-sm font-semibold">Subir PDF firmado (máx. 4 MB)</p>
          <input className="input" type="file" name="archivo" accept="application/pdf" />
          <input className="input" type="date" name="fecha_firma" defaultValue={hoy} max={hoy} />
          <button className="btn-primary w-full" disabled={enviando}>
            {enviando ? "Subiendo…" : "Confirmar firma"}
          </button>
        </form>
      )}
      {estado !== "anulado" && <AnularContrato id={id} />}
    </div>
  );
}
