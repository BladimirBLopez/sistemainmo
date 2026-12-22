"use client";

import { LuTriangleAlert } from "react-icons/lu";

// Pantalla cuando algo falla al cargar (admin y asesor).
export default function ErrorPanel({ reset }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/70 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <LuTriangleAlert size={22} aria-hidden="true" />
        </span>
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">Algo salió mal</h2>
        <p className="mt-1.5 text-sm text-slate-600">
          No se pudo cargar esta pantalla. Intenta de nuevo; si sigue igual, avísanos.
        </p>
        <button type="button" onClick={() => reset()} className="btn-primary mt-5 w-full">
          Reintentar
        </button>
      </div>
    </div>
  );
}
