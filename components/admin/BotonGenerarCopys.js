"use client";

import { useState } from "react";
import Link from "next/link";

export default function BotonGenerarCopys({ propiedadId }) {
  const [estado, setEstado] = useState("reposo");
  const [mensaje, setMensaje] = useState("");

  async function generar() {
    if (estado === "cargando") return;
    setEstado("cargando");
    setMensaje("");
    try {
      const r = await fetch(`/api/admin/propiedades/${propiedadId}/copys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setEstado("error");
        setMensaje(d.error || "No se pudieron generar los copys.");
        return;
      }
      setEstado("ok");
      setMensaje(d.mensaje || "Borradores creados.");
    } catch {
      setEstado("error");
      setMensaje("Error de conexión. Inténtalo de nuevo.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={generar}
        disabled={estado === "cargando"}
        className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 disabled:opacity-60"
      >
        {estado === "cargando" ? "Generando…" : "Generar copys IA"}
      </button>
      {mensaje && (
        <p
          role="status"
          className={`basis-full text-sm ${estado === "ok" ? "text-emerald-700" : "text-red-600"}`}
        >
          {mensaje}{" "}
          {estado === "ok" && (
            <Link href="/admin/marketing/contenidos" className="font-semibold underline">
              Ver borradores
            </Link>
          )}
        </p>
      )}
    </>
  );
}
