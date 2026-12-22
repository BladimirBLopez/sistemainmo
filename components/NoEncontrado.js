import Link from "next/link";
import { LuSearchX } from "react-icons/lu";

// Pantalla de "no encontrado" (enlace viejo, algo borrado o un
// numero mal escrito). volver: a donde lleva el boton.
export default function NoEncontrado({ volver = { href: "/", texto: "Ir al inicio" }, alto = "min-h-[60vh]" }) {
  return (
    <div className={`flex ${alto} items-center justify-center p-4`}>
      <div className="w-full max-w-sm rounded-2xl border border-slate-200/70 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <LuSearchX size={22} aria-hidden="true" />
        </span>
        <h1 className="mt-3 font-display text-lg font-semibold text-slate-900">No encontramos esta página</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Puede que se haya borrado o que el enlace esté mal escrito.
        </p>
        <Link href={volver.href} className="btn-primary mt-5 w-full">{volver.texto}</Link>
      </div>
    </div>
  );
}
