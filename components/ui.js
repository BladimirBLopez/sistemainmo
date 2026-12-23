import Link from "next/link";
import { cn } from "@/lib/cn";
import { LuArrowDownRight, LuArrowUpRight, LuInbox, LuListFilter, LuPlus, LuSearch } from "react-icons/lu";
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

// Ficha de color solido con el icono blanco (cuando el indicador
// trae icono): da color a cada cifra sin teñir toda la tarjeta.
const FICHA_TONO = {
  marca: "bg-brand-600 text-white shadow-brand-600/30",
  ok: "bg-emerald-500 text-white shadow-emerald-500/30",
  alerta: "bg-amber-500 text-white shadow-amber-500/30",
  peligro: "bg-red-500 text-white shadow-red-500/30",
  neutro: "bg-slate-500 text-white shadow-slate-500/30"
};

// Color del anillo de avance por tono.
const ANILLO_TONO = {
  marca: "#4f46e5", ok: "#10b981", alerta: "#f59e0b", peligro: "#ef4444", neutro: "#94a3b8",
  obra: "#c8923a"
};

// Anillo de avance (0 a 100) con el porcentaje al centro.
export function Anillo({ valor, tono = "marca", tam = 44, etiqueta }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(valor) || 0)));
  return (
    <span className="relative inline-flex shrink-0" style={{ width: tam, height: tam }}
      role="img" aria-label={etiqueta ?? `${pct}%`}>
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
        <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#eef0f4" strokeWidth="3.5" />
        <circle cx="18" cy="18" r="15.9155" fill="none" stroke={ANILLO_TONO[tono] || ANILLO_TONO.marca}
          strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${pct} ${100 - pct}`} />
      </svg>
      <span className="num absolute inset-0 flex items-center justify-center font-semibold text-slate-700"
        style={{ fontSize: Math.max(10, Math.round(tam * 0.22)) }}>{pct}%</span>
    </span>
  );
}

// Pastilla de tendencia: verde si sube, roja si baja.
// valor: porcentaje de cambio (null = no se muestra).
export function Tendencia({ valor }) {
  if (valor == null) return null;
  const sube = valor > 0, baja = valor < 0;
  const Icono = baja ? LuArrowDownRight : LuArrowUpRight;
  return (
    <span className={cn(
      "num inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
      sube ? "bg-emerald-50 text-emerald-700" : baja ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"
    )}>
      {valor !== 0 && <Icono size={12} aria-hidden="true" />}
      {Math.abs(valor)}%
      <span className="sr-only">{sube ? "más" : baja ? "menos" : "igual"}</span>
    </span>
  );
}

// Indicadores como tarjetas de SaaS: titulo arriba, icono (o anillo de
// avance) a la derecha y la cifra grande. 2 por fila en el celular,
// hasta 4 en pantallas grandes.
// tono: marca | ok | alerta | peligro | neutro (color de la cifra).
// icono: opcional, un icono de react-icons/lu.
// tendencia: { valor: % de cambio, texto: "vs el mes pasado" }.
// progreso: 0 a 100; muestra un anillo en lugar del icono.
export function Indicadores({ items }) {
  const lista = items.filter(Boolean);
  const impar = lista.length % 2 === 1;
  const columnas = ["lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4"][Math.min(lista.length, 4) - 1] ?? "lg:grid-cols-4";

  return (
    <div className={`grid grid-cols-2 gap-3 ${columnas}`}>
      {lista.map(({ titulo, valor, detalle, tono = "marca", href, icono: Icono, tendencia, progreso }, i) => {
        const ultimo = impar && i === lista.length - 1;
        const clase = cn(
          "flex flex-col rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-tarjeta sm:p-4",
          ultimo && "col-span-2 lg:col-span-1",
          href && "transition hover:border-slate-300 hover:shadow-md"
        );
        const conTendencia = tendencia && tendencia.valor != null;
        const contenido = (
          <>
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-medium leading-snug text-slate-600">{titulo}</p>
              {progreso != null ? (
                <span className="-mr-1 -mt-1"><Anillo valor={progreso} tono={tono} tam={40} /></span>
              ) : Icono && (
                <span className={`-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md ${FICHA_TONO[tono] || FICHA_TONO.marca}`}>
                  <Icono size={17} aria-hidden="true" />
                </span>
              )}
            </div>
            <p className={`num mt-1.5 break-words text-xl font-semibold leading-tight tracking-tight sm:mt-2 sm:text-[1.625rem] ${TEXTO_TONO[tono] || TEXTO_TONO.marca}`}>
              {valor}
            </p>
            {(conTendencia || detalle) && (
              <div className="mt-auto flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-1.5 text-xs text-slate-500">
                {conTendencia && <Tendencia valor={tendencia.valor} />}
                {conTendencia && tendencia.texto && <span>{tendencia.texto}</span>}
                {detalle && <span className={conTendencia ? "w-full" : ""}>{detalle}</span>}
              </div>
            )}
          </>
        );

        return href
          ? <Link key={titulo} href={href} className={clase}>{contenido}</Link>
          : <div key={titulo} className={clase}>{contenido}</div>;
      })}
    </div>
  );
}

// Atajos de filtro con su cantidad, como las pestanas de estado de
// las apps SaaS: se ve cuantos hay de cada grupo y con un toque se
// filtra la lista. En el celular se deslizan de lado.
// items: [{ clave, texto, n, href, tono }]; tono "peligro" pinta la
// cantidad en rojo cuando hay alguno.
export function Vistas({ items, activa, etiqueta = "Filtros rápidos" }) {
  return (
    <nav aria-label={etiqueta} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0">
      <div className="flex w-max gap-2">
        {items.map(({ clave, texto, n, href, tono }) => {
          const on = activa === clave;
          return (
            <Link key={clave} href={href} aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 whitespace-nowrap rounded-full border py-1.5 pl-3.5 pr-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40",
                on ? "border-brand-600 bg-brand-600 text-white shadow-sm shadow-brand-600/25"
                  : "border-slate-200/80 bg-white text-slate-700 shadow-sm hover:border-slate-300"
              )}>
              {texto}
              <span className={cn("num min-w-[1.5rem] rounded-full px-1.5 py-0.5 text-center text-xs font-semibold",
                on ? "bg-white/20 text-white"
                  : tono === "peligro" && n > 0 ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600")}>
                {n}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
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

// Seccion con titulo y, opcionalmente, una linea debajo, algo a la
// derecha (extra) o un boton redondo con flecha que abre el detalle
// (enlace: { href, texto }).
export function Seccion({ titulo, descripcion, extra, enlace, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || extra || enlace) && (
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            {titulo && <h2 className="font-display text-base font-semibold text-slate-900">{titulo}</h2>}
            {descripcion && <p className="mt-0.5 text-xs text-slate-500">{descripcion}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {extra && <div className="text-sm text-slate-500">{extra}</div>}
            {enlace && (
              <Link href={enlace.href} aria-label={enlace.texto} title={enlace.texto}
                className="-mr-1 -mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 text-slate-500 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900">
                <LuArrowUpRight size={17} aria-hidden="true" />
              </Link>
            )}
          </div>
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
      <div className="inline-flex w-max gap-1 rounded-lg bg-slate-200/60 p-1">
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

// Sección de un formulario: en computadora el título y su ayuda a la
// izquierda y los campos a la derecha (como los ajustes de Stripe o
// Linear); en el celular, uno sobre otro.
export function SeccionForm({ titulo, descripcion, hidden, children }) {
  return (
    <section hidden={hidden} className="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8 [&[hidden]]:hidden">
      <div className="lg:pt-5">
        <h2 className="font-display text-base font-semibold text-slate-900">{titulo}</h2>
        {descripcion && <p className="mt-1 text-sm text-slate-500">{descripcion}</p>}
      </div>
      <div className="card space-y-4">{children}</div>
    </section>
  );
}
