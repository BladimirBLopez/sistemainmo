"use client";

import { useEffect, useRef, useState } from "react";
import { FiZap, FiCheck, FiAlertCircle, FiMic, FiSquare, FiTrash2 } from "react-icons/fi";

const NOMBRES = {
  dormitorios: "Dormitorios",
  banos: "Baños",
  parqueos: "Parqueos",
  superficie_terreno_m2: "Terreno m²",
  superficie_construida_m2: "Construcción m²"
};

const EJEMPLO =
  "Ej. Casa en venta en Achumani, 3 dormitorios, 2 baños, " +
  "garaje para 2 autos, 250 m² de terreno, 180 construidos, " +
  "150 mil dólares.";

const MAX_SEGUNDOS = 120;
const FORMATOS_GRABACION = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const EXTENSION = { "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/webm": "webm" };

const CAJA =
  "animate-entrada rounded-2xl border border-gold-200 " +
  "bg-gradient-to-br from-gold-50 to-white p-4";

const ICONO =
  "flex h-8 w-8 items-center justify-center " +
  "rounded-full bg-gold-100 text-gold-700";

const reloj = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");

function resumir(d) {
  const ok = [];
  if (d.tipo) ok.push(d.tipo);
  if (d.tipo_operacion) ok.push(d.tipo_operacion);
  if (d.precio != null)
    ok.push(`${d.precio.toLocaleString("es-BO")} ${d.moneda || ""}`);
  for (const [k, v] of Object.entries(d.numeros || {}))
    ok.push(`${NOMBRES[k] || k}: ${v}`);
  if (d.titulo) ok.push("Nombre");
  if (d.descripcion) ok.push("Descripción");

  const faltan = [];
  if (!d.tipo) faltan.push("tipo");
  if (!d.tipo_operacion) faltan.push("operación");
  if (d.precio == null) faltan.push("precio");
  if (d.moneda === "" && d.precio != null) faltan.push("moneda");

  const lugar = [d.zona, d.ciudad].filter(Boolean).join(", ");
  return { ok, faltan, lugar };
}

