"use client";

import { useState } from "react";

export default function BotonFichaPdf({ propiedadId }) {
  const [estado, setEstado] = useState("reposo");
  const [blob, setBlob] = useState(null);
  const [mensaje, setMensaje] = useState("");
  const nombre = `ficha-propiedad-${propiedadId}.pdf`;

  async function preparar() {
    if (estado === "cargando") return;
    setEstado("cargando");
    setMensaje("");
    setBlob(null);
    try {
      const r = await fetch(`/api/admin/propiedades/${propiedadId}/ficha`, {
        cache: "no-store"
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.error || "No se pudo generar la ficha.");
      }
      setBlob(await r.blob());
    } catch (e) {
      setMensaje(e?.message || "No se pudo generar la ficha.");
    } finally {
      setEstado("reposo");
    }
  }

  function descargar() {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function compartir() {
    if (!blob) return;
    const archivo = new File([blob], nombre, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: "Ficha de propiedad" });
      } catch (e) {
        if (e?.name !== "AbortError") setMensaje("No se pudo compartir. Usa Descargar.");
      }
    } else {
      descargar();
      setMensaje("Este navegador no permite compartir archivos; se descargó el PDF.");
    }
  }

  const clase = "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-brand-600";

  return (
    <>
      {!blob ? (
        <button type="button" onClick={preparar} disabled={estado === "cargando"}
          className="text-sm font-semibold text-brand-600 disabled:opacity-60">
          {estado === "cargando" ? "Preparando PDF…" : "Ficha PDF"}
        </button>
      ) : (
        <span className="flex items-center gap-2">
          <button type="button" onClick={descargar} className={clase}>Descargar PDF</button>
          <button type="button" onClick={compartir} className={clase}>Compartir</button>
        </span>
      )}
      {mensaje && (
        <p role="status" className="basis-full text-sm text-red-600">{mensaje}</p>
      )}
    </>
  );
}
