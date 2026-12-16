"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { FiMap, FiX } from "react-icons/fi";

const MapaPublico = dynamic(() => import("./MapaPublico"), {
  ssr: false,
  loading: () => <p className="p-6 text-sm text-slate-500">Cargando mapa...</p>
});

export default function BotonMapa({ operacion = "", tipo = "" }) {
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    const tecla = e => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = antes;
    };
  }, [abierto]);

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="btn-primary">
        <FiMap size={16} /> Ver en mapa
      </button>
      {abierto && (
        <div className="fixed inset-0 z-[60] flex flex-col bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <p className="font-bold text-slate-900">Propiedades en el mapa</p>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar mapa"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700">
              <FiX size={20} />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <MapaPublico operacion={operacion} tipo={tipo} />
          </div>
        </div>
      )}
    </>
  );
}
