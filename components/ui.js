import Link from "next/link";
import { FiFilter, FiPlus, FiSearch } from "react-icons/fi";
import Volver from "@/components/panel/Volver";
import AccionPrincipal from "@/components/panel/AccionPrincipal";

// Piezas comunes del panel: todas las pantallas usan las mismas
// para verse iguales (titulo, indicadores, filtros, vacio).

// Titulo de la pantalla con su accion principal a la derecha.
// En el celular va sobre una banda azul que continua el encabezado.
export function Encabezado({ titulo, descripcion, accion, volver, children }) {
  return (
    <header className="encabezado">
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
  marca: "text-brand-950",
  ok: "text-emerald-700",
  alerta: "text-amber-700",
  peligro: "text-red-700",
  neutro: "text-slate-500"
};

// Punto de color junto al titulo de cada indicador.
const PUNTO_TONO = {
  marca: "bg-brand-500",
  ok: "bg-emerald-500",
  alerta: "bg-amber-500",
  peligro: "bg-red-500",
  neutro: "bg-slate-300"
};

// Indicadores como el cajetin de un plano: una sola hoja dividida
// por filetes. 2 por fila en el celular, 4 en pantallas grandes.
// tono: marca | ok | alerta | peligro | neutro (color de la cifra).
export function Indicadores({ items }) {
  const lista = items.filter(Boolean);
  const impar = lista.length % 2 === 1;
  // En computadora, tantas columnas como indicadores (hasta 4): sin
  // celdas vacias.
  const columnas = ["lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"][Math.min(lista.length, 4) - 1] ?? "lg:grid-cols-4";

  return (
    <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#e2e6ec] bg-[#e2e6ec] ${columnas}`}>
      {lista.map(({ titulo, valor, detalle, tono = "marca", href }, i) => {
        const ultimo = impar && i === lista.length - 1;
        const clase = `bg-white px-4 py-3.5 ${ultimo ? "col-span-2 lg:col-span-1" : ""} ${href ? "transition-colors hover:bg-brand-50/60" : ""}`;
        const contenido = (
          <>
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${PUNTO_TONO[tono] || PUNTO_TONO.marca}`} aria-hidden="true" />
              {titulo}
            </p>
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

// Pestanas para moverse entre pantallas de un mismo modulo, como
// botones redondeados que se deslizan de lado en el celular.
// items: [[clave, texto, href]]. Con alCambiar (en un componente de
// cliente) cambian una vista de la misma pantalla en vez de navegar.
export function Pestanas({ items, activa, alCambiar }) {
  const clase = clave => `whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
    activa === clave
      ? "border-brand-950 bg-brand-950 text-white"
      : "border-[#dde2e9] bg-white text-slate-600 hover:border-brand-300 hover:text-brand-800"
  }`;

  return (
    <nav className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0" aria-label="Secciones">
      <div className="flex w-max gap-2">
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
