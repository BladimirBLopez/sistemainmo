import Link from "next/link";
import { LuChevronRight, LuMapPin } from "react-icons/lu";
import { BotonesContacto } from "@/components/BarraContacto";
import { EMPRESA } from "@/lib/empresa";

// Piezas comunes de las fichas públicas (inmueble y proyecto).

// Migas: Inmuebles › Santa Cruz › Departamento
export function Migas({ items }) {
  return (
    <nav aria-label="Ruta" className="hidden items-center gap-1.5 pt-5 text-sm text-slate-500 md:flex">
      {items.map(([texto, href], n) => (
        <span key={texto + n} className="flex min-w-0 items-center gap-1.5">
          {n > 0 && <LuChevronRight size={14} className="shrink-0 text-slate-300" aria-hidden="true" />}
          {href
            ? <Link href={href} className="truncate hover:text-slate-900">{texto}</Link>
            : <span className="truncate text-slate-700">{texto}</span>}
        </span>
      ))}
    </nav>
  );
}

// Título con etiquetas y ubicación.
export function TituloFicha({ etiquetas = [], titulo, ubicacion }) {
  return (
    <header className="px-4 pt-5 sm:px-0 md:pt-3">
      {etiquetas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {etiquetas.map(([texto, clase]) => <span key={texto} className={clase}>{texto}</span>)}
        </div>
      )}
      <h1 className="mt-3 font-display text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-900 md:text-4xl">
        {titulo}
      </h1>
      {ubicacion && (
        <p className="mt-2 flex items-start gap-1.5 text-slate-600">
          <LuMapPin size={17} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
          {ubicacion}
        </p>
      )}
    </header>
  );
}

// Datos clave en una franja: ícono, valor y etiqueta.
export function DatosClave({ items }) {
  if (!items.length) return null;

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-200/80 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
      {items.map(({ Icono, valor, etiqueta }) => (
        <div key={etiqueta} className="flex items-center gap-3 bg-white px-4 py-3.5">
          <Icono size={20} className="shrink-0 text-brand-600" aria-hidden="true" />
          <div className="min-w-0">
            <dd className="num truncate font-semibold text-slate-900">{valor}</dd>
            <dt className="truncate text-xs text-slate-500">{etiqueta}</dt>
          </div>
        </div>
      ))}
    </dl>
  );
}

// Sección del cuerpo de la ficha, separada por una línea.
export function BloqueFicha({ titulo, children }) {
  return (
    <section className="border-t border-slate-200/80 pt-8">
      <h2 className="font-display text-xl font-semibold text-slate-900">{titulo}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

// Columna fija de la computadora: precio y contacto.
export function TarjetaPrecio({ etiqueta, precio, detalle, children }) {
  return (
    <div className="sticky top-20 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.15)]">
      <p className="text-sm text-slate-500">{etiqueta}</p>
      <p className="num mt-1 font-display text-3xl font-semibold tracking-tight text-slate-900">{precio}</p>
      {detalle && <p className="mt-1 text-sm text-slate-500">{detalle}</p>}
      {children && <div className="mt-5 border-t border-slate-100 pt-5">{children}</div>}
      <div className="mt-5">
        <BotonesContacto />
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">Te responde un asesor de {EMPRESA.nombre}, sin compromiso.</p>
    </div>
  );
}
