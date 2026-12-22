"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiArrowLeft, FiHome, FiMenu, FiPlus, FiUser, FiChevronDown } from "react-icons/fi";
import Campanita from "@/components/Campanita";
import BotonSalir from "@/components/BotonSalir";
import HojaInferior from "@/components/HojaInferior";
import { ContextoMarco } from "./Volver";
import { MENUS, itemDeRuta, esActivo, pestanasDe } from "./menus";

// oscuro: sobre el encabezado azul del celular.
function Marca({ etiqueta, oscuro = false }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gold-400 ${oscuro ? "bg-white/10" : "bg-brand-950"}`}>
        <FiHome size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className={`block truncate font-display text-[15px] font-bold ${oscuro ? "text-white" : "text-brand-950"}`}>Bolivia Market</span>
        <span className={`block truncate text-xs ${oscuro ? "text-brand-300" : "text-slate-500"}`}>{etiqueta}</span>
      </span>
    </span>
  );
}

// Menu completo: lateral en computadora y hoja "Mas" en el celular.
// En la hoja se omiten las secciones que ya estan en la barra inferior.
function MenuCompleto({ menu, ruta, enHoja = false }) {
  const omitir = new Set(enHoja ? menu.pestanas : []);
  const secciones = menu.secciones
    .map(s => ({ ...s, items: s.items.filter(i => !omitir.has(i.href)) }))
    .filter(s => s.items.length);

  return (
    <nav aria-label="Menú" className="space-y-5">
      {secciones.map((s, i) => (
        <div key={s.titulo ?? i}>
          {s.titulo && (
            <p className="px-3 pb-1.5 text-xs font-semibold text-slate-400">{s.titulo}</p>
          )}
          <div className={enHoja ? "grid grid-cols-3 gap-2" : "space-y-0.5"}>
            {s.items.map(({ nombre, Icono, href, color }) => {
              const on = esActivo(menu, ruta, href);
              return enHoja ? (
                <Link
                  key={href}
                  href={href}
                  aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-2 rounded-2xl border px-1 py-3 text-center text-xs font-medium transition ${
                    on ? "border-brand-300 bg-brand-50 text-brand-900" : "border-[#e2e6ec] bg-white text-slate-700 active:bg-slate-100"
                  }`}
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-full ${color || s.color || "bg-brand-100 text-brand-700"}`}>
                    <Icono size={19} aria-hidden="true" />
                  </span>
                  <span className="leading-tight">{nombre}</span>
                </Link>
              ) : (
                <Link
                  key={href}
                  href={href}
                  aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                    on
                      ? "bg-brand-50 font-semibold text-brand-900 shadow-[inset_3px_0_0_0_#c8923a]"
                      : "font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icono size={18} aria-hidden="true" className={on ? "text-brand-700" : "text-slate-400"} />
                  {nombre}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function ListaCrear({ menu }) {
  return (
    <div className="space-y-1.5">
      {menu.crear.map(({ nombre, href, Icono }) => (
        <Link
          key={href}
          href={href}
          className="flex items-center gap-3 rounded-2xl border border-[#e2e6ec] bg-white px-4 py-3.5 text-[15px] font-medium text-slate-800 active:bg-slate-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Icono size={18} aria-hidden="true" />
          </span>
          {nombre}
        </Link>
      ))}
    </div>
  );
}

export default function MarcoPanel({ espacio, children }) {
  const menu = MENUS[espacio];
  const ruta = usePathname() || "";
  const [hoja, setHoja] = useState(null); // "mas" | "crear" | null
  const [nuevoAbierto, setNuevoAbierto] = useState(false);
  const [volver, setVolver] = useState(null);
  const [accion, setAccion] = useState(null);

  useEffect(() => {
    setHoja(null);
    setNuevoAbierto(false);
  }, [ruta]);

  const registrarVolver = useCallback(v => setVolver(v), []);
  const registrarAccion = useCallback(a => setAccion(a), []);
  const contexto = useMemo(() => ({ registrarVolver, registrarAccion }), [registrarVolver, registrarAccion]);

  const actual = itemDeRuta(menu, ruta);
  const enRaiz = !actual || ruta === actual.base;
  // Flecha del celular: la del "Volver" de la pagina; si no tiene,
  // la seccion a la que pertenece.
  const atras = volver?.href ?? (enRaiz ? null : actual.item.href);
  const titulo = actual?.item.nombre ?? menu.etiqueta;
  const pestanas = pestanasDe(menu);
  const masActivo = !pestanas.some(p => p.href === actual?.item.href);
  const unSoloCrear = menu.crear.length === 1 ? menu.crear[0] : null;
  // Boton flotante: la accion de la pantalla. En Inicio, si no tiene,
  // abre "Crear". En las demas pantallas sin accion no aparece.
  const flotante = accion ? { href: accion.href, nombre: accion.texto } : unSoloCrear;
  const conFlotante = Boolean(accion) || ruta === menu.raiz;

  return (
    <ContextoMarco.Provider value={contexto}>
      <div className="marco-panel min-h-dvh bg-[#f4f6f8] lg:flex">
        {/* Computadora: menu lateral */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[#e2e6ec] bg-white print:hidden lg:flex">
          <Link href={menu.raiz} className="px-5 py-5">
            <Marca etiqueta={menu.etiqueta} />
          </Link>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <MenuCompleto menu={menu} ruta={ruta} />
          </div>
          <div className="space-y-0.5 border-t border-[#e2e6ec] p-3">
            <Link href="/acceso?seleccionar=1"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <FiUser size={18} aria-hidden="true" /> Mi cuenta
            </Link>
            <BotonSalir />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Encabezado */}
          <header className="sticky top-0 z-30 bg-brand-950 pt-[env(safe-area-inset-top)] text-white print:hidden lg:bg-[#f4f6f8]/90 lg:text-slate-800 lg:backdrop-blur">
            <div className="flex h-14 items-center justify-between gap-2 px-2 sm:px-4 lg:h-16 lg:px-8">
              {/* Celular */}
              <div className="flex min-w-0 items-center gap-1 lg:hidden">
                {atras ? (
                  <>
                    <Link href={atras} aria-label={volver?.texto ? `Volver: ${volver.texto}` : "Volver"}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white active:bg-white/10">
                      <FiArrowLeft size={22} />
                    </Link>
                    <p className="truncate text-[17px] font-semibold text-white">{titulo}</p>
                  </>
                ) : (
                  <Link href={menu.raiz} className="min-w-0 px-2">
                    <Marca etiqueta={menu.etiqueta} oscuro />
                  </Link>
                )}
              </div>

              {/* Computadora */}
              <p suppressHydrationWarning className="hidden text-sm font-medium text-slate-500 first-letter:uppercase lg:block">
                {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: "America/La_Paz" })}
              </p>

              <div className="flex shrink-0 items-center gap-2">
                <Campanita tipo={espacio} className="text-white hover:!bg-white/10 lg:text-slate-600 lg:hover:!bg-slate-100" />

                <div className="relative hidden lg:block">
                  {unSoloCrear ? (
                    <Link href={unSoloCrear.href} className="btn-gold btn-sm">
                      <FiPlus size={16} /> {unSoloCrear.nombre}
                    </Link>
                  ) : (
                    <>
                      <button type="button" onClick={() => setNuevoAbierto(v => !v)} aria-expanded={nuevoAbierto} className="btn-gold btn-sm">
                        <FiPlus size={16} /> Nuevo <FiChevronDown size={14} />
                      </button>
                      {nuevoAbierto && (
                        <>
                          <button type="button" aria-label="Cerrar" onClick={() => setNuevoAbierto(false)} className="fixed inset-0 z-40 cursor-default" />
                          <div className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-[#e2e6ec] bg-white p-1.5 shadow-lift">
                            {menu.crear.map(({ nombre, href, Icono }) => (
                              <Link key={href} href={href} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                                <Icono size={16} className="text-slate-400" aria-hidden="true" /> {nombre}
                              </Link>
                            ))}
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-4 md:px-6 lg:px-8 lg:pb-10 lg:pt-2 print:p-0">
            {children}
          </main>
        </div>

        {/* Celular: boton flotante para crear */}
        {conFlotante && (
          flotante ? (
            <Link href={flotante.href} aria-label={flotante.nombre}
              className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-500 text-brand-950 shadow-lift active:scale-95 print:hidden lg:hidden">
              <FiPlus size={26} />
            </Link>
          ) : (
            <button type="button" onClick={() => setHoja("crear")} aria-label="Crear"
              className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-500 text-brand-950 shadow-lift active:scale-95 print:hidden lg:hidden">
              <FiPlus size={26} />
            </button>
          )
        )}

        {/* Celular: barra inferior */}
        <nav aria-label="Barra inferior"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#e2e6ec] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden">
          {pestanas.map(({ nombre, Icono, href }) => {
            const on = actual?.item.href === href;
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pb-2 pt-2 text-[11px] ${on ? "font-semibold text-brand-900" : "font-medium text-slate-500"}`}>
                <span className={`flex h-7 w-14 items-center justify-center rounded-full transition ${on ? "bg-brand-100" : ""}`}>
                  <Icono size={20} aria-hidden="true" />
                </span>
                {nombre}
              </Link>
            );
          })}
          <button type="button" onClick={() => setHoja("mas")} aria-expanded={hoja === "mas"}
            className={`flex flex-col items-center gap-1 pb-2 pt-2 text-[11px] ${masActivo ? "font-semibold text-brand-900" : "font-medium text-slate-500"}`}>
            <span className={`flex h-7 w-14 items-center justify-center rounded-full transition ${masActivo ? "bg-brand-100" : ""}`}>
              <FiMenu size={20} aria-hidden="true" />
            </span>
            Más
          </button>
        </nav>

        <HojaInferior abierta={hoja === "mas"} alCerrar={() => setHoja(null)} titulo="Menú">
          <MenuCompleto menu={menu} ruta={ruta} enHoja />
          <div className="mt-5 space-y-0.5 rounded-2xl border border-[#e2e6ec] bg-white p-1.5">
            <Link href="/acceso?seleccionar=1"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 active:bg-slate-100">
              <FiUser size={18} aria-hidden="true" /> Mi cuenta
            </Link>
            <BotonSalir />
          </div>
        </HojaInferior>

        {!unSoloCrear && (
          <HojaInferior abierta={hoja === "crear"} alCerrar={() => setHoja(null)} titulo="Crear">
            <ListaCrear menu={menu} />
          </HojaInferior>
        )}
      </div>
    </ContextoMarco.Provider>
  );
}
