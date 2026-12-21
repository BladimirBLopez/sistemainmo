import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";

// Cabecera de las paginas publicas (proyecto, propiedad, publicar,
// invertir, trabaja). El inicio tiene la suya, con el buscador.
export default function CabeceraPublica({ conSesion = false, volver = null, ancho = "max-w-5xl" }) {
  return (
    <header className="border-b border-[#e2e6ec] bg-white">
      <div className={`mx-auto flex ${ancho} items-center justify-between gap-3 px-4 py-3.5`}>
        <Link href="/" className="font-display text-lg font-semibold text-brand-950">
          BOLIVIA MARKET
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium">
          {volver && (
            <Link href={volver.href} className="inline-flex items-center gap-1.5 text-slate-600 hover:text-brand-800">
              <FiArrowLeft size={15} aria-hidden="true" /> {volver.texto}
            </Link>
          )}
          <Link href={conSesion ? "/acceso?seleccionar=1" : "/acceso"} className="text-slate-600 hover:text-brand-800">
            {conSesion ? "Mi cuenta" : "Entrar"}
          </Link>
        </nav>
      </div>
    </header>
  );
}
