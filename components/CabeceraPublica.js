import Link from "next/link";
import { LuArrowLeft } from "react-icons/lu";
import BotonIngresar from "@/components/BotonIngresar";
import Marca from "@/components/panel/Marca";

// Cabecera de todas las paginas publicas (el mapa tiene la suya, con
// el buscador). Blanca, como el panel y los portales.
// volver: { href, texto } muestra la flecha para volver.
export default function CabeceraPublica({ conSesion = false, volver = null, ancho = "max-w-6xl" }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden">
      <div className={`mx-auto flex h-14 ${ancho} items-center gap-1 px-2 sm:px-4`}>
        {volver && (
          <Link href={volver.href} aria-label={`Volver: ${volver.texto}`} title={volver.texto}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100">
            <LuArrowLeft size={22} aria-hidden="true" />
          </Link>
        )}
        <Link href="/" className="mr-auto min-w-0 px-2">
          <Marca etiqueta="Constructora y bienes raíces" />
        </Link>
        <Link href="/publicar" className="hidden rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:inline-block">
          Publicar mi inmueble
        </Link>
        <BotonIngresar conSesion={conSesion} className="btn-primary btn-sm shrink-0" />
      </div>
    </header>
  );
}
