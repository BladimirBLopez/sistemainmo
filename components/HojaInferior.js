"use client";

import { useState } from "react";
import { Drawer } from "vaul";
import { FiX } from "react-icons/fi";

// Hoja que sube desde abajo (como en las apps del celular). Se cierra
// deslizando hacia abajo, tocando afuera, con la X o con Escape.
// Dos formas de uso:
//  - Montada solo cuando se muestra: <HojaInferior alCerrar={...}>.
//    Al cerrar, anima la salida y despues llama a alCerrar.
//  - Siempre montada: <HojaInferior abierta={...} alCerrar={...}>.
export default function HojaInferior({ titulo, alCerrar, children, acciones, abierta }) {
  const controlada = abierta !== undefined;
  const [visible, setVisible] = useState(true);
  const open = controlada ? abierta : visible;

  const cerrar = () => (controlada ? alCerrar() : setVisible(false));

  return (
    <Drawer.Root
      open={open}
      onOpenChange={o => { if (!o) cerrar(); }}
      onAnimationEnd={o => { if (!o && !controlada) alCerrar(); }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[70] bg-brand-950/50" />
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[70] mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-3xl bg-slate-50 outline-none"
        >
          <div className="flex justify-center pt-2.5" aria-hidden="true">
            <span className="h-1.5 w-11 rounded-full bg-slate-300" />
          </div>
          <header className="flex items-center justify-between gap-3 px-5 py-3">
            <Drawer.Title className="font-display text-lg font-bold text-slate-900">{titulo}</Drawer.Title>
            <button
              type="button"
              onClick={cerrar}
              aria-label="Cerrar"
              className="rounded-full bg-slate-200/70 p-2 text-slate-700 transition hover:bg-slate-200"
            >
              <FiX size={18} />
            </button>
          </header>

          <div
            data-vaul-no-drag
            className={`min-h-0 flex-1 overflow-y-auto px-5 ${acciones ? "pb-4" : "pb-[calc(1.25rem+env(safe-area-inset-bottom))]"}`}
          >
            {children}
          </div>

          {acciones && (
            <footer className="border-t border-slate-200 bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
              {acciones}
            </footer>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
