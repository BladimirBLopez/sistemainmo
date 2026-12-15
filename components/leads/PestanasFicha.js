"use client";

import { useState } from "react";

export default function PestanasFicha({ pestanas, paneles, inicial }) {
  const [activa, setActiva] = useState(inicial || pestanas[0]?.[0]);

  return (
    <div>
      <div
        role="tablist"
        className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1"
      >
        {pestanas.map(([clave, texto]) => (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={activa === clave}
            onClick={() => setActiva(clave)}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activa === clave
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      {pestanas.map(([clave]) => (
        <div key={clave} role="tabpanel" hidden={activa !== clave}>
          {paneles[clave]}
        </div>
      ))}
    </div>
  );
}
