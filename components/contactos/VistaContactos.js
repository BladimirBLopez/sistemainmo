import Link from "next/link";
import { LuChevronRight } from "react-icons/lu";
import { Encabezado, Filtros, Indicadores, Vacio, Avatar } from "@/components/ui";
import EtiquetasContacto from "@/components/contactos/EtiquetasContacto";
import { FILTROS_CONTACTO } from "@/lib/contactos-opciones";
import { LuKeyRound, LuTarget, LuUserCheck, LuUsers } from "react-icons/lu";

// Lista de contactos (admin y asesor). base: "/admin" o "/agente".
export default function VistaContactos({ base, contactos, resumen, q, etiqueta, puedeCrear = false }) {
  const filtro = (valor, n) => `${base}/clientes?${new URLSearchParams({ ...(q ? { q } : {}), ...(valor ? { etiqueta: valor } : {}) })}`;

  return (
    <div className="space-y-6">
      <Encabezado
        titulo={base === "/admin" ? "Contactos" : "Mis contactos"}
        descripcion="Una ficha por persona. Se crea sola cuando alguien consulta, compra o publica su inmueble."
        accion={puedeCrear ? { href: `${base}/clientes/nuevo`, texto: "Nuevo" } : null}
      />

      <Indicadores items={[
        { icono: LuTarget, titulo: "Interesados", valor: resumen.interesados, detalle: "Con una consulta abierta", href: filtro("interesado") },
        { icono: LuUserCheck, titulo: "Clientes", valor: resumen.clientes, detalle: "Compraron o reservaron", tono: "ok", href: filtro("cliente") },
        { icono: LuKeyRound, titulo: "Propietarios", valor: resumen.propietarios, detalle: "Con inmueble registrado", href: filtro("propietario") },
        { icono: LuUsers, titulo: "Total", valor: resumen.total, tono: "neutro", href: filtro("") }
      ]} />

      <Filtros
        accion={`${base}/clientes`}
        busqueda={q}
        placeholder="Nombre, celular, correo o documento"
        activos={etiqueta ? 1 : 0}
        limpiar={`${base}/clientes`}
      >
        <select name="etiqueta" defaultValue={etiqueta} className="input" aria-label="Qué es">
          {FILTROS_CONTACTO.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </Filtros>

      {contactos.length === 0 ? (
        <Vacio
          titulo={q || etiqueta ? "Nada coincide con la búsqueda." : "Aún no hay contactos."}
          texto="Se crean solos con cada consulta de la web, el chat o WhatsApp."
        />
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          {contactos.map(c => (
            <li key={c.id}>
              <Link href={`${base}/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50">
                <Avatar nombre={c.nombre} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">
                    {c.nombre}
                    {c.estado !== "activo" && <span className="ml-2 text-xs font-normal text-slate-400">(inactivo)</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {[c.telefono, c.email, c.ciudad].filter(Boolean).join(" · ")}
                  </p>
                  {c.asesor && base === "/admin" && <p className="text-xs text-slate-400">Asesor: {c.asesor}</p>}
                  <div className="mt-1.5"><EtiquetasContacto etiquetas={c.etiquetas} /></div>
                </div>
                <LuChevronRight size={16} className="shrink-0 text-slate-300" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
