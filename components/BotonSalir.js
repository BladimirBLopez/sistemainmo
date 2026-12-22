"use client";

import { useState } from "react";
import { LuLogOut } from "react-icons/lu";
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
        ? "flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        : "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
      }
    >
      <LuLogOut size={compacto ? 20 : 18} />
      {!compacto && (
        cargando ? "Cerrando..." : "Cerrar sesión"
      )}
    </button>
  );
}
