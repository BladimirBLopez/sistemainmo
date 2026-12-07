"use client";

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP || "59169356292";

export default function BarraContacto({ titulo = "" }) {
  const abrirChat = () => window.dispatchEvent(new Event("abrir-chat-inmo"));
  const wa = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hola, me interesa la propiedad: ${titulo}`)}`;
  const btnChat = "flex-1 rounded-xl bg-brand-600 px-4 py-3 text-center text-sm font-bold text-white hover:bg-brand-700";
  const btnWa = "flex-1 rounded-xl bg-[#00a884] px-4 py-3 text-center text-sm font-bold text-white hover:opacity-90";
  return (
    <>
      <div className="mt-6 hidden max-w-md gap-3 md:flex">
        <button type="button" onClick={abrirChat} className={btnChat}>Me interesa</button>
        <a href={wa} target="_blank" rel="noopener noreferrer" className={btnWa}>WhatsApp</a>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-3 border-t border-slate-200 bg-white p-3 md:hidden">
        <button type="button" onClick={abrirChat} className={btnChat}>Me interesa</button>
        <a href={wa} target="_blank" rel="noopener noreferrer" className={btnWa}>WhatsApp</a>
      </div>
    </>
  );
}
