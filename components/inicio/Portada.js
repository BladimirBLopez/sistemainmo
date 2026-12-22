import Link from "next/link";
import Image from "next/image";
import { LuBadgeCheck, LuHandCoins, LuMapPin, LuMegaphone } from "react-icons/lu";
import BuscadorInmuebles from "@/components/BuscadorInmuebles";
import { cantidad, precioPublico } from "@/lib/formato";

// Lo que siempre cumple la empresa (no son cifras inventadas).
const GARANTIAS = [
  { Icono: LuBadgeCheck, texto: "Cada inmueble lo revisa un asesor" },
  { Icono: LuHandCoins, texto: "Cuotas directo con la constructora" },
  { Icono: LuMegaphone, texto: "Publicar tu inmueble es gratis" }
];

function Foto({ p, grande = false }) {
  const lugar = p.zona || p.ciudad || p.departamento;
  return (
    <Link href={`/propiedad/${p.id}`}
      className={`group relative block overflow-hidden rounded-2xl bg-slate-100 ${grande ? "row-span-2" : ""}`}>
      <Image src={p.portada_url} alt={p.titulo} fill priority={grande}
        sizes={grande ? "(min-width:1024px) 300px, 45vw" : "(min-width:1024px) 220px, 30vw"}
        className="object-cover transition duration-500 group-hover:scale-[1.04]" />
      <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-slate-950/60 to-transparent" />
      <span className="absolute bottom-3 left-3 right-3 text-white">
        <span className="num block font-display text-base font-semibold leading-tight drop-shadow sm:text-lg">
          {precioPublico(p.precio, p.moneda)}{p.tipo_operacion === "alquiler" && <span className="text-xs font-normal"> / mes</span>}
        </span>
        {lugar && (
          <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-white/90">
            <LuMapPin size={11} aria-hidden="true" className="shrink-0" /> {lugar}
          </span>
        )}
      </span>
    </Link>
  );
}

// Portada de la web: el mensaje, fotos reales del inventario y el
// buscador. fotos: inmuebles con foto (los mas recientes).
export default function Portada({ filtros, fotos, total, departamentos }) {
  const tres = fotos.slice(0, 3);
  return (
    <header className="bg-white">
      <div className={`mx-auto grid max-w-6xl gap-8 px-4 pt-6 sm:pt-10 ${tres.length === 3 ? "lg:grid-cols-[1.1fr_1fr] lg:items-center" : ""}`}>
        <div>
          {total > 0 && (
            <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              {cantidad(total, "inmueble disponible", "inmuebles disponibles")}
              {departamentos > 1 ? ` en ${departamentos} departamentos` : ""}
            </p>
          )}
          <h1 className="mt-4 max-w-[17ch] font-display text-[2.1rem] font-semibold leading-[1.05] tracking-tight text-slate-900 [font-stretch:87.5%] sm:text-[3.25rem]">
            Tu próximo hogar en Bolivia, de quienes lo construyen
          </h1>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-slate-600 sm:text-[17px]">
            Proyectos de nuestra constructora e inmuebles verificados en venta,
            alquiler y anticrético. Te acompañamos desde la visita hasta la firma.
          </p>
        </div>

        {tres.length === 3 && (
          <div className="hidden h-[22rem] grid-cols-2 grid-rows-2 gap-3 sm:grid lg:h-[26rem]" aria-label="Algunos inmuebles disponibles">
            <Foto p={tres[0]} grande />
            <Foto p={tres[1]} />
            <Foto p={tres[2]} />
          </div>
        )}
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-8 pt-7 sm:pb-12">
        <BuscadorInmuebles filtros={filtros} />
        <ul className="-mx-4 mt-4 flex gap-x-5 gap-y-2 overflow-x-auto px-4 text-sm text-slate-600 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {GARANTIAS.map(({ Icono, texto }) => (
            <li key={texto} className="flex shrink-0 items-center gap-1.5">
              <Icono size={16} className="text-brand-600" aria-hidden="true" /> {texto}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
