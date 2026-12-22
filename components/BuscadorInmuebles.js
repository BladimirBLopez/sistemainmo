import Link from "next/link";
import { LuMap, LuSearch, LuSlidersHorizontal } from "react-icons/lu";
import { DEPARTAMENTOS } from "@/lib/captacion-opciones";

export const OPERACIONES_BUSQUEDA = [
  ["", "Todas"],
  ["venta", "Comprar"],
  ["alquiler", "Alquilar"],
  ["anticretico", "Anticrético"]
];

export const TIPOS_BUSQUEDA = [
  ["Casa", "Casas"],
  ["Departamento", "Departamentos"],
  ["Terreno", "Terrenos"],
  ["Local comercial", "Locales"],
  ["Oficina", "Oficinas"],
  ["Galpon", "Galpones"],
  ["Quinta", "Quintas"],
  ["Otro", "Otros"]
];

// Enlace a la misma busqueda en otra pagina (lista o mapa).
export function enlaceBusqueda(base, filtros, cambios = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filtros, ...cambios })) {
    if (v !== "" && v != null) params.set(k, String(v));
  }
  const texto = params.toString();
  return texto ? `${base}?${texto}` : base;
}

// Buscador del inicio. Es un formulario normal (GET): funciona
// aunque el celular sea lento o no cargue JavaScript.
export default function BuscadorInmuebles({ filtros }) {
  return (
    <form action="/#inmuebles" method="get" role="search"
      className="rounded-3xl border border-slate-200/80 bg-white p-3 text-slate-800 shadow-lift sm:p-4">
      <fieldset>
        <legend className="sr-only">Qué quieres hacer</legend>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 sm:inline-grid sm:grid-cols-[repeat(4,auto)]">
          {OPERACIONES_BUSQUEDA.map(([valor, texto]) => (
            <label key={valor || "todas"} className="cursor-pointer">
              <input type="radio" name="operacion" value={valor}
                defaultChecked={filtros.operacion === valor} className="peer sr-only" />
              <span className="block rounded-lg px-1 py-2 text-center sm:px-5 text-[13px] font-semibold text-slate-600 transition-colors peer-checked:bg-white peer-checked:text-brand-950 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
                {texto}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
        <label className="block">
          <span className="sr-only">Departamento</span>
          <select name="departamento" defaultValue={filtros.departamento || ""} className="input">
            <option value="">Toda Bolivia</option>
            {DEPARTAMENTOS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="sr-only">Tipo de inmueble</span>
          <select name="tipo" defaultValue={filtros.tipo || ""} className="input">
            <option value="">Cualquier tipo</option>
            {TIPOS_BUSQUEDA.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <label className="relative block">
          <span className="sr-only">Zona, barrio o palabra clave</span>
          <LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} aria-hidden="true" />
          <input name="q" type="search" defaultValue={filtros.q || ""} maxLength={100}
            placeholder="Zona, barrio o palabra clave" className="input !pl-9" />
        </label>
        <button type="submit" className="btn-primary min-h-[2.75rem] px-6">Buscar</button>
      </div>

      <details className="group mt-2" open={Boolean(filtros.max || filtros.dormitorios)}>
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 py-1.5 text-sm font-medium text-slate-600 hover:text-brand-800">
          <LuSlidersHorizontal size={14} aria-hidden="true" /> Precio y dormitorios
        </summary>
        <div className="mt-1 grid grid-cols-3 gap-2">
          <label className="block text-xs font-medium text-slate-500">
            Moneda
            <select name="moneda" defaultValue={filtros.moneda || "USD"} className="input mt-1">
              <option value="USD">$us</option>
              <option value="BOB">Bs</option>
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Precio hasta
            <input name="max" type="number" min="0" step="1" inputMode="numeric"
              defaultValue={filtros.max ?? ""} placeholder="Sin límite" className="input mt-1" />
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Dormitorios
            <select name="dormitorios" defaultValue={filtros.dormitorios ?? ""} className="input mt-1">
              <option value="">Cualquiera</option>
              {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n} o más</option>)}
            </select>
          </label>
        </div>
      </details>

      <Link href={enlaceBusqueda("/mapa", filtros)}
        className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
        <LuMap size={15} aria-hidden="true" /> Buscar en el mapa
      </Link>
    </form>
  );
}
