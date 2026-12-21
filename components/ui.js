import Link from "next/link";
import { FiArrowLeft, FiFilter, FiPlus, FiSearch } from "react-icons/fi";

// Piezas comunes del panel: todas las pantallas usan las mismas
// para verse iguales (titulo, indicadores, filtros, vacio).

// Titulo de la pantalla con su accion principal a la derecha.
export function Encabezado({ titulo, descripcion, accion, volver, children }) {
  return (
    <header>
      {volver && (
        <Link href={volver.href}
          className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
          <FiArrowLeft size={15} aria-hidden="true" /> {volver.texto}
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="page-title">{titulo}</h1>
          {descripcion && <p className="page-sub">{descripcion}</p>}
        </div>
        {(accion || children) && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {children}
            {accion && (
              <Link href={accion.href} className="btn-primary">
                <FiPlus size={16} aria-hidden="true" /> {accion.texto}
              </Link>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

const TONOS = {
  marca: "bg-brand-500",
  ok: "bg-emerald-500",
  alerta: "bg-amber-500",
  peligro: "bg-red-500",
  neutro: "bg-slate-400"
};

const TEXTO_TONO = {
  ok: "text-emerald-700",
  alerta: "text-amber-700",
  peligro: "text-red-700"
};

// Indicadores en cuadricula: 2 por fila en el celular, 4 en
// pantallas grandes. tono: marca | ok | alerta | peligro | neutro.
export function Indicadores({ items }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.filter(Boolean).map(({ titulo, valor, detalle, tono = "marca", href }) => {
        const contenido = (
          <>
            <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span className={`h-2 w-2 shrink-0 rounded-full ${TONOS[tono] || TONOS.marca}`} aria-hidden="true" />
              {titulo}
            </p>
            <p className={`num mt-2 break-words font-display text-xl font-bold leading-tight sm:text-2xl ${TEXTO_TONO[tono] || "text-slate-900"}`}>
              {valor}
            </p>
            {detalle && <p className="mt-1 text-xs text-slate-400">{detalle}</p>}
          </>
        );

        const clase = "card !p-4";

        return href
          ? <Link key={titulo} href={href} className={`${clase} transition hover:shadow-lift`}>{contenido}</Link>
          : <article key={titulo} className={clase}>{contenido}</article>;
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
    <form method="GET" action={accion} className="card !p-3">
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{placeholder}</span>
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
          <input name={nombre} defaultValue={busqueda} placeholder={placeholder}
            className="input !pl-9" />
        </label>
        <button className="btn-primary shrink-0">Buscar</button>
      </div>

      {children && (
        <details className="group mt-2" open={activos > 0}>
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-1 py-1.5 text-sm font-medium text-slate-600 hover:text-brand-700">
            <FiFilter size={14} aria-hidden="true" />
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
      <p className="font-semibold text-slate-700">{titulo}</p>
      {texto && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{texto}</p>}
      {accion && (
        <Link href={accion.href} className="btn-primary mt-4 inline-flex">
          <FiPlus size={16} aria-hidden="true" /> {accion.texto}
        </Link>
      )}
    </div>
  );
}

// Pestanas para moverse entre pantallas de un mismo modulo.
// items: [[clave, texto, href]]
export function Pestanas({ items, activa }) {
  return (
    <nav className="-mx-4 overflow-x-auto px-4" aria-label="Secciones">
      <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
        {items.map(([clave, texto, href]) => (
          <Link
            key={clave}
            href={href}
            aria-current={activa === clave ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activa === clave
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {texto}
          </Link>
        ))}
      </div>
    </nav>
  );
}

// Enlace para volver a la pantalla anterior.
export function Volver({ href, texto }) {
  return (
    <Link href={href}
      className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
      <FiArrowLeft size={15} aria-hidden="true" /> {texto}
    </Link>
  );
}
