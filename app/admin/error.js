"use client";

export default function ErrorAdmin({ reset }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Algo salió mal
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          No se pudo cargar esta pantalla. Intenta de nuevo.
        </p>
        <button type="button" onClick={() => reset()} className="btn-primary mt-4">
          Reintentar
        </button>
      </div>
    </div>
  );
}
