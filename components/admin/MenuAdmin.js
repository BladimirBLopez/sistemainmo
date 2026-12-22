"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FiGrid, FiHome, FiUsers, FiUserCheck, FiTarget, FiCalendar, FiFileText,
  FiCreditCard, FiBarChart2, FiBriefcase, FiShoppingBag, FiDollarSign, FiTruck, FiTrendingUp
} from "react-icons/fi";

// Rutas que pertenecen a otro item del menu (la ficha de un
// asesor se abre desde Equipo).
const ALIAS = { "/admin/equipo": ["/admin/agentes"] };

export function rutaActiva(ruta, href) {
  return [href, ...(ALIAS[href] ?? [])].some(h => ruta === h || ruta.startsWith(`${h}/`));
}

export const secciones = [
  {
    titulo: "Comercial",
    items: [
      { nombre: "Interesados", Icono: FiTarget, href: "/admin/leads" },
      { nombre: "Visitas", Icono: FiCalendar, href: "/admin/visitas" },
      { nombre: "Contactos", Icono: FiUsers, href: "/admin/clientes" }
    ]
  },
  {
    titulo: "Inventario",
    items: [
      { nombre: "Inmuebles", Icono: FiHome, href: "/admin/propiedades" },
      { nombre: "Proyectos", Icono: FiBriefcase, href: "/admin/proyectos" }
    ]
  },
  {
    titulo: "Ventas y cobros",
    items: [
      { nombre: "Ventas y reservas", Icono: FiShoppingBag, href: "/admin/ventas" },
      { nombre: "Cobranza", Icono: FiCreditCard, href: "/admin/cobranza" },
      { nombre: "Minutas y contratos", Icono: FiFileText, href: "/admin/contratos" }
    ]
  },
  {
    titulo: "Finanzas",
    items: [
      { nombre: "Historial financiero", Icono: FiDollarSign, href: "/admin/finanzas" },
      { nombre: "Inversionistas", Icono: FiTrendingUp, href: "/admin/inversionistas" },
      { nombre: "Reportes", Icono: FiFileText, href: "/admin/reportes" }
    ]
  },
  {
    titulo: "Obras",
    items: [
      { nombre: "Gastos de obra", Icono: FiDollarSign, href: "/admin/gastos" },
      { nombre: "Proveedores", Icono: FiTruck, href: "/admin/proveedores" }
    ]
  },
  {
    titulo: "Promoción",
    items: [
      { nombre: "Marketing", Icono: FiBarChart2, href: "/admin/marketing" }
    ]
  },
  {
    titulo: "Equipo",
    items: [
      { nombre: "Equipo", Icono: FiUserCheck, href: "/admin/equipo" },
      { nombre: "Comisiones", Icono: FiDollarSign, href: "/admin/comisiones" }
    ]
  }
];

const base =
  "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-all duration-150";
const activo =
  "bg-gradient-to-r from-white/15 to-white/5 font-semibold text-white shadow-[inset_3px_0_0_0_#d6aa45] [&_svg]:text-gold-300";
const inactivo = "text-brand-100/70 hover:bg-white/5 hover:text-white [&_svg]:text-brand-300/70 hover:[&_svg]:text-white";

function Titulo({ children }) {
  return (
    <p className="px-3 pb-1.5 pt-6 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand-300/50">
      {children}
    </p>
  );
}

export default function MenuAdmin() {
  const ruta = usePathname();

  const esActivo = href => rutaActiva(ruta, href);

  return (
    <nav className="space-y-0.5" aria-label="Menu administrativo">
      <Link
        href="/admin"
        aria-current={ruta === "/admin" ? "page" : undefined}
        className={`${base} ${ruta === "/admin" ? activo : inactivo}`}
      >
        <FiGrid size={18} /> Inicio
      </Link>

      {secciones.map(({ titulo, items }) => (
        <div key={titulo} className="space-y-1">
          <Titulo>{titulo}</Titulo>
          {items.map(({ nombre, Icono, href }) =>
            href ? (
              <Link
                key={nombre}
                href={href}
                aria-current={esActivo(href) ? "page" : undefined}
                className={`${base} ${esActivo(href) ? activo : inactivo}`}
              >
                <Icono size={18} />
                <span>{nombre}</span>
              </Link>
            ) : (
              <div
                key={nombre}
                aria-disabled="true"
                className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] text-brand-100/40"
              >
                <Icono size={18} />
                <span className="flex-1">{nombre}</span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-brand-200/60">
                  Pronto
                </span>
              </div>
            )
          )}
        </div>
      ))}
    </nav>
  );
}
