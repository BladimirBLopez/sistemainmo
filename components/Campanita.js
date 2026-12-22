"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import { LuBell, LuBellOff } from "react-icons/lu";
import { hace } from "@/lib/formato";
import { cn } from "@/lib/cn";

// Avisos del panel. La ventana usa Radix Popover: se ubica sola,
// se cierra al tocar afuera o con Escape y funciona con teclado.
export default function Campanita({ tipo = "agente", className = "" }) {
  const [abierto, setAbierto] = useState(false);
  const [items, setItems] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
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
    <Popover.Root open={abierto} onOpenChange={o => { setAbierto(o); if (o) cargar(); }}>
      <Popover.Trigger
        aria-label="Notificaciones"
        className={cn("relative rounded-full p-2 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40", className)}
      >
        <LuBell size={20} />
        {noLeidas > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {noLeidas > 9 ? "9+" : noLeidas}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          className="z-50 w-[calc(100vw-1rem)] max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-lg outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95"
        >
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
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-slate-500">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <LuBellOff size={18} aria-hidden="true" />
                </span>
                No tienes avisos
              </div>
            )}
            {items.map(n => (
              <Link
                key={n.id}
                href={n.tipo?.startsWith("solicitud_") ? `/${tipo}/equipo?vista=solicitudes` : `/${tipo}/leads`}
                onClick={() => { if (!n.leida) marcar(n.id); setAbierto(false); }}
                className={cn("flex gap-3 border-b border-slate-100 px-4 py-3 text-sm last:border-0 hover:bg-slate-50", n.leida ? "text-slate-500" : "text-slate-800")}
              >
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.leida ? "bg-transparent" : "bg-brand-500")} aria-hidden="true" />
                <span className="min-w-0">
                  <span className={cn("block", !n.leida && "font-medium")}>{n.texto}</span>
                  <span className="mt-0.5 block text-xs text-slate-400">{hace(n.creado_en)}</span>
                </span>
              </Link>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
