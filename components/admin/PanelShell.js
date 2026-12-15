"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { FiMenu, FiX, FiHome, FiPlus, FiGrid, FiShoppingBag, FiCreditCard } from "react-icons/fi";
import MenuAdmin from "./MenuAdmin";
import BotonSalir from "./BotonSalir";
import Campanita from "@/components/Campanita";

const TITULOS = {
  propiedades: "Inmuebles",
  clientes: "Clientes",
  leads: "Interesados",
  agentes: "Asesores",
  marketing: "Marketing",
  visitas: "Visitas",
  ventas: "Ventas y reservas",
  cobranza: "Cobranza",
  finanzas: "Finanzas",
  proyectos: "Proyectos",
  contratos: "Minutas y contratos",
  inversionistas: "Inversionistas",
  gastos: "Gastos de obra",
  proveedores: "Proveedores",
  comisiones: "Comisiones",
  reportes: "Reportes"
};

function tituloDe(pathname) {
  const seccion = (pathname || "").split("/")[2];
  return TITULOS[seccion] || "Inicio";
}

export default function PanelShell({ children }) {
  const [abierto, setAbierto] = useState(false);
  const pathname = usePathname();
  const [nuevo, setNuevo] = useState(false);

  useEffect(() => {
    setNuevo(false);
  }, [pathname]);

  useEffect(() => {
    setAbierto(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = e => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-screen min-h-dvh bg-slate-50 lg:flex">
      {abierto && (
        <button
          aria-label="Cerrar menú"
          onClick={() => setAbierto(false)}
          className="fixed inset-0 z-40 bg-brand-950/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        id="menu-admin"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-y-auto bg-brand-950 p-5 text-white shadow-lift transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          abierto ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-500 text-white shadow-soft">
              <FiHome size={20} />
            </span>
            <div className="leading-tight">
              <h2 className="font-display text-base font-bold">BOLIVIA MARKET</h2>
              <p className="text-xs text-brand-300">Gestión inmobiliaria</p>
            </div>
          </div>
          <button
            aria-label="Cerrar menú"
            onClick={() => setAbierto(false)}
            className="rounded-lg p-1 text-brand-200 hover:bg-white/10 lg:hidden"
          >
            <FiX size={22} />
          </button>
        </div>

        <MenuAdmin />

        <div className="mt-auto border-t border-white/10 pt-5">
          <BotonSalir />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-brand-950 px-4 py-3.5 md:px-6 lg:border-slate-200/70 lg:bg-white/85 lg:backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              aria-label="Abrir menú"
              aria-expanded={abierto}
              aria-controls="menu-admin"
              onClick={() => setAbierto(true)}
              className="hidden"
            >
              <FiMenu size={22} />
            </button>
            <div className="leading-tight">
              <div className="flex items-center gap-2.5 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-500 text-white shadow-soft"><FiHome size={16} /></span>
              <span className="font-display text-base font-bold text-white">BOLIVIA MARKET</span>
            </div>
              <p className="hidden text-xs font-medium uppercase tracking-wider text-gold-600 lg:block">
                Panel administrativo
              </p>
              <h1 className="hidden font-display text-lg font-bold text-slate-900 lg:block">
                {tituloDe(pathname)}
              </h1>
            </div>
          </div>

        <div className="flex items-center gap-3">
            <Campanita tipo="admin" className="text-white lg:text-slate-600" />
            <p suppressHydrationWarning className="hidden text-sm text-brand-200 first-letter:uppercase md:block lg:text-slate-500">
              {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: "America/La_Paz" })}
            </p>
            <div className="relative">
              <button
                onClick={() => setNuevo(v => !v)}
                aria-expanded={nuevo}
                className="btn-gold btn-sm"
              >
                <FiPlus size={16} /> Nuevo
              </button>
              {nuevo && <button aria-label="Cerrar" onClick={() => setNuevo(false)} className="fixed inset-0 z-40 cursor-default" />}
              {nuevo && (
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lift">
                  {[
                    ["Nuevo cliente", "/admin/clientes/nuevo"],
                    ["Nueva reserva", "/admin/ventas/reservar"],
                    ["Nueva venta", "/admin/ventas/vender"],
                    ["Nuevo interesado", "/admin/leads/nuevo"],
                    ["Nuevo inmueble", "/admin/propiedades/nueva"]
                  ].map(([t, h]) => (
                    <Link key={h} href={h} className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                      {t}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="p-4 pb-24 md:p-6 lg:pb-6">{children}</main>

        <nav aria-label="Barra inferior" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-lift lg:hidden">
          {[
            ["Inicio", FiGrid, "/admin", true],
            ["Ventas", FiShoppingBag, "/admin/ventas", false],
            ["Cobranza", FiCreditCard, "/admin/cobranza", false]
          ].map(([t, Ico, h, exacto]) => {
            const on = exacto ? pathname === h : (pathname || "").startsWith(h);
            return (
              <Link key={h} href={h} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${on ? "text-brand-700" : "text-slate-500"}`}>
                <Ico size={20} />
                {t}
              </Link>
            );
          })}
          <button onClick={() => setAbierto(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-slate-500">
            <FiMenu size={20} />
            Más
          </button>
        </nav>
      </div>
    </div>
  );
}
