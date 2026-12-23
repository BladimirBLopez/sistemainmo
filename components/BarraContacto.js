"use client";

// "Me interesa" y "Preguntar al asistente" abren el chat de la
// ficha (ChatPublico), que registra al interesado.
const abrir = paso => () =>
  window.dispatchEvent(new CustomEvent("abrir-chat-inmo", { detail: { paso } }));

// Los dos botones, apilados (columna de la ficha en computadora).
export function BotonesContacto() {
  return (
    <div className="space-y-2.5">
      <button type="button" onClick={abrir("datos")} className="btn-primary btn-lg w-full">Me interesa</button>
      <button type="button" onClick={abrir("libre")} className="btn-secondary w-full">Preguntar al asistente</button>
    </div>
  );
}

// Barra fija abajo en el celular y la tableta.
export default function BarraContacto() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t border-slate-200 bg-white/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      <button type="button" onClick={abrir("datos")} className="btn-primary flex-1">Me interesa</button>
      <button type="button" onClick={abrir("libre")} className="btn-secondary flex-1">Preguntar al asistente</button>
    </div>
  );
}
