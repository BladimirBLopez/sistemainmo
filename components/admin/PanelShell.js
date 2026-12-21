"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  FiMenu, FiX, FiHome, FiPlus, FiGrid, FiShoppingBag, FiCreditCard, FiSearch, FiUser
} from "react-icons/fi";
import MenuAdmin from "./MenuAdmin";
import MenuAdminCompacto from "./MenuAdminCompacto";
import BotonSalir from "@/components/BotonSalir";
import Campanita from "@/components/Campanita";


export default function PanelShell({ children }) {
  const [abierto, setAbierto] = useState(false);
  const [nuevo, setNuevo] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setNuevo(false);
    setAbierto(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = e => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-screen min-h-dvh bg-[#f1f4f9] lg:flex">
      {abierto && (
        <button
          aria-label="Cerrar menú"
          onClick={() => setAbierto(false)}
          className="fixed inset-0 z-40 bg-brand-950/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        id="menu-admin"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-y-auto bg-brand-950 p-5 text-white shadow-lift transition-transform duration-200 lg:hidden ${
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
          <button aria-label="Cerrar menú" onClick={() => setAbierto(false)}
            className="rounded-lg p-1 text-brand-200 hover:bg-white/10">
            <FiX size={22} />
          </button>
        </div>
        <MenuAdmin />
        <div className="mt-auto border-t border-white/10 pt-5">
          <Link href="/acceso?seleccionar=1"
            className="mb-1 flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-brand-100/80 transition hover:bg-white/10 hover:text-white">
            <FiUser size={18} />
            Mi cuenta
          </Link>
          <BotonSalir />
        </div>
      </aside>

      <aside className="sticky top-0 hidden h-screen w-20 shrink-0 flex-col items-center gap-6 overflow-y-auto border-r border-slate-200/60 bg-white py-5 lg:flex">
        <Link href="/admin" title="Inicio" aria-label="Inicio"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-500 text-white shadow-soft">
          <FiHome size={22} />
        </Link>
        <MenuAdminCompacto />
        <div className="mt-auto flex flex-col items-center gap-2">
          <Link href="/acceso?seleccionar=1" title="Mi cuenta" aria-label="Mi cuenta"
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition hover:bg-brand-50 hover:text-brand-700">
            <FiUser size={20} />
          </Link>
          <BotonSalir compacto />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-brand-950 px-4 py-3.5 md:px-6 lg:bg-[#f1f4f9]/90 lg:px-8 lg:py-5 lg:backdrop-blur">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-500 text-white shadow-soft">
              <FiHome size={16} />
            </span>
            <span className="font-display text-base font-bold text-white">BOLIVIA MARKET</span>
          </div>

          <div className="hidden items-center gap-5 lg:flex">
            <div className="flex h-11 w-72 items-center gap-2 rounded-2xl bg-white px-4 text-sm text-slate-400 shadow-soft">
              <FiSearch size={18} />
              <span>Buscar (pronto)</span>
            </div>
            <p suppressHydrationWarning className="text-sm font-semibold text-brand-600 first-letter:uppercase">
              {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: "America/La_Paz" })}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-2xl lg:bg-white lg:shadow-soft">
              <Campanita tipo="admin" className="text-white lg:text-slate-600" />
            </div>
            <div className="relative">
              <button
                onClick={() => setNuevo(v => !v)}
                aria-expanded={nuevo}
                className="btn-gold btn-sm lg:!bg-slate-900 lg:hover:!bg-slate-700"
              >
                <FiPlus size={16} /> Nuevo
              </button>
              {nuevo && <button aria-label="Cerrar" onClick={() => setNuevo(false)} className="fixed inset-0 z-40 cursor-default" />}
              {nuevo && (
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-2xl border border-slate-100 bg-white p-1.5 shadow-lift">
                  {[
                    ["Nuevo cliente", "/admin/clientes/nuevo"],
                    ["Nueva reserva", "/admin/ventas/reservar"],
                    ["Nueva venta", "/admin/ventas/vender"],
                    ["Nuevo interesado", "/admin/leads/nuevo"],
                    ["Nuevo inmueble", "/admin/propiedades/nueva"]
                  ].map(([t, h]) => (
                    <Link key={h} href={h} className="block rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                      {t}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <span className="hidden h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white lg:flex" title="Administrador">
              A
            </span>
          </div>
        </header>

        <main className="p-4 pb-24 md:p-6 md:pb-28 lg:px-8 lg:pb-8 lg:pt-2">{children}</main>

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
