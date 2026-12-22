import Link from "next/link";
import { cn } from "@/lib/cn";
import { LuInbox, LuListFilter, LuPlus, LuSearch } from "react-icons/lu";
import Volver from "@/components/panel/Volver";
import AccionPrincipal from "@/components/panel/AccionPrincipal";

// Piezas comunes del panel: todas las pantallas usan las mismas
// para verse iguales (titulo, indicadores, filtros, vacio).

// Titulo de la pantalla con su accion principal a la derecha.
export function Encabezado({ titulo, descripcion, accion, volver, children }) {
  return (
    <header>
      {volver && <Volver href={volver.href} texto={volver.texto} className="mb-2" />}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">{titulo}</h1>
          {descripcion && <p className="page-sub">{descripcion}</p>}
        </div>
        {(accion || children) && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {children}
            {accion && <AccionPrincipal href={accion.href} texto={accion.texto} />}
          </div>
        )}
      </div>
    </header>
  );
}

const TEXTO_TONO = {
  marca: "text-slate-900",
  ok: "text-emerald-700",
  alerta: "text-amber-700",
  peligro: "text-red-700",
  neutro: "text-slate-500"
};

// Fondo e icono de cada tono (cuando el indicador trae icono).
const FICHA_TONO = {
  marca: "bg-brand-50 text-brand-600",
  ok: "bg-emerald-50 text-emerald-600",
  alerta: "bg-amber-50 text-amber-600",
  peligro: "bg-red-50 text-red-600",
  neutro: "bg-slate-100 text-slate-500"
};

// Indicadores como las tarjetas de shadcn/ui: titulo arriba, icono a
// la derecha y la cifra grande. 2 por fila en el celular, hasta 4 en
// pantallas grandes.
// tono: marca | ok | alerta | peligro | neutro (color de la cifra).
// icono: opcional, un icono de react-icons/lu.
export function Indicadores({ items }) {
  const lista = items.filter(Boolean);
  const impar = lista.length % 2 === 1;
  const columnas = ["lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"][Math.min(lista.length, 4) - 1] ?? "lg:grid-cols-4";

  return (
    <div className={`grid grid-cols-2 gap-3 ${columnas}`}>
      {lista.map(({ titulo, valor, detalle, tono = "marca", href, icono: Icono }, i) => {
        const ultimo = impar && i === lista.length - 1;
        const clase = cn(
          "rounded-xl border border-slate-200 bg-white p-4 shadow-sm",
          ultimo && "col-span-2 lg:col-span-1",
          href && "transition hover:border-slate-300 hover:shadow"
        );
        const contenido = (
          <>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-medium leading-snug text-slate-600">{titulo}</p>
              {Icono && (
                <span className={`-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${FICHA_TONO[tono] || FICHA_TONO.marca}`}>
                  <Icono size={16} aria-hidden="true" />
                </span>
              )}
            </div>
            <p className={`num mt-2 break-words text-[1.375rem] font-semibold leading-tight tracking-tight sm:text-2xl ${TEXTO_TONO[tono] || TEXTO_TONO.marca}`}>
              {valor}
            </p>
            {detalle && <p className="mt-1 text-xs text-slate-500">{detalle}</p>}
          </>
        );

        return href
          ? <Link key={titulo} href={href} className={clase}>{contenido}</Link>
          : <div key={titulo} className={clase}>{contenido}</div>;
      })}
    </div>
  );
}

// Barra de busqueda siempre visible y filtros plegables.
// activos: cuantos filtros (aparte de la busqueda) estan puestos.
export function Filtros({
  accion, busqueda, placeholder = "Buscar...", nombre = "q",
  activos = 0, limpiar, children
}) {
  return (
    <form method="GET" action={accion}>
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{placeholder}</span>
          <LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
          <input name={nombre} defaultValue={busqueda} placeholder={placeholder}
            className="input !pl-9" />
        </label>
        <button className="btn-primary shrink-0">Buscar</button>
      </div>

      {children && (
        <details className="group mt-2" open={activos > 0}>
          <summary className="flex cursor-pointer list-none items-center gap-2 py-1.5 text-sm font-medium text-slate-600 hover:text-brand-800">
            <LuListFilter size={14} aria-hidden="true" />
            Filtros{activos > 0 ? ` (${activos})` : ""}
            {activos > 0 && limpiar && (
              <Link href={limpiar} className="ml-auto text-xs font-semibold text-brand-700 hover:underline">
                Quitar filtros
              </Link>
            )}
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {children}
          </div>
        </details>
      )}
    </form>
  );
}

// Seccion con titulo y, opcionalmente, algo a la derecha.
export function Seccion({ titulo, extra, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || extra) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titulo && <h2 className="font-display text-base font-bold text-slate-900">{titulo}</h2>}
          {extra && <div className="text-sm text-slate-500">{extra}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

// Estado vacio con una accion opcional.
export function Vacio({ titulo, texto, accion }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center">
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <LuInbox size={20} aria-hidden="true" />
      </span>
      <p className="font-semibold text-slate-700">{titulo}</p>
      {texto && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{texto}</p>}
      {accion && (
        <Link href={accion.href} className="btn-primary mt-4 inline-flex">
          <LuPlus size={16} aria-hidden="true" /> {accion.texto}
        </Link>
      )}
    </div>
  );
}

// Pestanas para moverse entre pantallas de un mismo modulo, como las
// Tabs de shadcn/ui (selector gris, la elegida en blanco). En el
// celular se deslizan de lado.
// items: [[clave, texto, href]]. Con alCambiar (en un componente de
// cliente) cambian una vista de la misma pantalla en vez de navegar.
export function Pestanas({ items, activa, alCambiar }) {
  const clase = clave => cn(
    "whitespace-nowrap rounded-md px-3.5 py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
    activa === clave ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
  );

  return (
    <nav className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0" aria-label="Secciones">
      <div className="inline-flex w-max gap-1 rounded-lg bg-slate-100 p-1">
        {items.map(([clave, texto, href]) => alCambiar ? (
          <button key={clave} type="button" onClick={() => alCambiar(clave)}
            aria-pressed={activa === clave} className={clase(clave)}>
            {texto}
          </button>
        ) : (
          <Link key={clave} href={href} aria-current={activa === clave ? "page" : undefined} className={clase(clave)}>
            {texto}
          </Link>
        ))}
      </div>
    </nav>
  );
}

// Enlace para volver a la pantalla anterior.
export { Volver };

// Iniciales sobre un color suave que sale del nombre (siempre el
// mismo color para la misma persona). tam: sm | md | lg.
const COLORES_AVATAR = [
  "bg-brand-100 text-brand-700",
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-700",
  "bg-violet-100 text-violet-700"
];
const TAM_AVATAR = { xs: "h-5 w-5 text-[9px]", sm: "h-7 w-7 text-[11px]", md: "h-10 w-10 text-sm", lg: "h-12 w-12 text-base" };

export function iniciales(nombre = "") {
  return String(nombre).trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(x => x[0].toUpperCase()).join("") || "?";
}

export function Avatar({ nombre, tam = "md", className = "" }) {
  let h = 0;
  for (const c of String(nombre || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold", TAM_AVATAR[tam] || TAM_AVATAR.md, COLORES_AVATAR[h % COLORES_AVATAR.length], className)}>
      {iniciales(nombre)}
    </span>
  );
}
