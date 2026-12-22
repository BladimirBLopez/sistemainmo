"use client";

import { useState } from "react";

export default function PestanasFicha({ pestanas, paneles, inicial }) {
  const [activa, setActiva] = useState(inicial || pestanas[0]?.[0]);

  return (
    <div>
      <div
        role="tablist"
        className="mb-4 flex gap-5 overflow-x-auto border-b border-slate-200/80"
      >
        {pestanas.map(([clave, texto]) => (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={activa === clave}
            onClick={() => setActiva(clave)}
            className={`-mb-px whitespace-nowrap border-b-2 py-2.5 text-sm font-semibold transition-colors ${
              activa === clave
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-500 hover:text-brand-800"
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
