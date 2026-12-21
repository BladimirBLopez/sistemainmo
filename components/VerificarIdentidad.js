"use client";

import { useState } from "react";
import { FiLock } from "react-icons/fi";
import { ejecutarMfa } from "@/lib/mfa-cliente";
import BotonSalir from "@/components/BotonSalir";

const MENSAJES = {
  CANCELADO: "Se canceló la confirmación. Puedes intentarlo de nuevo.",
  NO_DISPONIBLE: "Este navegador no permite usar la huella. Abre el sistema en Chrome o Safari de tu celular.",
  RECHAZADO: "No se pudo confirmar. Intenta de nuevo."
};

// Paso 2 del ingreso del administrador (como Google o un banco):
// confirmar con la huella o el bloqueo de pantalla del celular.
// tieneFactor=false: primera vez, se activa la huella y se confirma.
export default function VerificarIdentidad({ nombre, tieneFactor, pidePassword, recienEntro }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [recordar, setRecordar] = useState(true);

  async function confirmar(evento) {
    evento.preventDefault();
    if (ocupado) return;

    const password = new FormData(evento.currentTarget).get("password") || null;
    setOcupado(true);
    setError("");

    try {
      if (!tieneFactor) {
        await ejecutarMfa("registrar_factor", { password });
      }
      await ejecutarMfa("verificar_factor", { recordar });
      window.location.replace("/admin");
    } catch (fallo) {
      setError(
        !tieneFactor && fallo.message === "RECHAZADO" && !pidePassword
          ? "Por seguridad, la huella se activa en los 10 minutos siguientes a entrar con Google. Sal y vuelve a entrar."
          : MENSAJES[fallo.message] || MENSAJES.RECHAZADO
      );
      setOcupado(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <p className="font-display text-base font-semibold text-brand-950">BOLIVIA MARKET</p>

      <form onSubmit={confirmar} className="card mt-4 space-y-5 !p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <FiLock size={20} aria-hidden="true" />
        </span>

        <div>
          <h1 className="page-title">
            {tieneFactor ? "Confirma que eres tú" : "Activa tu huella"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {tieneFactor
              ? `${nombre}, para abrir el panel administrativo confirma con la huella o el bloqueo de pantalla de este celular.`
              : `${nombre}, eres administrador. Protege el panel con la huella o el bloqueo de pantalla de este celular: solo se configura una vez.`}
          </p>
        </div>

        {!tieneFactor && pidePassword && (
          <input name="password" type="password" required autoComplete="current-password"
            placeholder="Tu contraseña actual" aria-label="Contraseña actual" className="input" />
        )}

        {!tieneFactor && !pidePassword && !recienEntro && (
          <p className="alert alert-warn">
            Entraste hace más de 10 minutos. Sal y vuelve a entrar con Google para activarla.
          </p>
        )}

        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500" />
          <span>
            No volver a pedir en este celular por 30 días
            <span className="block text-xs text-slate-500">Desmárcalo si el celular no es tuyo.</span>
          </span>
        </label>

        {error && <p role="alert" className="alert alert-bad">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={ocupado}>
          {ocupado ? "Esperando tu huella..." : tieneFactor ? "Confirmar con mi huella" : "Activar y confirmar"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <a href="/acceso?seleccionar=1" className="font-medium text-slate-600 hover:text-brand-800">
          Entrar sin el panel
        </a>
        <BotonSalir compacto />
      </div>
    </main>
  );
}
