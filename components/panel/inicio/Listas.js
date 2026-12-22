import Image from "next/image";
import Link from "next/link";
import { LuEye, LuHouse } from "react-icons/lu";
import { Avatar, Seccion } from "@/components/ui";
import { EtiquetaEstado, resumenBusqueda } from "@/components/leads/UiLead";
import { dinero, fecha, hace } from "@/lib/formato";

// Listas del Inicio: filas con avatar o foto, como las apps SaaS.

export function InteresadosRecientes({ filas, ruta }) {
  return (
    <Seccion titulo="Interesados recientes" descripcion="Con movimiento reciente"
      enlace={{ href: ruta, texto: "Ver interesados" }}>
      {filas.length === 0 ? (
        <p className="vacio">Aún no hay interesados.</p>
      ) : (
        <ul className="-my-1 space-y-1">
          {filas.map(l => {
            const busca = resumenBusqueda(l);
            return (
              <li key={l.id}>
                <Link href={`${ruta}/${l.id}`}
                  className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-slate-50">
                  <Avatar nombre={l.nombre_contacto} tam="md" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-slate-900">{l.nombre_contacto}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{hace(l.actualizado_en)}</span>
                    </span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
                      <EtiquetaEstado estado={l.estado} />
                      {busca && <span className="truncate text-xs text-slate-500">{busca}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Seccion>
  );
}

export function UltimosCobros({ filas }) {
  return (
    <Seccion titulo="Últimos cobros" descripcion="Pagos y anticipos registrados"
      enlace={{ href: "/admin/finanzas", texto: "Ver finanzas" }}>
      {filas.length === 0 ? (
        <p className="vacio">Todavía no hay cobros.</p>
      ) : (
        <ul className="-my-1 space-y-1">
          {filas.map(c => (
            <li key={c.id}>
              <Link href={c.href}
                className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-slate-50">
                <Avatar nombre={c.cliente} tam="md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900">{c.cliente}</span>
                  <span className="block truncate text-xs text-slate-500">{c.propiedad}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="num block text-sm font-semibold text-emerald-700">+{dinero(c.monto, c.moneda)}</span>
                  <span className="block text-[11px] text-slate-400">{fecha(c.fecha).replace(` ${new Date().getFullYear()}`, "")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}

// Inmuebles mas vistos en la web, con su foto. En el celular se
// deslizan de lado.
export function MasVistos({ filas, ruta, rutaTodos }) {
  return (
    <Seccion titulo="Más vistos en la web" descripcion="Últimos 30 días"
      enlace={{ href: rutaTodos, texto: "Ver inmuebles" }}>
      {filas.length === 0 ? (
        <p className="vacio">Todavía no hay visitas en la web.</p>
      ) : (
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {filas.map(p => (
            <li key={p.id} className="w-[72%] shrink-0 snap-start sm:w-auto">
              <Link href={`${ruta}/${p.id}`} className="group block">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                  {p.foto ? (
                    <Image src={p.foto} alt="" fill sizes="(min-width:1024px) 260px, 70vw"
                      className="object-cover transition duration-300 group-hover:scale-[1.03]" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-slate-300"><LuHouse size={28} aria-hidden="true" /></span>
                  )}
                  <span className="num absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-800 shadow-sm backdrop-blur">
                    <LuEye size={12} aria-hidden="true" /> {p.vistas}
                  </span>
                </span>
                <span className="mt-2 block truncate text-sm font-medium text-slate-900">{p.titulo}</span>
                <span className="block truncate text-xs text-slate-500">
                  {[p.tipo && p.tipo[0].toUpperCase() + p.tipo.slice(1), p.zona || p.ciudad].filter(Boolean).join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}
