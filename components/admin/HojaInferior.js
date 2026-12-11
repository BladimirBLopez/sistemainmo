"use client";

import { useEffect, useRef } from "react";
import { FiX } from "react-icons/fi";

export default function HojaInferior({ titulo, alCerrar, children, acciones }) {
  const inicioY = useRef(null);

  useEffect(() => {
    function tecla(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        alCerrar();
      }
    }
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [alCerrar]);

  return (
    <div className="fixed inset-0 z-[70]">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={alCerrar}
        className="absolute inset-0 bg-black/50"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-xl animate-entrada flex-col rounded-t-3xl bg-slate-50 shadow-2xl"
      >
        <div
          onTouchStart={e => { inicioY.current = e.touches[0].clientY; }}
          onTouchEnd={e => {
            if (inicioY.current != null &&
                e.changedTouches[0].clientY - inicioY.current > 80) alCerrar();
            inicioY.current = null;
          }}
        >
          <div className="flex justify-center pt-2">
            <span className="h-1.5 w-12 rounded-full bg-slate-300" />
          </div>
          <header className="flex items-center justify-between px-5 py-3">
            <h2 className="font-display text-lg font-bold text-slate-900">{titulo}</h2>
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="rounded-lg bg-slate-200/70 p-2 text-slate-700"
            >
              <FiX size={20} />
            </button>
          </header>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>

        {acciones && (
          <footer className="border-t border-slate-200 bg-white px-5 pb-6 pt-3">
            {acciones}
          </footer>
        )}
      </section>
    </div>
  );
}
