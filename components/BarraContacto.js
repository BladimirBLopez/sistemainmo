"use client";

export default function BarraContacto() {
  const abrir = paso => () =>
    window.dispatchEvent(new CustomEvent("abrir-chat-inmo", { detail: { paso } }));
  const btnA = "flex-1 rounded-xl bg-brand-600 px-4 py-3 text-center text-sm font-bold text-white hover:bg-brand-700";
  const btnB = "flex-1 rounded-xl border border-brand-600 bg-white px-4 py-3 text-center text-sm font-bold text-brand-700 hover:bg-brand-50";
  return (
    <>
      <div className="mt-6 hidden max-w-md gap-3 md:flex">
        <button type="button" onClick={abrir("datos")} className={btnA}>Me interesa</button>
        <button type="button" onClick={abrir("libre")} className={btnB}>Preguntar al asistente</button>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t border-slate-200 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
        <button type="button" onClick={abrir("datos")} className={btnA}>Me interesa</button>
        <button type="button" onClick={abrir("libre")} className={btnB}>Preguntar al asistente</button>
      </div>
    </>
  );
}