export default function CargaAsistidaIA({ alAplicar }) {
  const [resumen, setResumen] = useState("");
  const [cargando, setCargando] = useState("");
  const [error, setError] = useState("");
  const [res, setRes] = useState(null);

  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [audio, setAudio] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");

  const grabadorRef = useRef(null);
  const flujoRef = useRef(null);
  const partesRef = useRef([]);
  const relojRef = useRef(null);
  const urlRef = useRef("");

  function soltarMicrofono() {
    clearInterval(relojRef.current);
    relojRef.current = null;
    flujoRef.current?.getTracks().forEach(t => t.stop());
    flujoRef.current = null;
  }

  function borrarAudio() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = "";
    setAudio(null);
    setAudioUrl("");
  }

  useEffect(() => () => {
    try { grabadorRef.current?.state === "recording" && grabadorRef.current.stop(); } catch {}
    soltarMicrofono();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  // Corta sola a los 2 minutos.
  useEffect(() => {
    if (grabando && segundos >= MAX_SEGUNDOS) detener();
  }, [grabando, segundos]);

  async function grabar() {
    if (grabando || cargando) return;
    setError("");
    setRes(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === "undefined") {
      setError("Este navegador no permite grabar audio. Escribe el resumen.");
      return;
    }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      flujoRef.current = flujo;
      const tipo = FORMATOS_GRABACION.find(t => MediaRecorder.isTypeSupported?.(t)) || "";
      const grabador = new MediaRecorder(flujo, tipo ? { mimeType: tipo, audioBitsPerSecond: 32000 } : undefined);
      grabadorRef.current = grabador;
      partesRef.current = [];

      grabador.ondataavailable = e => { if (e.data?.size) partesRef.current.push(e.data); };
      grabador.onstop = () => {
        soltarMicrofono();
        setGrabando(false);
        const mime = (grabador.mimeType || tipo || "audio/webm").split(";")[0];
        const blob = new Blob(partesRef.current, { type: mime });
        if (blob.size < 1000) {
          setError("No se grabó nada. Revisa el permiso del micrófono.");
          return;
        }
        borrarAudio();
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setAudio(blob);
        setAudioUrl(url);
      };

      borrarAudio();
      grabador.start(1000);
      setSegundos(0);
      setGrabando(true);
      relojRef.current = setInterval(() => setSegundos(s => s + 1), 1000);
    } catch (e) {
      soltarMicrofono();
      setGrabando(false);
      setError(e?.name === "NotAllowedError"
        ? "Permite el uso del micrófono en tu navegador para grabar."
        : "No se pudo usar el micrófono.");
    }
  }

  function detener() {
    try {
      if (grabadorRef.current?.state === "recording") grabadorRef.current.stop();
    } catch {
      soltarMicrofono();
      setGrabando(false);
    }
  }

  async function enviar(cuerpo, esAudio) {
    setCargando(esAudio ? "audio" : "texto");
    setError("");
    setRes(null);
    try {
      const r = await fetch("/api/admin/propiedades/extraer", cuerpo);
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.datos)
        throw new Error(j.error || "No se pudo analizar.");
      alAplicar(j.datos);
      setRes(resumir(j.datos));
      if (esAudio && j.transcripcion) {
        setResumen(j.transcripcion);
        borrarAudio();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
    } finally {
      setCargando("");
    }
  }

  function analizarTexto() {
    if (cargando || grabando) return;
    setError("");
    if (resumen.trim().length < 15) {
      setError("Escribe un poco más sobre la propiedad o graba un audio.");
      return;
    }
    enviar({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resumen })
    }, false);
  }

  function analizarAudio() {
    if (cargando || !audio) return;
    const ext = EXTENSION[audio.type] || "webm";
    const fd = new FormData();
    fd.append("audio", new File([audio], "nota-de-voz." + ext, { type: audio.type }));
    enviar({ method: "POST", body: fd }, true);
  }

  return (
    <div className={CAJA}>
      <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <span className={ICONO}>
          <FiZap size={16} />
        </span>
        Carga rápida con IA
      </p>
      <p className="mt-1 text-xs text-slate-600">
        Escribe o graba un audio describiendo la propiedad como se la contarías a un cliente.
        La IA llena los campos vacíos y tú revisas antes de guardar.
      </p>

      <textarea
        aria-label="Resumen de la propiedad"
        rows={4}
        maxLength={2000}
        value={resumen}
        onChange={e => setResumen(e.target.value)}
        placeholder={EJEMPLO}
        disabled={grabando}
        className="input mt-3 w-full"
      />

      {grabando ? (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3">
          <span className="h-3 w-3 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
          <span className="flex-1 text-sm font-semibold text-red-700" role="status">
            Grabando {reloj(segundos)} / {reloj(MAX_SEGUNDOS)}
          </span>
          <button type="button" onClick={detener}
            className="btn min-h-[44px] bg-red-600 px-4 text-white">
            <FiSquare size={16} /> Detener
          </button>
        </div>
      ) : audioUrl ? (
        <div className="mt-3 space-y-2 rounded-xl border border-gold-200 bg-white p-3">
          <audio src={audioUrl} controls className="w-full" />
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" onClick={borrarAudio} disabled={!!cargando}
              aria-label="Descartar audio"
              className="btn-ghost min-h-[48px] px-4 text-red-600">
              <FiTrash2 size={17} />
            </button>
            <button type="button" onClick={analizarAudio} disabled={!!cargando}
              className="btn btn-gold min-h-[48px] w-full disabled:opacity-60">
              <FiZap size={17} />
              {cargando === "audio" ? "Escuchando…" : "Autocompletar con este audio"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={grabar} disabled={!!cargando}
            aria-label="Grabar audio"
            className="btn-ghost min-h-[48px] px-4">
            <FiMic size={18} /> Grabar
          </button>
          <button
            type="button"
            onClick={analizarTexto}
            disabled={!!cargando}
            className="btn btn-gold min-h-[48px] w-full disabled:opacity-60"
          >
            <FiZap size={17} />
            {cargando === "texto" ? "Analizando…" : "Autocompletar con IA"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert"
          className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {res && (
        <div className="mt-3 space-y-2 text-xs">
          {res.ok.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {res.ok.map(t => (
                <span key={t}
                  className="badge-ok inline-flex items-center gap-1">
                  <FiCheck size={12} />{t}
                </span>
              ))}
            </div>
          )}
          {res.faltan.length > 0 && (
            <p className="flex items-start gap-1.5 text-amber-700">
              <FiAlertCircle size={14} className="mt-0.5 shrink-0" />
              No encontré: {res.faltan.join(", ")}. Complétalo a mano.
            </p>
          )}
          {res.lugar && (
            <p className="text-slate-600">
              📍 Mencionaste <b>{res.lugar}</b>.
              Márcalo en el paso Ubicación.
            </p>
          )}
          <p className="text-slate-500">
            Solo se llenaron campos vacíos. Revisa cada paso antes de guardar.
          </p>
        </div>
      )}
    </div>
  );
}
