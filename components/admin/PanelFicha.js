"use client";

import { useEffect, useRef, useState } from "react";
import HojaInferior from "@/components/HojaInferior";

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";

function cargarPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${PDFJS}/pdf.min.js`;
    s.async = true;
    s.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`;
      resolve(window.pdfjsLib);
    };
    s.onerror = () => reject(new Error("No se pudo cargar el visor"));
    document.head.appendChild(s);
  });
}

export default function PanelFicha({ propiedadId, modo = "admin", alCerrar }) {
  const api = modo === "agente" ? "/api/agente/propiedades" : "/api/admin/propiedades";
  const [cargando, setCargando] = useState(true);
  const [blob, setBlob] = useState(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);
  const lienzo = useRef(null);
  const nombre = `ficha-propiedad-${propiedadId}.pdf`;

  useEffect(() => {
    const ctl = new AbortController();
    (async () => {
      setCargando(true);
      setError("");
      setAviso("");
      setBlob(null);
      try {
        const r = await fetch(`${api}/${propiedadId}/ficha`, {
          cache: "no-store",
          signal: ctl.signal
        });
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.error || "No se pudo generar la ficha.");
        }
        const b = await r.blob();
        if (!ctl.signal.aborted) setBlob(b);
      } catch (e) {
        if (e?.name !== "AbortError") setError(e?.message || "No se pudo generar la ficha.");
      } finally {
        if (!ctl.signal.aborted) setCargando(false);
      }
    })();
    return () => ctl.abort();
  }, [api, propiedadId, intento]);

  useEffect(() => {
    if (!blob) return;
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
  }, [blob]);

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
    setAviso("");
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
    <HojaInferior
      titulo="Ficha PDF"
      alCerrar={alCerrar}
      acciones={
        <div className="flex gap-3">
          <button type="button" onClick={descargar} disabled={!blob} className="btn-ghost flex-1 py-3">
            Descargar
          </button>
          <button
            type="button"
            onClick={compartir}
            disabled={!blob}
            className="btn flex-1 bg-emerald-600 py-3 text-white hover:bg-emerald-700"
          >
            Compartir
          </button>
        </div>
      }
    >
      {cargando && (
        <div className="animate-pulse space-y-3 py-2">
          <div className="aspect-[3/4] rounded-xl bg-slate-200" />
          <p className="text-center text-sm text-slate-500">Preparando ficha…</p>
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setIntento(n => n + 1)}
            className="btn-ghost mt-3 px-3 py-1.5"
          >
            Reintentar
          </button>
        </div>
      )}
      {aviso && <p role="status" className="mb-3 text-sm text-amber-700">{aviso}</p>}
      {blob && !aviso && (
        <p className="mb-3 text-sm text-slate-500">Lista para enviar a tu cliente.</p>
      )}
      <div ref={lienzo} />
    </HojaInferior>
  );
}
