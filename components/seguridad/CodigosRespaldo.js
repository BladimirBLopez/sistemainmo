"use client";

import { useState } from "react";
import { LuCopy, LuDownload } from "react-icons/lu";
import { EMPRESA } from "@/lib/empresa";

function textoCodigos(codigos) {
  return [
    `${EMPRESA.nombre}: códigos de respaldo`,
    "Cada código sirve una sola vez. Úsalos si no tienes tu celular.",
    "",
    ...codigos
  ].join("\n");
}

// Los 10 códigos de respaldo, que se ven una sola vez.
// alListo: se activa cuando la persona marca que ya los guardó.
export default function CodigosRespaldo({ codigos, alListo, textoListo = "Listo" }) {
  const [guardados, setGuardados] = useState(false);
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoCodigos(codigos));
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  function descargar() {
    const archivo = new Blob([textoCodigos(codigos) + "\n"], { type: "text/plain;charset=utf-8" });
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = "codigos-de-respaldo.txt";
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Guárdalos en un lugar seguro (anotados en papel o en tu gestor de contraseñas). Sirven si pierdes o cambias de celular. Cada uno funciona <b>una sola vez</b> y no los volveremos a mostrar.
      </p>

      <ol className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
        {codigos.map(c => (
          <li key={c} className="rounded-lg bg-white px-2 py-2 text-center text-base font-semibold tabular-nums tracking-wider text-slate-800 ring-1 ring-slate-200">
            {c}
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={copiar} className="btn-secondary">
          <LuCopy size={16} aria-hidden="true" /> {copiado ? "Copiados" : "Copiar"}
        </button>
        <button type="button" onClick={descargar} className="btn-secondary">
          <LuDownload size={16} aria-hidden="true" /> Descargar
        </button>
      </div>

      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" checked={guardados} onChange={e => setGuardados(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500" />
        Ya guardé mis códigos
      </label>

      <button type="button" className="btn-primary w-full" disabled={!guardados} onClick={alListo}>
        {textoListo}
      </button>
    </div>
  );
}
