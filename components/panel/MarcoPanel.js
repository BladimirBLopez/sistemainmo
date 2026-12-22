"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { usePathname } from "next/navigation";
import { LuArrowLeft, LuMenu, LuPlus, LuUser, LuChevronDown } from "react-icons/lu";
import Campanita from "@/components/Campanita";
import BotonSalir from "@/components/BotonSalir";
import HojaInferior from "@/components/HojaInferior";
import { ContextoMarco } from "./Volver";
import { MENUS, itemDeRuta, esActivo, pestanasDe } from "./menus";
import Marca from "./Marca";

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
            <p className={`pb-1.5 text-xs font-semibold text-slate-400 ${enHoja ? "px-1" : "px-3"}`}>{s.titulo}</p>
          )}
          <div className={enHoja ? "grid grid-cols-3 gap-2" : "space-y-0.5"}>
            {s.items.map(({ nombre, Icono, href, color }) => {
              const on = esActivo(menu, ruta, href);
              return enHoja ? (
                <Link
                  key={href}
                  href={href}
                  aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-2 rounded-2xl px-1 py-3.5 text-center text-xs font-medium transition ${
                    on ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "bg-slate-50 text-slate-700 active:bg-slate-100"
                  }`}
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${color || s.color || "bg-brand-50 text-brand-600"}`}>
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
                      ? "bg-brand-50 font-semibold text-brand-700"
                      : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icono size={18} aria-hidden="true" className={on ? "text-brand-600" : "text-slate-400"} />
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
          className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3.5 text-[15px] font-medium text-slate-800 active:bg-slate-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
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
  const [volver, setVolver] = useState(null);
  const [accion, setAccion] = useState(null);

  useEffect(() => {
    setHoja(null);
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
      <div className="marco-panel min-h-dvh bg-white lg:flex">
        {/* Computadora: menu lateral */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white print:hidden lg:flex">
          <Link href={menu.raiz} className="px-5 py-5">
            <Marca etiqueta={menu.etiqueta} />
          </Link>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <MenuCompleto menu={menu} ruta={ruta} />
          </div>
          <div className="space-y-0.5 border-t border-slate-200/80 p-3">
            <Link href="/acceso?seleccionar=1"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <LuUser size={18} aria-hidden="true" /> Mi cuenta
            </Link>
            <BotonSalir />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Encabezado */}
          <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden lg:border-0">
            <div className="flex h-14 items-center justify-between gap-2 px-2 sm:px-4 lg:h-16 lg:px-8">
              {/* Celular */}
              <div className="flex min-w-0 items-center gap-1 lg:hidden">
                {atras ? (
                  <>
                    <Link href={atras} aria-label={volver?.texto ? `Volver: ${volver.texto}` : "Volver"}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 active:bg-slate-100">
                      <LuArrowLeft size={22} />
                    </Link>
                    <p className="truncate text-[17px] font-semibold text-slate-900">{titulo}</p>
                  </>
                ) : (
                  <Link href={menu.raiz} className="min-w-0 px-2">
                    <Marca etiqueta={menu.etiqueta} />
                  </Link>
                )}
              </div>

              {/* Computadora */}
              <p suppressHydrationWarning className="hidden text-sm font-medium text-slate-500 first-letter:uppercase lg:block">
                {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: "America/La_Paz" })}
              </p>

              <div className="flex shrink-0 items-center gap-2">
                <Campanita tipo={espacio} className="bg-slate-100 text-slate-600 hover:!bg-slate-200" />

                <div className="hidden lg:block">
                  {unSoloCrear ? (
                    <Link href={unSoloCrear.href} className="btn-primary btn-sm">
                      <LuPlus size={16} /> {unSoloCrear.nombre}
                    </Link>
                  ) : (
                    <Menu.Root>
                      <Menu.Trigger className="btn-primary btn-sm data-[state=open]:bg-brand-700">
                        <LuPlus size={16} /> Nuevo <LuChevronDown size={14} />
                      </Menu.Trigger>
                      <Menu.Portal>
                        <Menu.Content align="end" sideOffset={8}
                          className="z-50 min-w-[14rem] rounded-xl border border-slate-200 bg-white p-1 shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
                          <Menu.Label className="px-2.5 py-1.5 text-xs font-medium text-slate-500">Crear</Menu.Label>
                          <Menu.Separator className="-mx-1 my-1 h-px bg-slate-100" />
                          {menu.crear.map(({ nombre, href, Icono }) => (
                            <Menu.Item key={href} asChild>
                              <Link href={href} className="flex cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900">
                                <Icono size={16} className="text-slate-400" aria-hidden="true" /> {nombre}
                              </Link>
                            </Menu.Item>
                          ))}
                        </Menu.Content>
                      </Menu.Portal>
                    </Menu.Root>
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
              className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 active:scale-95 print:hidden lg:hidden">
              <LuPlus size={26} />
            </Link>
          ) : (
            <button type="button" onClick={() => setHoja("crear")} aria-label="Crear"
              className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30 active:scale-95 print:hidden lg:hidden">
              <LuPlus size={26} />
            </button>
          )
        )}

        {/* Celular: barra inferior oscura y flotante */}
        <nav aria-label="Barra inferior"
          className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-5 rounded-2xl bg-slate-900 py-2 shadow-lift print:hidden lg:hidden">
          {pestanas.map(({ nombre, Icono, href }) => {
            const on = actual?.item.href === href;
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-1 text-[10.5px] ${on ? "font-semibold text-white" : "font-medium text-slate-400"}`}>
                <Icono size={20} aria-hidden="true" />
                {nombre}
              </Link>
            );
          })}
          <button type="button" onClick={() => setHoja("mas")} aria-expanded={hoja === "mas"}
            className={`flex flex-col items-center gap-1 py-1 text-[10.5px] ${masActivo ? "font-semibold text-white" : "font-medium text-slate-400"}`}>
            <LuMenu size={20} aria-hidden="true" />
            Más
          </button>
        </nav>

        <HojaInferior abierta={hoja === "mas"} alCerrar={() => setHoja(null)} titulo="Menú">
          <MenuCompleto menu={menu} ruta={ruta} enHoja />
          <div className="mt-5 space-y-0.5 rounded-2xl bg-slate-50 p-1.5">
            <Link href="/acceso?seleccionar=1"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 active:bg-slate-100">
              <LuUser size={18} aria-hidden="true" /> Mi cuenta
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
