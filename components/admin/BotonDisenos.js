"use client";

import { useEffect, useState } from "react";

const FORMATOS = [
  ["feed", "Post 4:5"],
  ["historia", "Historia 9:16"],
  ["cuadrado", "Cuadrado"]
];
const PLANTILLAS = [
  ["1", "Foto completa"],
  ["2", "Tarjeta"]
];

export default function BotonDisenos({ propiedadId }) {
  const [abierto, setAbierto] = useState(false);
  const [formato, setFormato] = useState("feed");
  const [plantilla, setPlantilla] = useState("1");
  const [intento, setIntento] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [blob, setBlob] = useState(null);
  const [vista, setVista] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const nombre = `diseno-${propiedadId}-${formato}-p${plantilla}.png`;

  useEffect(() => {
    if (!abierto) return;
    const ctl = new AbortController();
    let url = "";
    (async () => {
      setCargando(true);
      setError("");
      setAviso("");
      setBlob(null);
      setVista("");
      try {
        const r = await fetch(
          `/api/admin/propiedades/${propiedadId}/diseno?formato=${formato}&plantilla=${plantilla}`,
          { cache: "no-store", signal: ctl.signal }
        );
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.error || "No se pudo generar el diseño.");
        }
        const b = await r.blob();
        if (ctl.signal.aborted) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setVista(url);
      } catch (e) {
        if (e?.name !== "AbortError") setError(e?.message || "No se pudo generar el diseño.");
      } finally {
        if (!ctl.signal.aborted) setCargando(false);
      }
    })();
    return () => {
      ctl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [abierto, formato, plantilla, intento, propiedadId]);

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
    const archivo = new File([blob], nombre, { type: "image/png" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: "Diseño de propiedad" });
      } catch (e) {
        if (e?.name !== "AbortError") setAviso("No se pudo compartir. Usa Descargar.");
      }
    } else {
      descargar();
      setAviso("Este navegador no permite compartir archivos; se descargó la imagen.");
    }
  }

  const chip = activo =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${
      activo ? "bg-brand-600 text-white" : "border border-slate-300 bg-white text-slate-700"
    }`;

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="text-sm font-semibold text-brand-600"
      >
        Diseños
      </button>

      {abierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Diseños para redes sociales"
          className="fixed inset-0 z-[70] flex flex-col bg-slate-100"
        >
          <div className="flex items-center justify-between bg-white px-4 py-3 shadow">
            <h2 className="font-bold text-slate-900">Diseños para redes</h2>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700"
            >
              Cerrar
            </button>
          </div>

          <div className="space-y-2 bg-white px-4 pb-3">
            <div className="flex flex-wrap gap-2">
              {FORMATOS.map(([v, t]) => (
                <button key={v} type="button" onClick={() => setFormato(v)} className={chip(formato === v)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {PLANTILLAS.map(([v, t]) => (
                <button key={v} type="button" onClick={() => setPlantilla(v)} className={chip(plantilla === v)}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 pb-32">
            {cargando && <p className="py-10 text-center text-slate-500">Generando diseño…</p>}
            {error && (
              <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => setIntento(n => n + 1)}
                  className="mt-3 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold"
                >
                  Reintentar
                </button>
              </div>
            )}
            {aviso && <p className="mb-3 text-sm text-amber-700">{aviso}</p>}
            {vista && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={vista}
                alt="Vista previa del diseño"
                className="mx-auto w-full max-w-sm rounded-lg shadow"
              />
            )}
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
