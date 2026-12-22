"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LuHouse, LuMap, LuSquarePlus } from "react-icons/lu";
import BotonIngresar from "@/components/BotonIngresar";

const ITEMS = [
  { nombre: "Inicio", href: "/", Icono: LuHouse },
  { nombre: "Mapa", href: "/mapa", Icono: LuMap },
  { nombre: "Publicar", href: "/publicar", Icono: LuSquarePlus }
];

const CLASE = "flex flex-col items-center gap-1 py-1 text-[10.5px]";

// Barra inferior de la pagina publica en el celular (como en una app).
// Deja su propio espacio al final para no tapar el contenido.
export default function NavPublica({ conSesion = false }) {
  const ruta = usePathname();

  return (
    <>
      <div aria-hidden="true" className="h-[calc(5rem+env(safe-area-inset-bottom))] lg:hidden" />
      <nav aria-label="Barra inferior"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-4 rounded-2xl bg-slate-900 py-2 shadow-lift print:hidden lg:hidden">
        {ITEMS.map(({ nombre, href, Icono }) => {
          const on = ruta === href;
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`${CLASE} ${on ? "font-semibold text-white" : "font-medium text-slate-400"}`}>
              <Icono size={20} aria-hidden="true" />
              {nombre}
            </Link>
          );
        })}
        <BotonIngresar conSesion={conSesion} conIcono className={`${CLASE} font-medium text-slate-400`} />
      </nav>
    </>
  );
}
