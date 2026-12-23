"use client";

import { useState } from "react";
import { LuLogOut } from "react-icons/lu";
import { toast } from "sonner";

// Cierra la sesion y lleva a /acceso. Devuelve false si fallo.
// La usan este boton y el menu del perfil del panel.
export async function cerrarSesion(
  apiUrl = "/api/auth/usuario/logout",
  redirectUrl = "/acceso"
) {
  try {
    const res = await fetch(apiUrl, { method: "POST" });
    if (!res.ok) throw new Error();
    window.location.replace(redirectUrl);
    return true;
  } catch {
    toast.error("No se pudo cerrar la sesión. Intenta nuevamente.");
    return false;
  }
}

export default function BotonSalir({
  apiUrl = "/api/auth/usuario/logout",
  redirectUrl = "/acceso",
  compacto = false,
  oscuro = false
}) {
  const [cargando, setCargando] = useState(false);

  async function salir() {
    if (cargando) return;
    setCargando(true);
    if (!(await cerrarSesion(apiUrl, redirectUrl))) setCargando(false);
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
        : `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition disabled:opacity-50 ${
            oscuro ? "text-slate-300 hover:bg-red-500/10 hover:text-red-300" : "text-slate-600 hover:bg-red-50 hover:text-red-600"
          }`
      }
    >
      <LuLogOut size={compacto ? 20 : 18} />
      {!compacto && (
        cargando ? "Cerrando..." : "Cerrar sesión"
      )}
    </button>
  );
}
