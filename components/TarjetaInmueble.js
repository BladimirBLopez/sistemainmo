import Link from "next/link";
import Image from "next/image";
import { LuHouse, LuMapPin } from "react-icons/lu";
import { cantidad, numero, precioPublico } from "@/lib/formato";

const OPERACION = { venta: "Venta", alquiler: "Alquiler", anticretico: "Anticrético" };

// Tarjeta publica de un inmueble (inicio y mapa). Muestra lo que
// un comprador mira primero: foto, precio, zona y medidas.
export default function TarjetaInmueble({ p, pie = null, destacada = false }) {
  const tipo = p.tipo ? p.tipo[0].toUpperCase() + p.tipo.slice(1) : null;
  const ubicacion = [p.zona, p.ciudad || p.departamento].filter(Boolean).join(", ");
  const superficie = p.tipo === "Terreno" || p.tipo === "Quinta"
    ? p.superficie_terreno_m2
    : p.superficie_construida_m2 ?? p.superficie_terreno_m2;

  const datos = [
    p.dormitorios != null && p.dormitorios > 0 && cantidad(p.dormitorios, "dormitorio", "dormitorios"),
    p.banos != null && p.banos > 0 && cantidad(p.banos, "baño", "baños"),
    superficie != null && Number(superficie) > 0 && `${numero(superficie, 0)} m²`
  ].filter(Boolean);

  return (
    <article id={`inmueble-${p.id}`}
      className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
        destacada ? "border-brand-700 ring-1 ring-brand-700" : "border-slate-200/70 hover:border-slate-300 hover:shadow-md"
      }`}>
      <Link href={`/propiedad/${p.id}`} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
          {p.portada_url ? (
            <Image src={p.portada_url} alt={p.titulo} fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition duration-500 group-hover:scale-[1.03]" />
          ) : (
            <div className="flex h-full items-center justify-center text-slate-300">
              <LuHouse size={36} aria-hidden="true" />
            </div>
          )}
          <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2 py-0.5 text-xs font-semibold text-brand-950">
            {OPERACION[p.tipo_operacion] || p.tipo_operacion}
          </span>
        </div>

        <div className="space-y-1.5 p-4">
          <p className="num font-display text-xl font-semibold text-brand-950">
            {precioPublico(p.precio, p.moneda)}
            {p.tipo_operacion === "alquiler" && <span className="text-sm font-normal text-slate-500"> / mes</span>}
          </p>
          <h3 className="line-clamp-1 font-medium text-slate-800 group-hover:underline">{p.titulo}</h3>
          <p className="flex items-center gap-1.5 text-sm text-slate-500">
            <LuMapPin className="shrink-0" size={14} aria-hidden="true" />
            <span className="truncate">{ubicacion || tipo}</span>
          </p>
          {datos.length > 0 && (
            <p className="pt-1 text-xs text-slate-500">{[tipo, ...datos].filter(Boolean).join(" · ")}</p>
          )}
        </div>
      </Link>
      {pie}
    </article>
  );
}
