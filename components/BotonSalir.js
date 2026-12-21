"use client";

import { useState } from "react";
import { FiLogOut } from "react-icons/fi";
import { toast } from "sonner";

export default function BotonSalir({
  apiUrl = "/api/auth/usuario/logout",
  redirectUrl = "/acceso",
  compacto = false
}) {
  const [cargando, setCargando] = useState(false);

  async function salir() {
    if (cargando) return;
    setCargando(true);

    try {
      const res = await fetch(apiUrl, {
        method: "POST"
      });

      if (!res.ok) throw new Error();

      window.location.replace(redirectUrl);
    } catch {
      toast.error("No se pudo cerrar la sesión. Intenta nuevamente.");
      setCargando(false);
    }
  }

  return (
    <button
      type="button"
      onClick={salir}
      disabled={cargando}
      title="Cerrar sesión"
      aria-label="Cerrar sesión"
      className={compacto
        ? "flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        : "flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-brand-100/80 transition hover:bg-red-500/15 hover:text-red-200 disabled:opacity-50"
      }
    >
      <FiLogOut size={compacto ? 20 : 18} />
      {!compacto && (
        cargando ? "Cerrando..." : "Cerrar sesión"
      )}
    </button>
  );
}
