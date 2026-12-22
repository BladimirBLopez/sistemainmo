"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FiBell } from "react-icons/fi";

function hace(f) {
  const m = Math.max(0, Math.round((Date.now() - new Date(f).getTime()) / 60000));
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

export default function Campanita({ tipo = "agente", className = "" }) {
  const [abierto, setAbierto] = useState(false);
  const [items, setItems] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const caja = useRef(null);
  const url = `/api/${tipo}/notificaciones`;

  const cargar = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      setItems(Array.isArray(d.items) ? d.items : []);
      setNoLeidas(Number(d.no_leidas) || 0);
    } catch {}
  }, [url]);

  useEffect(() => {
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 45000);
    const v = () => { if (!document.hidden) cargar(); };
    document.addEventListener("visibilitychange", v);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", v);
    };
  }, [cargar]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = e => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("touchstart", fuera);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("touchstart", fuera);
    };
  }, [abierto]);

  async function marcar(id) {
    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : {})
      });
    } catch {}
    cargar();
  }

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => { setAbierto(v => !v); cargar(); }}
        aria-label="Notificaciones"
        aria-expanded={abierto}
        className={`relative rounded-lg p-2 hover:bg-white/10 lg:hover:bg-slate-100 ${className}`}
      >
        <FiBell size={20} />
        {noLeidas > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {noLeidas > 9 ? "9+" : noLeidas}
          </span>
        )}
      </button>

      {abierto && (
        <div className="fixed right-2 top-16 z-50 w-[92vw] max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-lift">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold">Avisos</p>
            {noLeidas > 0 && (
              <button type="button" onClick={() => marcar(null)} className="text-xs font-medium text-brand-700 hover:underline">
                Marcar todo como leído
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {items.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-slate-500">No tienes avisos</p>
            )}
            {items.map(n => (
              <Link
                key={n.id}
                href={n.tipo?.startsWith("solicitud_") ? `/${tipo}/equipo?vista=solicitudes` : `/${tipo}/leads`}
                onClick={() => { if (!n.leida) marcar(n.id); setAbierto(false); }}
                className={`block border-b border-slate-100 px-4 py-3 text-sm hover:bg-slate-50 ${n.leida ? "text-slate-500" : "bg-amber-50/60 font-medium"}`}
              >
                <p>{n.texto}</p>
                <p className="mt-0.5 text-xs font-normal text-slate-400">{hace(n.creado_en)}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
