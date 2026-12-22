"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiHome, FiMap, FiPlusSquare } from "react-icons/fi";
import BotonIngresar from "@/components/BotonIngresar";

const ITEMS = [
  { nombre: "Inicio", href: "/", Icono: FiHome },
  { nombre: "Mapa", href: "/mapa", Icono: FiMap },
  { nombre: "Publicar", href: "/publicar", Icono: FiPlusSquare }
];

const CLASE = "flex flex-col items-center gap-1 pb-2 pt-2 text-[11px]";

// Barra inferior de la pagina publica en el celular (como en una app).
// Deja su propio espacio al final para no tapar el contenido.
export default function NavPublica({ conSesion = false }) {
  const ruta = usePathname();

  return (
    <>
      <div aria-hidden="true" className="h-[calc(4rem+env(safe-area-inset-bottom))] lg:hidden" />
      <nav aria-label="Barra inferior"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#e2e6ec] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden">
        {ITEMS.map(({ nombre, href, Icono }) => {
          const on = ruta === href;
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`${CLASE} ${on ? "font-semibold text-brand-900" : "font-medium text-slate-500"}`}>
              <span className={`flex h-7 w-14 items-center justify-center rounded-full ${on ? "bg-brand-100" : ""}`}>
                <Icono size={20} aria-hidden="true" />
              </span>
              {nombre}
            </Link>
          );
        })}
        <BotonIngresar conSesion={conSesion} conIcono className={`${CLASE} font-medium text-slate-500`} />
      </nav>
    </>
  );
}
