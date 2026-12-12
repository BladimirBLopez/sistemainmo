"use client";

import { useCallback, useState } from "react";
import { FiFileText, FiShare2, FiVideo } from "react-icons/fi";
import PanelFicha from "./PanelFicha";
import PanelRedes from "./PanelRedes";
import PanelVideo from "./PanelVideo";

const ACCIONES = [
  { id: "pdf", etiqueta: "Ficha PDF", detalle: "Para clientes", Icono: FiFileText },
  { id: "redes", etiqueta: "Redes", detalle: "Facebook · Instagram", Icono: FiShare2 },
  { id: "video", etiqueta: "Video", detalle: "Reels · Estados", Icono: FiVideo }
];

export default function AccionesMarketing({ propiedadId, modo = "admin" }) {
  const [panel, setPanel] = useState(null);
  const cerrar = useCallback(() => setPanel(null), []);

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        Material para compartir
      </p>

      <div className="grid grid-cols-3 gap-2">
        {ACCIONES.map(({ id, etiqueta, detalle, Icono, pronto }) => (
          <button
            key={id}
            type="button"
            disabled={pronto}
            aria-haspopup="dialog"
            onClick={() => setPanel(id)}
            className="flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-soft transition active:scale-95 disabled:opacity-50"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Icono size={18} />
            </span>
            <span className="text-sm font-semibold text-slate-900">{etiqueta}</span>
            <span className="text-[11px] leading-tight text-slate-500">{detalle}</span>
          </button>
        ))}
      </div>

      {panel === "pdf" && (
        <PanelFicha propiedadId={propiedadId} modo={modo} alCerrar={cerrar} />
      )}
      {panel === "redes" && (
        <PanelRedes propiedadId={propiedadId} modo={modo} alCerrar={cerrar} />
      )}
      {panel === "video" && (
        <PanelVideo propiedadId={propiedadId} modo={modo} alCerrar={cerrar} />
      )}
    </div>
  );
}
