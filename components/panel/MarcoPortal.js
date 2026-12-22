import Link from "next/link";
import { LuUser } from "react-icons/lu";
import BotonSalir from "@/components/BotonSalir";
import Marca from "./Marca";

// Marco de los portales (cliente e inversionista): una sola pantalla,
// sin menu. Mismo azul y logo que el panel.
export default function MarcoPortal({ etiqueta, children }) {
  return (
    <div className="marco-portal min-h-dvh bg-lienzo">
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-lienzo/85 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-2 sm:px-4 md:px-6">
          <Link href="/" className="min-w-0 px-2">
            <Marca etiqueta={etiqueta} />
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            <Link href="/acceso?seleccionar=1" aria-label="Mi cuenta"
              className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <LuUser size={18} aria-hidden="true" />
              <span className="hidden sm:inline">Mi cuenta</span>
            </Link>
            <BotonSalir compacto />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-4 md:px-6 lg:pt-8">
        {children}
      </main>
    </div>
  );
}
