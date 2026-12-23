import { Avatar, Volver } from "@/components/ui";

// Piezas de las fichas del panel (interesado, contacto, venta,
// proyecto): cabecera con acciones, dos columnas en computadora
// (contenido y resumen al costado) y tarjetas de datos.

export function CabeceraFicha({ volver, nombre, Icono, titulo, subtitulo, etiquetas, acciones }) {
  return (
    <header className="space-y-3">
      {volver && <Volver href={volver.href} texto={volver.texto} />}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          {nombre
            ? <Avatar nombre={nombre} tam="lg" />
            : Icono && (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                <Icono size={22} aria-hidden="true" />
              </span>
            )}
          <div className="min-w-0">
            <h1 className="page-title break-words">{titulo}</h1>
            {subtitulo && <p className="mt-0.5 text-sm text-slate-500">{subtitulo}</p>}
            {etiquetas && <div className="mt-2 flex flex-wrap items-center gap-2">{etiquetas}</div>}
          </div>
        </div>
        {acciones && <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">{acciones}</div>}
      </div>
    </header>
  );
}

// Contenido a la izquierda y resumen fijo a la derecha (xl).
// En celular el resumen va debajo, salvo resumenPrimero (una venta:
// lo primero que se mira es el saldo).
export function ColumnasFicha({ lateral, resumenPrimero = false, children }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
      <aside className={`space-y-5 xl:sticky xl:top-20 xl:order-2 ${resumenPrimero ? "" : "order-2"}`}>{lateral}</aside>
      <div className="min-w-0 space-y-5 xl:order-1">{children}</div>
    </div>
  );
}

// Tarjeta de datos: etiqueta a la izquierda, valor a la derecha.
export function Detalles({ titulo, filas = [], children }) {
  const visibles = filas.filter(([, v]) => v != null && v !== "" && v !== false);
  if (!visibles.length && !children) return null;

  return (
    <section className="card">
      {titulo && <h2 className="mb-3 font-display text-base font-semibold text-slate-900">{titulo}</h2>}
      {visibles.length > 0 && (
        <dl className="divide-y divide-slate-100">
          {visibles.map(([k, v]) => {
            // Un texto largo va debajo de su etiqueta (se lee mejor).
            const largo = typeof v === "string" && v.length > 28;
            return (
              <div key={k} className={`py-2.5 first:pt-0 last:pb-0 ${largo ? "" : "flex items-start justify-between gap-4"}`}>
                <dt className="shrink-0 text-sm text-slate-500">{k}</dt>
                <dd className={`min-w-0 break-words text-sm font-medium text-slate-900 ${largo ? "mt-0.5" : "text-right"}`}>{v}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {children && <div className={visibles.length ? "mt-4 border-t border-slate-100 pt-4" : ""}>{children}</div>}
    </section>
  );
}
