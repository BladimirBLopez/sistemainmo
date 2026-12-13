"use client";

import { useState } from "react";
import { FiLogOut } from "react-icons/fi";

export default function BotonSalir({ apiUrl = "/api/logout", redirectUrl = "/admin/login" }) {
  const [cargando, setCargando] = useState(false);

  async function salir() {
    setCargando(true);
    try {
      const res = await fetch(apiUrl, { method: "POST" });
      if (!res.ok) throw new Error();
    } catch {}
    window.location.replace(redirectUrl);
  }

  return (
    <button
      type="button"
      onClick={salir}
      disabled={cargando}
      className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-brand-100/80 transition hover:bg-red-500/15 hover:text-red-200 disabled:opacity-50"
    >
      <FiLogOut size={18} />
      {cargando ? "Cerrando..." : "Cerrar sesión"}
    </button>
  );
}
