"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import HojaInferior from "./HojaInferior";

const FORMATOS = [
  ["feed", "Post 4:5"],
  ["historia", "Historia 9:16"],
  ["cuadrado", "Cuadrado 1:1"]
];
const PLANTILLAS = [
  ["1", "Foto completa"],
  ["2", "Tarjeta"]
];
const CANALES = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"]
];
const NOMBRE_FORMATO = { feed: "Post", historia: "Historia", cuadrado: "Post cuadrado" };
const NOMBRE_CANAL = { facebook: "Facebook", instagram: "Instagram" };
const MEDIDA = { feed: "4:5", historia: "9:16", cuadrado: "1:1" };
const ASPECTO = { feed: "4 / 5", historia: "9 / 16", cuadrado: "1 / 1" };

async function aJpeg(png) {
  const bmp = await createImageBitmap(png);
  const lienzo = document.createElement("canvas");
  lienzo.width = bmp.width;
  lienzo.height = bmp.height;
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(bmp, 0, 0);
  if (bmp.close) bmp.close();
  return new Promise((resolve, reject) =>
    lienzo.toBlob(
      b => (b ? resolve(b) : reject(new Error("No se pudo convertir la imagen."))),
      "image/jpeg",
      0.92
    )
  );
}

export default function PanelRedes({ propiedadId, modo = "admin", alCerrar }) {
  const api = modo === "agente" ? "/api/agente/propiedades" : "/api/admin/propiedades";
  const [formato, setFormato] = useState("feed");
  const [plantilla, setPlantilla] = useState("1");
  const [canal, setCanal] = useState("facebook");
  const [intento, setIntento] = useState(0);
  const [cargandoImg, setCargandoImg] = useState(true);
  const [blob, setBlob] = useState(null);
  const [vista, setVista] = useState("");
  const [textos, setTextos] = useState({ facebook: "", instagram: "" });
  const [generando, setGenerando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [publicable, setPublicable] = useState(null);
  const [publicando, setPublicando] = useState(false);
  const [publicadoUrl, setPublicadoUrl] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const nombre = `bolivia-market-${propiedadId}-${formato}.jpg`;

  useEffect(() => {
    const ctl = new AbortController();
    let url = "";
    (async () => {
      setCargandoImg(true);
      setError("");
      setBlob(null);
      setVista("");
      setGuardado(false);
      try {
        const r = await fetch(
          `${api}/${propiedadId}/diseno?formato=${formato}&plantilla=${plantilla}`,
          { cache: "no-store", signal: ctl.signal }
        );
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.error || "No se pudo generar la imagen.");
        }
        const jpg = await aJpeg(await r.blob());
        if (ctl.signal.aborted) return;
        url = URL.createObjectURL(jpg);
        setBlob(jpg);
        setVista(url);
      } catch (e) {
        if (e?.name !== "AbortError") setError(e?.message || "No se pudo generar la imagen.");
      } finally {
        if (!ctl.signal.aborted) setCargandoImg(false);
      }
    })();
    return () => {
      ctl.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [api, propiedadId, formato, plantilla, intento]);

  const cargarTextos = useCallback(async () => {
    try {
      const r = await fetch(`${api}/${propiedadId}/marketing`, { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.textos) setTextos(t => ({ ...t, ...d.textos }));
    } catch {}
  }, [api, propiedadId]);

  useEffect(() => {
    cargarTextos();
  }, [cargarTextos]);

  async function generarTextos() {
    if (generando) return;
    setGenerando(true);
    setError("");
    setAviso("");
    try {
      const r = await fetch(`${api}/${propiedadId}/copys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudieron generar los textos.");
      await cargarTextos();
      setAviso("Textos listos. Puedes editarlos antes de compartir.");
    } catch (e) {
      setError(e?.message || "No se pudieron generar los textos.");
    } finally {
      setGenerando(false);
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
    setAviso("");
    const archivo = new File([blob], nombre, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({
          files: [archivo],
          text: textos[canal] || "",
          title: "Bolivia Market"
        });
      } catch (e) {
        if (e?.name !== "AbortError") setAviso("No se pudo compartir. Usa Descargar.");
      }
    } else {
      descargar();
      setAviso("Este navegador no permite compartir archivos; se descargó la imagen.");
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textos[canal] || "");
      setAviso("Texto copiado.");
    } catch {
      setAviso("No se pudo copiar. Mantén presionado el texto para copiarlo.");
    }
  }

  async function guardar() {
    if (!blob || guardando) return;
    setGuardando(true);
    setError("");
    setAviso("");
    try {
      const f = new FormData();
      f.append("imagen", new File([blob], nombre, { type: "image/jpeg" }));
      f.append("plataforma", canal);
      f.append("formato", formato);
      f.append("texto", textos[canal] || "");
      const r = await fetch(`${api}/${propiedadId}/marketing`, { method: "POST", body: f });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo guardar.");
      setGuardado(true);
      setPublicable(d.id ? { id: String(d.id), canal } : null);
      setPublicadoUrl("");
      setAviso(d.mensaje || "Guardado en Marketing.");
    } catch (e) {
      setError(e?.message || "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  async function publicar() {
    if (!publicable || publicando) return;
    setPublicando(true);
    setError("");
    setAviso("");
    try {
      const r = await fetch("/api/admin/marketing/contenidos/" + publicable.id + "/publicar", { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo publicar.");
      setPublicadoUrl(d.url || "");
      setAviso("¡Publicado en " + NOMBRE_CANAL[publicable.canal] + "!");
    } catch (e) {
      setError(e?.message || "No se pudo publicar.");
    } finally {
      setPublicando(false);
    }
  }

  const chip = activo =>
    `rounded-full px-3 py-1.5 text-sm font-semibold ${
      activo
        ? "bg-brand-700 text-white"
        : "border border-slate-300 bg-white text-slate-700"
    }`;

  return (
    <HojaInferior
      titulo="Redes sociales"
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
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
          {CANALES.map(([v, t]) => (
            <button
              key={v}
              type="button"
              onClick={() => setCanal(v)}
              aria-pressed={canal === v}
              className={`rounded-xl py-2.5 text-sm font-bold transition ${
                canal === v
                  ? v === "facebook"
                    ? "bg-[#1877f2] text-white shadow"
                    : "bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white shadow"
                  : "text-slate-600"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="space-y-2">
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

        {cargandoImg && (
          <div className="animate-pulse space-y-2">
            <div className="mx-auto h-64 rounded-xl bg-slate-200" style={{ aspectRatio: ASPECTO[formato] }} />
            <p className="text-center text-sm text-slate-500">Generando imagen…</p>
          </div>
        )}
        <p className="text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
          {NOMBRE_FORMATO[formato]} de {NOMBRE_CANAL[canal]} · {MEDIDA[formato]}
        </p>
        {vista && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={vista}
            alt="Vista previa"
            className="mx-auto max-h-[48dvh] w-auto max-w-full rounded-2xl border border-slate-200 shadow-lg"
          />
        )}

        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setIntento(n => n + 1)}
              className="btn-ghost mt-3 px-3 py-1.5"
            >
              Reintentar imagen
            </button>
          </div>
        )}
        {aviso && <p role="status" className="text-sm text-amber-700">{aviso}</p>}

        <div className="rounded-2xl bg-white p-4 shadow-soft">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">
              Texto de {formato === "historia" ? "la historia" : "la publicación"} · {NOMBRE_CANAL[canal]}
            </p>
            <span className="text-xs text-slate-400">{(textos[canal] || "").length} caracteres</span>
          </div>
          {formato === "historia" && (
            <p className="mb-2 text-xs text-slate-500">
              Las historias llevan texto muy corto. Úsalo como mensaje al compartir.
            </p>
          )}

          <textarea
            value={textos[canal] || ""}
            onChange={e => {
              const valor = e.target.value;
              setTextos(t => ({ ...t, [canal]: valor }));
            }}
            rows={7}
            maxLength={10000}
            placeholder="Aún no hay texto. Genera uno con IA o escríbelo aquí."
            className="input"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={generarTextos}
              disabled={generando}
              className="btn-ghost px-4 py-2"
            >
              {generando ? "Generando…" : "Generar textos con IA"}
            </button>
            <button type="button" onClick={copiar} className="btn-ghost px-4 py-2">
              Copiar texto
            </button>
          </div>
        </div>

        <div className="pb-2">
          <button
            type="button"
            onClick={guardar}
            disabled={!blob || guardando}
            className="btn-primary w-full py-3"
          >
            {guardando ? "Guardando…" : `Guardar ${NOMBRE_FORMATO[formato].toLowerCase()} de ${NOMBRE_CANAL[canal]}`}
          </button>
          {modo === "admin" && guardado && publicable && !publicadoUrl && (
            <button
              type="button"
              onClick={publicar}
              disabled={publicando}
              className="btn-primary mt-2 w-full py-3"
            >
              {publicando ? "Publicando…" : "Publicar ahora en " + NOMBRE_CANAL[publicable.canal]}
            </button>
          )}
          {publicadoUrl && (
            <a
              href={publicadoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 block text-center text-sm font-semibold text-emerald-700 underline"
            >
              Ver publicación
            </a>
          )}
          {guardado && (
            <Link
              href="/admin/marketing/contenidos"
              className="mt-2 block text-center text-sm font-semibold text-brand-600 underline"
            >
              Ver en Marketing
            </Link>
          )}
        </div>
      </div>
    </HojaInferior>
  );
}
