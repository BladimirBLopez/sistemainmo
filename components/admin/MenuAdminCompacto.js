"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiGrid } from "react-icons/fi";
import { secciones } from "./MenuAdmin";

const base = "flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-150";
const activo = "bg-slate-900 text-white shadow-soft";
const inactivo = "text-slate-500 hover:bg-slate-100 hover:text-slate-900";

export default function MenuAdminCompacto() {
  const ruta = usePathname() || "";
  const esActivo = href => ruta === href || ruta.startsWith(`${href}/`);

  return (
    <nav aria-label="Menu administrativo" className="flex flex-col items-center gap-1">
      <Link href="/admin" title="Inicio" aria-label="Inicio"
        aria-current={ruta === "/admin" ? "page" : undefined}
        className={`${base} ${ruta === "/admin" ? activo : inactivo}`}>
        <FiGrid size={20} />
      </Link>
      {secciones.map(({ titulo, items }) => {
        const conLink = items.filter(i => i.href);
        if (conLink.length === 0) return null;
        return (
          <div key={titulo} className="flex flex-col items-center gap-1">
            <span className="my-2 h-px w-6 bg-slate-200" />
            {conLink.map(({ nombre, Icono, href }) => (
              <Link key={nombre} href={href} title={nombre} aria-label={nombre}
                aria-current={esActivo(href) ? "page" : undefined}
                className={`${base} ${esActivo(href) ? activo : inactivo}`}>
                <Icono size={20} />
              </Link>
            ))}
          </div>
        );
      })}
    </nav>
  );
}
