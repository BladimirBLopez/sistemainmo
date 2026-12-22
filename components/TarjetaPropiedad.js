import Image from "next/image";
import { LuEye, LuHouse, LuMapPin, LuMessageSquare } from "react-icons/lu";
import EstadoBadge from "@/components/EstadoBadge";
import { cantidad, numero, precioPublico } from "@/lib/formato";

const OPERACION = { venta: "Venta", alquiler: "Alquiler", anticretico: "Anticrético" };

// Publicacion: solo se marca cuando NO esta a la vista del publico.
const PUBLICACION = {
  pendiente: ["En revisión"],
  borrador: ["Borrador"],
  oculta: ["Oculta"]
};

function cargada(fecha) {
  const d = Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / 864e5));
  if (!Number.isFinite(d)) return null;
  if (d === 0) return "cargada hoy";
  if (d === 1) return "cargada ayer";
  if (d < 60) return `hace ${d} días`;
  return `hace ${Math.floor(d / 30)} meses`;
}

// Tarjeta de inventario (panel del admin y del asesor): precio,
// titulo y zona; estado; y como le va (visitas y consultas).
// En el celular la foto va a la izquierda (fila compacta); desde
// tableta va arriba, como las tarjetas de catalogo.
export default function TarjetaPropiedad({ propiedad: p }) {
  const ubicacion = [p.zona, p.ciudad].filter(Boolean).join(", ");
  const publicacion = PUBLICACION[p.estado_publicacion];
  const datos = [
    p.tipo && p.tipo[0].toUpperCase() + p.tipo.slice(1),
    p.dormitorios > 0 && cantidad(p.dormitorios, "dorm.", "dorm."),
    p.banos > 0 && cantidad(p.banos, "baño", "baños"),
    Number(p.superficie) > 0 && `${numero(p.superficie, 0)} m²`
  ].filter(Boolean).join(" · ");

  return (
    <article className="group flex h-full gap-3 rounded-2xl border border-slate-200/70 bg-white p-3 shadow-sm transition hover:border-slate-300 hover:shadow-md md:flex-col md:gap-0">
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-28 md:aspect-[16/10] md:h-auto md:w-full">
        {p.portada_url ? (
          <Image src={p.portada_url} alt="" fill sizes="(min-width:768px) 360px, 112px"
            className="object-cover transition duration-300 md:group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-300">
            <LuHouse size={28} aria-hidden="true" />
          </div>
        )}
        <span className="absolute bottom-1.5 left-1.5 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800 shadow-sm md:bottom-2 md:left-2 md:rounded-full md:px-2 md:text-[11px]">
          {OPERACION[p.tipo_operacion] || p.tipo_operacion}
        </span>
        {publicacion && (
          <span className="absolute inset-x-0 top-0 bg-amber-500/95 py-0.5 text-center text-[10px] font-semibold text-white">
            {publicacion[0]}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col md:px-1 md:pt-3">
        <div className="flex items-start justify-between gap-2">
          <p className="num whitespace-nowrap font-display text-lg font-semibold leading-tight text-brand-950">
            {precioPublico(p.precio, p.moneda)}
          </p>
          <EstadoBadge estado={p.estado_comercial} />
        </div>
        <h3 className="mt-0.5 line-clamp-1 text-sm font-medium text-slate-800">{p.titulo}</h3>
        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
          <LuMapPin className="shrink-0" size={12} aria-hidden="true" />
          <span className="truncate">{ubicacion || "Sin ubicación"}</span>
        </p>
        {datos && <p className="mt-0.5 truncate text-xs text-slate-500">{datos}</p>}

        {p.vistas_total !== undefined && (
          <p className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-1.5 text-[11px] text-slate-500 md:mt-3 md:border-t md:border-slate-100 md:pt-2.5">
            <span className="inline-flex items-center gap-1" title="Visitas en la web">
              <LuEye size={12} aria-hidden="true" /> {cantidad(p.vistas_total, "visita", "visitas")}
              {p.vistas_semana > 0 && <span className="font-medium text-emerald-600">(+{p.vistas_semana} esta semana)</span>}
            </span>
            <span className="inline-flex items-center gap-1">
              <LuMessageSquare size={12} aria-hidden="true" /> {cantidad(p.consultas, "consulta", "consultas")}
            </span>
            <span className="text-slate-400 md:ml-auto">{cargada(p.creado_en)}</span>
          </p>
        )}
      </div>
    </article>
  );
}
