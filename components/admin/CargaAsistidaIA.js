"use client";

import { useState } from "react";
import { FiZap, FiCheck, FiAlertCircle } from "react-icons/fi";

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

const CAJA =
  "animate-entrada rounded-2xl border border-gold-200 " +
  "bg-gradient-to-br from-gold-50 to-white p-4";

const ICONO =
  "flex h-8 w-8 items-center justify-center " +
  "rounded-full bg-gold-100 text-gold-700";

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
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState(null);

  async function analizar() {
    if (cargando) return;
    setError("");
    setRes(null);
    if (resumen.trim().length < 15) {
      setError("Escribe un poco más sobre la propiedad.");
      return;
    }
    setCargando(true);
    try {
      const r = await fetch("/api/admin/propiedades/extraer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumen })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.datos)
        throw new Error(j.error || "No se pudo analizar.");
      alAplicar(j.datos);
      setRes(resumir(j.datos));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
    } finally {
      setCargando(false);
    }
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
        Describe la propiedad como se la contarías a un cliente.
        La IA llena los campos vacíos y tú revisas antes de guardar.
      </p>

      <textarea
        aria-label="Resumen de la propiedad"
        rows={4}
        maxLength={2000}
        value={resumen}
        onChange={e => setResumen(e.target.value)}
        placeholder={EJEMPLO}
        className="input mt-3 w-full"
      />

      <button
        type="button"
        onClick={analizar}
        disabled={cargando}
        className="btn btn-gold mt-3 min-h-[48px] w-full disabled:opacity-60"
      >
        <FiZap size={17} />
        {cargando ? "Analizando…" : "Autocompletar con IA"}
      </button>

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
