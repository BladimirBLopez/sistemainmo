import { FcGoogle } from "react-icons/fc";

// Tarjeta "entra con Google para seguir" de /publicar y /trabaja.
export default function TarjetaGoogle({ titulo, texto, destino, error, children }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.15)] sm:p-7">
      {error && <p role="alert" className="alert alert-warn mb-4">{error}</p>}
      <h2 className="font-display text-xl font-semibold text-slate-900">{titulo}</h2>
      <p className="mt-2 text-sm text-slate-600">{texto}</p>
      <a href={`/api/auth/google?destino=${destino}`} rel="noreferrer"
        className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-brand-300 hover:bg-slate-50">
        <FcGoogle size={20} aria-hidden="true" /> Continuar con Google
      </a>
      <p className="mt-3 text-center text-xs text-slate-500">No necesitas crear una contraseña.</p>
      {children && <div className="mt-5 border-t border-slate-100 pt-5">{children}</div>}
    </section>
  );
}
