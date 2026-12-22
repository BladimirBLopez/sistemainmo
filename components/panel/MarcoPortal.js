import Link from "next/link";
import { FiUser } from "react-icons/fi";
import BotonSalir from "@/components/BotonSalir";
import Marca from "./Marca";

// Marco de los portales (cliente e inversionista): una sola pantalla,
// sin menu. Mismo azul y logo que el panel.
export default function MarcoPortal({ etiqueta, children }) {
  return (
    <div className="marco-portal min-h-dvh bg-[#f4f6f8]">
      <header className="sticky top-0 z-30 bg-brand-950 pt-[env(safe-area-inset-top)] text-white print:hidden">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-2 sm:px-4 md:px-6">
          <Link href="/" className="min-w-0 px-2">
            <Marca etiqueta={etiqueta} oscuro />
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            <Link href="/acceso?seleccionar=1" aria-label="Mi cuenta"
              className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand-100 transition hover:bg-white/10 hover:text-white">
              <FiUser size={18} aria-hidden="true" />
              <span className="hidden sm:inline">Mi cuenta</span>
            </Link>
            <BotonSalir compacto sobreOscuro />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-4 md:px-6 lg:pt-8">
        {children}
      </main>
    </div>
  );
}
