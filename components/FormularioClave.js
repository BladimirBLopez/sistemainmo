"use client";

import { useState } from "react";
import Link from "next/link";
import { LuEye, LuEyeOff } from "react-icons/lu";
import Marca from "@/components/panel/Marca";
import { cerrarSesion } from "@/components/BotonSalir";

export function CampoClave({ id, etiqueta, autoComplete, ayuda }) {
  const [ver, setVer] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">{etiqueta}</label>
      <div className="relative">
        <input id={id} name={id} type={ver ? "text" : "password"} required maxLength={256}
          autoComplete={autoComplete} className="input pr-11" />
        <button type="button" onClick={() => setVer(v => !v)}
          aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-slate-700">
          {ver ? <LuEyeOff size={18} aria-hidden="true" /> : <LuEye size={18} aria-hidden="true" />}
        </button>
      </div>
      {ayuda && <p className="help">{ayuda}</p>}
    </div>
  );
}

// obligatoria: entró con la contraseña provisoria y debe cambiarla.
export default function FormularioClave({ email, obligatoria, pedirActual, tieneClave }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  async function guardar(evento) {
    evento.preventDefault();
    if (ocupado) return;
    const f = new FormData(evento.currentTarget);
    const nueva = String(f.get("nueva") || "");
    setError("");

    if (Array.from(nueva).length < 15) return setError("Usa al menos 15 caracteres. Una frase es fácil de recordar.");
    if (nueva !== f.get("confirmacion")) return setError("Las dos contraseñas no coinciden.");

    setOcupado(true);
    try {
      const r = await fetch("/api/auth/usuario/clave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nueva, ...(pedirActual ? { actual: String(f.get("actual") || "") } : {}) })
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(datos.error || "No se pudo guardar.");
      setListo(true);
      setTimeout(() => window.location.replace("/acceso"), 1200);
    } catch (fallo) {
      setError(fallo.message);
      setOcupado(false);
    }
  }

  const titulo = obligatoria ? "Crea tu contraseña" : tieneClave ? "Cambiar contraseña" : "Crear una contraseña";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-lienzo p-4">
      <section className="w-full max-w-sm space-y-4">
        <div className="flex justify-center"><Marca etiqueta="Constructora y bienes raíces" /></div>

        <form onSubmit={guardar} className="card space-y-4 !p-6">
          <div>
            <h1 className="page-title">{titulo}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {obligatoria
                ? "Entraste con una contraseña provisoria. Elige la tuya para seguir."
                : `Con ella entras con ${email}, en cualquier celular o computadora.`}
            </p>
          </div>

          {listo ? (
            <p role="status" className="alert alert-ok">Contraseña guardada. Entrando…</p>
          ) : (
            <>
              {pedirActual && <CampoClave id="actual" etiqueta="Contraseña actual" autoComplete="current-password" />}
              <CampoClave id="nueva" etiqueta="Nueva contraseña" autoComplete="new-password"
                ayuda="Mínimo 15 caracteres. Puede ser una frase, por ejemplo: mi casa azul de Equipetrol" />
              <CampoClave id="confirmacion" etiqueta="Repite la nueva contraseña" autoComplete="new-password" />
              <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />

              {error && <p role="alert" className="alert alert-bad">{error}</p>}

              <button type="submit" disabled={ocupado} className="btn-primary w-full">
                {ocupado ? "Guardando…" : "Guardar contraseña"}
              </button>
              {obligatoria ? (
                <button type="button" onClick={() => cerrarSesion()}
                  className="block w-full text-center text-sm text-slate-600 hover:text-brand-800">
                  Salir
                </button>
              ) : (
                <Link href="/acceso?seleccionar=1" className="block text-center text-sm text-slate-600 hover:text-brand-800">
                  Volver a Mi cuenta
                </Link>
              )}
            </>
          )}
        </form>
      </section>
    </main>
  );
}
