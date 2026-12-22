"use client";

import { useEffect, useRef, useState } from "react";
import { LuZap, LuCheck, LuCircleAlert, LuMic, LuTrash2 } from "react-icons/lu";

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
const MIN_MS = 700;
const MAX_BYTES = 3 * 1024 * 1024;
const CANCELAR_PX = 80;
const FORMATOS_GRABACION = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const EXTENSION = { "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/webm": "webm" };
const SIN_SELECCION = {
  touchAction: "none",
  userSelect: "none",
  WebkitUserSelect: "none",
  WebkitTouchCallout: "none"
};

const CAJA =
  "animate-entrada rounded-2xl border border-brand-200 " +
  "bg-gradient-to-br from-brand-50 to-white p-4";

const ICONO =
  "flex h-8 w-8 items-center justify-center " +
  "rounded-full bg-brand-100 text-brand-700";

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

const cuerpoAudio = blob => {
  const ext = EXTENSION[blob.type] || "webm";
  const fd = new FormData();
  fd.append("audio", new File([blob], "nota-de-voz." + ext, { type: blob.type }));
  return { method: "POST", body: fd };
};

export default function CargaAsistidaIA({ alAplicar }) {
  const [resumen, setResumen] = useState("");
  const [cargando, setCargando] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [res, setRes] = useState(null);

  const [grabando, setGrabando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [audio, setAudio] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");

  const grabadorRef = useRef(null);
  const flujoRef = useRef(null);
  const partesRef = useRef([]);
  const relojRef = useRef(null);
  const urlRef = useRef("");
  const pulsandoRef = useRef(false);
  const iniciandoRef = useRef(false);
  const cancelarRef = useRef(false);
  const inicioRef = useRef(0);
  const xInicioRef = useRef(0);
  const alAplicarRef = useRef(alAplicar);
  alAplicarRef.current = alAplicar;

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

  function guardarAudio(blob) {
    borrarAudio();
    const url = URL.createObjectURL(blob);
    urlRef.current = url;
    setAudio(blob);
    setAudioUrl(url);
  }

  useEffect(() => () => {
    cancelarRef.current = true;
    pulsandoRef.current = false;
    try { grabadorRef.current?.state === "recording" && grabadorRef.current.stop(); } catch {}
    soltarMicrofono();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  // Corta sola a los 2 minutos (y envía lo grabado).
  useEffect(() => {
    if (grabando && segundos >= MAX_SEGUNDOS) detener();
  }, [grabando, segundos]);

  async function empezar() {
    iniciandoRef.current = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === "undefined") {
        pulsandoRef.current = false;
        setError("Este navegador no permite grabar audio. Escribe el resumen.");
        return;
      }

      let flujo;
      try {
        flujo = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
      } catch (e) {
        pulsandoRef.current = false;
        setError(e?.name === "NotAllowedError"
          ? "Permite el uso del micrófono en tu navegador para grabar."
          : "No se pudo usar el micrófono.");
        return;
      }

      // Soltó el dedo mientras el navegador pedía el permiso.
      if (!pulsandoRef.current) {
        flujo.getTracks().forEach(t => t.stop());
        setCancelando(false);
        setAviso("Mantén pulsado mientras hablas y suelta para enviar.");
        return;
      }

      flujoRef.current = flujo;
      const tipo = FORMATOS_GRABACION.find(t => MediaRecorder.isTypeSupported?.(t)) || "";
      const grabador = new MediaRecorder(flujo, tipo ? { mimeType: tipo, audioBitsPerSecond: 32000 } : undefined);
      grabadorRef.current = grabador;
      partesRef.current = [];

      grabador.ondataavailable = e => { if (e.data?.size) partesRef.current.push(e.data); };
      grabador.onstop = () => {
        soltarMicrofono();
        setGrabando(false);
        setCancelando(false);
        const duracion = Date.now() - inicioRef.current;
        const mime = (grabador.mimeType || tipo || "audio/webm").split(";")[0];
        const blob = new Blob(partesRef.current, { type: mime });
        partesRef.current = [];

        if (cancelarRef.current) return;
        if (duracion < MIN_MS) {
          setAviso("Mantén pulsado mientras hablas y suelta para enviar.");
          return;
        }
        if (blob.size < 1000) {
          setError("No se grabó nada. Revisa el permiso del micrófono.");
          return;
        }
        if (blob.size > MAX_BYTES) {
          setError("El audio es muy pesado. Graba un mensaje más corto.");
          return;
        }
        enviarAudio(blob);
      };

      borrarAudio();
      inicioRef.current = Date.now();
      grabador.start(1000);
      setSegundos(0);
      setGrabando(true);
      relojRef.current = setInterval(() => setSegundos(s => s + 1), 1000);
    } catch {
      soltarMicrofono();
      setGrabando(false);
      pulsandoRef.current = false;
      setError("No se pudo usar el micrófono.");
    } finally {
      iniciandoRef.current = false;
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

  function presionar() {
    if (grabando || cargando || iniciandoRef.current) return;
    setError("");
    setAviso("");
    setRes(null);
    cancelarRef.current = false;
    pulsandoRef.current = true;
    empezar();
  }

  function soltar() {
    pulsandoRef.current = false;
    detener();
  }

  function abortarGesto() {
    cancelarRef.current = true;
    soltar();
  }

  function alPresionarPuntero(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    xInicioRef.current = e.clientX;
    presionar();
  }

  function alMoverPuntero(e) {
    if (!pulsandoRef.current) return;
    const cancelar = e.clientX - xInicioRef.current < -CANCELAR_PX;
    if (cancelar !== cancelarRef.current) {
      cancelarRef.current = cancelar;
      setCancelando(cancelar);
    }
  }

  function alTeclaAbajo(e) {
    if (e.repeat || (e.key !== " " && e.key !== "Enter")) return;
    e.preventDefault();
    xInicioRef.current = 0;
    presionar();
  }

  function alTeclaArriba(e) {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    soltar();
  }

  async function enviar(cuerpo, esAudio) {
    setCargando(esAudio ? "audio" : "texto");
    setError("");
    setRes(null);
    const ctl = new AbortController();
    const corte = setTimeout(() => ctl.abort(), 58000);
    try {
      const r = await fetch("/api/admin/propiedades/extraer", { ...cuerpo, signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.datos)
        throw new Error(j.error || "No se pudo analizar.");
      alAplicarRef.current(j.datos);
      setRes(resumir(j.datos));
      if (esAudio && j.transcripcion) {
        setResumen(j.transcripcion);
        borrarAudio();
      }
      return true;
    } catch (e) {
      setError(e?.name === "AbortError"
        ? "La IA tardó demasiado. Inténtalo de nuevo."
        : e instanceof Error ? e.message : "Error.");
      return false;
    } finally {
      clearTimeout(corte);
      setCargando("");
    }
  }

  async function enviarAudio(blob) {
    const ok = await enviar(cuerpoAudio(blob), true);
    if (!ok) guardarAudio(blob); // queda para reintentar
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

  function reintentarAudio() {
    if (cargando || !audio) return;
    enviar(cuerpoAudio(audio), true);
  }

  return (
    <div className={CAJA}>
      <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <span className={ICONO}>
          <LuZap size={16} />
        </span>
        Carga rápida con IA
      </p>
      <p className="mt-1 text-xs text-slate-600">
        Escribe o mantén pulsado el micrófono para contar la propiedad como se la contarías a un cliente.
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

      {grabando && (
        <div className={
          "mt-3 flex items-center gap-3 rounded-xl border p-3 " +
          (cancelando ? "border-slate-300 bg-slate-100" : "border-red-200 bg-red-50")
        }>
          <span className={
            "h-3 w-3 rounded-full " +
            (cancelando ? "bg-slate-400" : "animate-pulse bg-red-600")
          } aria-hidden="true" />
          <span className={
            "flex-1 text-sm font-semibold " +
            (cancelando ? "text-slate-600" : "text-red-700")
          } role="status">
            {cancelando
              ? "Suelta para cancelar"
              : `Grabando ${reloj(segundos)} / ${reloj(MAX_SEGUNDOS)}`}
          </span>
          {!cancelando && (
            <span className="text-xs text-red-600">← Desliza para cancelar</span>
          )}
        </div>
      )}

      {audioUrl ? (
        <div className="mt-3 space-y-2 rounded-xl border border-brand-200 bg-white p-3">
          <audio src={audioUrl} controls className="w-full" />
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button type="button" onClick={borrarAudio} disabled={!!cargando}
              aria-label="Descartar audio"
              className="btn-ghost min-h-[48px] px-4 text-red-600">
              <LuTrash2 size={17} />
            </button>
            <button type="button" onClick={reintentarAudio} disabled={!!cargando}
              className="btn-primary min-h-[48px] w-full disabled:opacity-60">
              <LuZap size={17} />
              {cargando === "audio" ? "Escuchando…" : "Reintentar con este audio"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-label="Mantén pulsado para grabar, suelta para enviar"
            disabled={!!cargando}
            onPointerDown={alPresionarPuntero}
            onPointerMove={alMoverPuntero}
            onPointerUp={soltar}
            onPointerCancel={abortarGesto}
            onContextMenu={e => e.preventDefault()}
            onKeyDown={alTeclaAbajo}
            onKeyUp={alTeclaArriba}
            style={SIN_SELECCION}
            className={
              "btn min-h-[48px] w-full transition-transform disabled:opacity-60 " +
              (grabando ? "scale-105 bg-red-600 text-white" : "btn-ghost")
            }
          >
            <LuMic size={18} />
            {grabando ? "Suelta para enviar" : "Mantén para grabar"}
          </button>
          <button
            type="button"
            onClick={analizarTexto}
            disabled={!!cargando || grabando}
            className="btn-primary min-h-[48px] w-full disabled:opacity-60"
          >
            <LuZap size={17} />
            {cargando === "texto" ? "Analizando…" : "Autocompletar con IA"}
          </button>
        </div>
      )}

      {cargando === "audio" && !audioUrl && (
        <p role="status" className="mt-3 text-sm font-semibold text-brand-700">
          Escuchando tu audio y completando datos…
        </p>
      )}

      {!grabando && !audioUrl && !cargando && !error && (
        <p className="mt-2 text-xs text-slate-500">
          {aviso || "Mantén pulsado mientras hablas y suelta para enviar. Desliza a la izquierda para cancelar."}
        </p>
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
                  <LuCheck size={12} />{t}
                </span>
              ))}
            </div>
          )}
          {res.faltan.length > 0 && (
            <p className="flex items-start gap-1.5 text-amber-700">
              <LuCircleAlert size={14} className="mt-0.5 shrink-0" />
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
