"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { usePathname } from "next/navigation";
import { LuArrowLeft, LuMenu, LuPlus, LuUser, LuChevronDown, LuChevronRight, LuChevronsLeft, LuChevronsRight, LuChevronsUpDown, LuLogOut } from "react-icons/lu";
import Campanita from "@/components/Campanita";
import BotonSalir, { cerrarSesion } from "@/components/BotonSalir";
import { Avatar } from "@/components/ui";
import HojaInferior from "@/components/HojaInferior";
import { ContextoMarco } from "./Volver";
import { MENUS, itemDeRuta, esActivo, pestanasDe, seccionDe } from "./menus";
import Marca from "./Marca";

// Menu completo: lateral oscuro en computadora y hoja "Mas" en el
// celular. En la hoja se omiten las secciones que ya estan en la
// barra inferior.
function MenuCompleto({ menu, ruta, enHoja = false, plegado = false }) {
  const omitir = new Set(enHoja ? menu.pestanas : []);
  const secciones = menu.secciones
    .map(s => ({ ...s, items: s.items.filter(i => !omitir.has(i.href)) }))
    .filter(s => s.items.length);

  return (
    <nav aria-label="Menú" className={plegado ? "space-y-3" : "space-y-5"}>
      {secciones.map((s, i) => (
        <div key={s.titulo ?? i}>
          {s.titulo && (plegado ? (
            i > 0 && <hr className="mx-3 mb-3 border-white/10" />
          ) : (
            <p className={`pb-1.5 text-xs font-semibold ${enHoja ? "px-1 text-slate-400" : "px-3 text-slate-500"}`}>{s.titulo}</p>
          ))}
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
                  aria-label={plegado ? nombre : undefined}
                  title={plegado ? nombre : undefined}
                  className={`flex items-center gap-3 rounded-xl text-sm transition ${
                    plegado ? "h-10 justify-center" : "px-3 py-2"
                  } ${
                    on
                      ? "bg-brand-600 font-semibold text-white shadow-md shadow-brand-950/40"
                      : "font-medium text-slate-300 hover:bg-white/[.06] hover:text-white"
                  }`}
                >
                  <Icono size={18} aria-hidden="true" className={on ? "text-white" : "text-slate-500"} />
                  {!plegado && nombre}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

// Perfil al pie del menu lateral: quien entro y sus opciones.
function Perfil({ usuario, etiqueta, plegado }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={`flex w-full items-center gap-3 rounded-xl text-left outline-none transition hover:bg-white/[.06] focus-visible:ring-2 focus-visible:ring-brand-400/50 data-[state=open]:bg-white/[.06] ${plegado ? "justify-center p-1.5" : "p-2"}`}
        aria-label={plegado ? `Cuenta de ${usuario.nombre}` : undefined}
        title={plegado ? usuario.nombre : undefined}>
        <Avatar nombre={usuario.nombre} tam="md" />
        {!plegado && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold text-white">{usuario.nombre}</span>
              <span className="block truncate text-xs text-slate-400">{etiqueta}</span>
            </span>
            <LuChevronsUpDown size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content side={plegado ? "right" : "top"} align="start" sideOffset={8}
          className="z-50 w-60 rounded-xl border border-slate-200 bg-white p-1 shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-semibold text-slate-900">{usuario.nombre}</p>
            <p className="truncate text-xs text-slate-500">{usuario.email}</p>
          </div>
          <Menu.Separator className="-mx-1 my-1 h-px bg-slate-100" />
          <Menu.Item asChild>
            <Link href="/acceso?seleccionar=1" className="flex cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900">
              <LuUser size={16} className="text-slate-400" aria-hidden="true" /> Mi cuenta
            </Link>
          </Menu.Item>
          <Menu.Item onSelect={() => cerrarSesion()}
            className="flex cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-red-600 outline-none data-[highlighted]:bg-red-50">
            <LuLogOut size={16} aria-hidden="true" /> Cerrar sesión
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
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

export default function MarcoPanel({ espacio, usuario = null, plegado: plegadoInicial = false, children }) {
  const menu = MENUS[espacio];
  const ruta = usePathname() || "";
  const [hoja, setHoja] = useState(null); // "mas" | "crear" | null
  // Menu lateral plegado (solo iconos) en computadora. Se recuerda
  // en una cookie para que la pagina ya llegue plegada.
  const [plegado, setPlegado] = useState(plegadoInicial);
  const alternarMenu = () => setPlegado(p => {
    document.cookie = `panel_menu=${p ? "" : "plegado"}; path=/; max-age=${p ? 0 : 31536000}; samesite=lax`;
    return !p;
  });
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
  // Miga de pan en PC: "Comercial > Interesados". Si la seccion se
  // llama igual que la pantalla (Finanzas), solo la pantalla.
  // En Inicio (null) va la fecha.
  const enInicio = !actual || actual.item.href === menu.raiz;
  const seccionMenu = enInicio ? null : seccionDe(menu, actual.item);
  const seccion = enInicio ? null : seccionMenu && seccionMenu !== titulo ? seccionMenu : "";
  const pestanas = pestanasDe(menu);
  const masActivo = !pestanas.some(p => p.href === actual?.item.href);
  const unSoloCrear = menu.crear.length === 1 ? menu.crear[0] : null;
  // Boton flotante: la accion de la pantalla. En Inicio, si no tiene,
  // abre "Crear". En las demas pantallas sin accion no aparece.
  const flotante = accion ? { href: accion.href, nombre: accion.texto } : unSoloCrear;
  const conFlotante = Boolean(accion) || ruta === menu.raiz;

  return (
    <ContextoMarco.Provider value={contexto}>
      <div className="marco-panel min-h-dvh bg-lienzo lg:flex">
        {/* Computadora: menu lateral (plegable a solo iconos) */}
        <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col bg-brand-950 bg-[radial-gradient(120%_45%_at_0%_0%,rgba(79,70,229,.20),transparent_70%)] transition-[width] duration-200 print:hidden lg:flex ${plegado ? "w-[4.5rem]" : "w-64"}`}>
          <div className={`flex items-center gap-2 py-5 ${plegado ? "flex-col px-3" : "justify-between pl-5 pr-3"}`}>
            <Link href={menu.raiz} className="min-w-0">
              <Marca etiqueta={menu.etiqueta} soloIcono={plegado} oscuro />
            </Link>
            <button type="button" onClick={alternarMenu}
              aria-label={plegado ? "Mostrar menú" : "Plegar menú"} title={plegado ? "Mostrar menú" : "Plegar menú"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/10 hover:text-white">
              {plegado ? <LuChevronsRight size={18} /> : <LuChevronsLeft size={18} />}
            </button>
          </div>
          <div className={`min-h-0 flex-1 overflow-y-auto pb-4 px-3`}>
            <MenuCompleto menu={menu} ruta={ruta} plegado={plegado} />
          </div>
          <div className="border-t border-white/10 p-3">
            {usuario ? (
              <Perfil usuario={usuario} etiqueta={menu.etiqueta} plegado={plegado} />
            ) : (
              <div className="space-y-0.5">
                <Link href="/acceso?seleccionar=1"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/[.06] hover:text-white">
                  <LuUser size={18} aria-hidden="true" /> Mi cuenta
                </Link>
                <BotonSalir oscuro />
              </div>
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Encabezado */}
          <header className="sticky top-0 z-30 bg-brand-950 pt-[env(safe-area-inset-top)] print:hidden lg:border-b lg:border-slate-200/80 lg:bg-white/90 lg:backdrop-blur">
            <div className="flex h-14 items-center justify-between gap-2 px-2 sm:px-4 lg:h-16 lg:px-8">
              {/* Celular */}
              <div className="flex min-w-0 items-center gap-1 lg:hidden">
                {atras ? (
                  <>
                    <Link href={atras} aria-label={volver?.texto ? `Volver: ${volver.texto}` : "Volver"}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white active:bg-white/10">
                      <LuArrowLeft size={22} />
                    </Link>
                    <p className="truncate text-[17px] font-semibold text-white">{titulo}</p>
                  </>
                ) : (
                  <Link href={menu.raiz} className="min-w-0 px-2">
                    <Marca etiqueta={menu.etiqueta} oscuro />
                  </Link>
                )}
              </div>

              {/* Computadora: donde estas (seccion > pantalla); en Inicio, la fecha */}
              {seccion != null ? (
                <nav aria-label="Ubicación" className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
                  {seccion && <span className="text-slate-500">{seccion}</span>}
                  {seccion && <LuChevronRight size={14} className="shrink-0 text-slate-300" aria-hidden="true" />}
                  <Link href={actual.item.href} aria-current={enRaiz ? "page" : undefined}
                    className="truncate font-semibold text-slate-900 hover:text-brand-700">{titulo}</Link>
                </nav>
              ) : (
                <p suppressHydrationWarning className="hidden text-sm font-medium text-slate-500 first-letter:uppercase lg:block">
                  {new Date().toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: "America/La_Paz" })}
                </p>
              )}

              <div className="flex shrink-0 items-center gap-2">
                <Campanita tipo={espacio} className="border border-white/10 bg-white/10 text-white hover:bg-white/15 lg:border-slate-200 lg:bg-white lg:text-slate-600 lg:shadow-sm lg:hover:bg-slate-50" />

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

          <main className="flex-1 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-5 md:px-6 lg:px-8 lg:pb-10 lg:pt-7 print:p-0">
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
          {usuario && (
            <div className="mb-5 flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
              <Avatar nombre={usuario.nombre} tam="lg" />
              <div className="min-w-0 leading-tight">
                <p className="truncate font-semibold text-slate-900">{usuario.nombre}</p>
                <p className="truncate text-xs text-slate-500">{usuario.email}</p>
              </div>
            </div>
          )}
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
