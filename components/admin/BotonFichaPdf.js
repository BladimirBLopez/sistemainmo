"use client";

import { useEffect, useRef, useState } from "react";

const BASE = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";

function cargarPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${BASE}/pdf.min.js`;
    s.async = true;
    s.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${BASE}/pdf.worker.min.js`;
      resolve(window.pdfjsLib);
    };
    s.onerror = () => reject(new Error("No se pudo cargar el visor"));
    document.head.appendChild(s);
  });
}

export default function BotonFichaPdf({ propiedadId }) {
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [blob, setBlob] = useState(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const lienzo = useRef(null);
  const nombre = `ficha-propiedad-${propiedadId}.pdf`;

  async function cargar() {
    setCargando(true);
    setError("");
    setAviso("");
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
      setError(e?.message || "No se pudo generar la ficha.");
    } finally {
      setCargando(false);
    }
  }

  function abrir() {
    setAbierto(true);
    cargar();
  }

  function cerrar() {
    setAbierto(false);
    setBlob(null);
    setError("");
    setAviso("");
  }

  useEffect(() => {
    if (!abierto || !blob) return;
    let cancelado = false;
    (async () => {
      try {
        const lib = await cargarPdfJs();
        const datos = new Uint8Array(await blob.arrayBuffer());
        const pdf = await lib.getDocument({ data: datos }).promise;
        const cont = lienzo.current;
        if (!cont || cancelado) return;
        cont.innerHTML = "";
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        for (let n = 1; n <= pdf.numPages; n++) {
          const pagina = await pdf.getPage(n);
          if (cancelado) return;
          const base = pagina.getViewport({ scale: 1 });
          const escala = (Math.max(cont.clientWidth, 300) / base.width) * dpr;
          const vp = pagina.getViewport({ scale: escala });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          canvas.style.width = "100%";
          canvas.style.height = "auto";
          canvas.className = "mb-3 rounded bg-white shadow";
          cont.appendChild(canvas);
          await pagina.render({
            canvasContext: canvas.getContext("2d"),
            viewport: vp
          }).promise;
        }
      } catch {
        if (!cancelado)
          setAviso("No se pudo mostrar la vista previa, pero puedes descargar o compartir el PDF.");
      }
    })();
    return () => { cancelado = true; };
  }, [abierto, blob]);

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
        if (e?.name !== "AbortError") setAviso("No se pudo compartir. Usa Descargar.");
      }
    } else {
      descargar();
      setAviso("Este navegador no permite compartir archivos; se descargó el PDF.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className="text-sm font-semibold text-brand-600"
      >
        Ficha PDF
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista previa de la ficha"
          className="fixed inset-0 z-[70] flex flex-col bg-slate-100"
        >
          <div className="flex items-center justify-between bg-white px-4 py-3 shadow">
            <h2 className="font-bold text-slate-900">Ficha comercial</h2>
            <button
              type="button"
              onClick={cerrar}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700"
            >
              Cerrar
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 pb-32">
            {cargando && (
              <p className="py-10 text-center text-slate-500">Preparando ficha…</p>
            )}
            {error && (
              <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={cargar}
                  className="mt-3 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold"
                >
                  Reintentar
                </button>
              </div>
            )}
            {aviso && <p className="mb-3 text-sm text-amber-700">{aviso}</p>}
            <div ref={lienzo} className="mx-auto max-w-2xl" />
          </div>

          <div className="absolute inset-x-0 bottom-0 flex gap-3 bg-white p-4 pb-6 shadow-[0_-2px_8px_rgba(0,0,0,0.12)]">
            <button
              type="button"
              onClick={descargar}
              disabled={!blob}
              className="btn-primary flex-1 px-4 py-3 disabled:opacity-50"
            >
              Descargar
            </button>
            <button
              type="button"
              onClick={compartir}
              disabled={!blob}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
            >
              Compartir
            </button>
          </div>
        </div>
      )}
    </>
  );
}
