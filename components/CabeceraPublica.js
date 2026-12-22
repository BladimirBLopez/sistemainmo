import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";
import BotonIngresar from "@/components/BotonIngresar";
import Marca from "@/components/panel/Marca";

// Cabecera de todas las paginas publicas (el mapa tiene la suya, con
// el buscador). Azul de marca, como el panel y los portales.
// volver: { href, texto } muestra la flecha para volver.
export default function CabeceraPublica({ conSesion = false, volver = null, ancho = "max-w-6xl" }) {
  return (
    <header className="sticky top-0 z-30 bg-brand-950 pt-[env(safe-area-inset-top)] text-white print:hidden">
      <div className={`mx-auto flex h-14 ${ancho} items-center gap-1 px-2 sm:px-4`}>
        {volver && (
          <Link href={volver.href} aria-label={`Volver: ${volver.texto}`} title={volver.texto}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/10">
            <FiArrowLeft size={22} aria-hidden="true" />
          </Link>
        )}
        <Link href="/" className="mr-auto min-w-0 px-2">
          <Marca etiqueta="Constructora y bienes raíces" oscuro />
        </Link>
        <Link href="/publicar" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-brand-100 hover:bg-white/10 sm:inline-block">
          Publicar mi inmueble
        </Link>
        <BotonIngresar conSesion={conSesion}
          className="shrink-0 rounded-lg border border-white/25 px-3 py-2 text-sm font-medium text-white hover:bg-white/10" />
      </div>
    </header>
  );
}
