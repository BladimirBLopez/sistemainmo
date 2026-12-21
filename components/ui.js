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

const TEXTO_TONO = {
  marca: "text-brand-950",
  ok: "text-emerald-700",
  alerta: "text-amber-700",
  peligro: "text-red-700",
  neutro: "text-slate-500"
};

// Indicadores como el cajetin de un plano: una sola hoja dividida
// por filetes. 2 por fila en el celular, 4 en pantallas grandes.
// tono: marca | ok | alerta | peligro | neutro (color de la cifra).
export function Indicadores({ items }) {
  const lista = items.filter(Boolean);
  const impar = lista.length % 2 === 1;

  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#e2e6ec] bg-[#e2e6ec] lg:grid-cols-4">
      {lista.map(({ titulo, valor, detalle, tono = "marca", href }, i) => {
        const ultimo = impar && i === lista.length - 1;
        const clase = `bg-white px-4 py-3.5 ${ultimo ? "col-span-2 lg:col-span-1" : ""} ${href ? "transition-colors hover:bg-brand-50/60" : ""}`;
        const contenido = (
          <>
            <p className="text-xs font-medium text-slate-500">{titulo}</p>
            <p className={`num mt-1 break-words font-display text-[1.375rem] font-semibold leading-tight sm:text-2xl ${TEXTO_TONO[tono] || TEXTO_TONO.marca}`}>
              {valor}
            </p>
            {detalle && <p className="mt-0.5 text-xs text-slate-400">{detalle}</p>}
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
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
          <input name={nombre} defaultValue={busqueda} placeholder={placeholder}
            className="input !pl-9" />
        </label>
        <button className="btn-primary shrink-0">Buscar</button>
      </div>

      {children && (
        <details className="group mt-2" open={activos > 0}>
          <summary className="flex cursor-pointer list-none items-center gap-2 py-1.5 text-sm font-medium text-slate-600 hover:text-brand-800">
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
    <div className="rounded-xl border border-dashed border-[#d6dce5] px-4 py-10 text-center">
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
      <div className="flex gap-5 border-b border-[#e2e6ec]">
        {items.map(([clave, texto, href]) => (
          <Link
            key={clave}
            href={href}
            aria-current={activa === clave ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 py-2.5 text-sm font-semibold transition-colors ${
              activa === clave
                ? "border-gold-500 text-brand-950"
                : "border-transparent text-slate-500 hover:text-brand-800"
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
