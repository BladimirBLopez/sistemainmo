import Link from "next/link";
import Image from "next/image";
import { fecha, precioPublico } from "@/lib/formato";
import { ESTADOS_OBRA } from "@/lib/proyectos-opciones";

// Tarjeta de un proyecto de la constructora (inicio de la web).
export default function TarjetaProyecto({ p, compacta = false }) {
  const entrega = p.estado === "terminado"
    ? "Listo para entregar"
    : p.entrega ? `Entrega ${fecha(p.entrega).replace(/^\d+ /, "")}` : null;

  return (
    <Link href={`/proyecto/${p.id}`}
      className={`group block overflow-hidden rounded-xl border border-slate-200/80 bg-white ${compacta ? "w-72 shrink-0" : ""}`}>
      <div className="relative aspect-[16/10] bg-brand-50">
        {p.foto && (
          <Image src={p.foto} alt={p.nombre} fill sizes="(max-width: 768px) 80vw, 320px"
            className="object-cover" />
        )}
        <span className="absolute left-3 top-3 rounded-md bg-white/95 px-2 py-0.5 text-xs font-semibold text-brand-950">
          {ESTADOS_OBRA[p.estado] || "Proyecto"}
        </span>
      </div>

      <div className="space-y-2.5 p-4">
        <div>
          <h3 className="font-display text-lg font-semibold leading-tight text-brand-950 group-hover:underline">{p.nombre}</h3>
          <p className="text-sm text-slate-500">{[p.zona, p.ciudad].filter(Boolean).join(", ")}</p>
        </div>

        {p.estado !== "terminado" && (
          <div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.min(100, Number(p.avance) || 0)}%` }} />
            </div>
            <p className="mt-1 flex justify-between text-xs text-slate-500">
              <span>{Number(p.avance) || 0}% de obra</span>
              {entrega && <span>{entrega}</span>}
            </p>
          </div>
        )}

        <p className="flex items-baseline justify-between gap-2 border-t border-slate-100 pt-2.5 text-sm">
          <span className="text-slate-600">
            {p.disponibles > 0
              ? `${p.disponibles} ${p.disponibles === 1 ? "unidad disponible" : "unidades disponibles"}`
              : "Sin unidades disponibles"}
          </span>
          {p.desde && (
            <span className="num font-semibold text-brand-950">desde {precioPublico(p.desde, p.moneda)}</span>
          )}
        </p>
      </div>
    </Link>
  );
}
