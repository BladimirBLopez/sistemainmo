import Link from "next/link";
import Image from "next/image";
import { LuArrowRight } from "react-icons/lu";
import { cantidad } from "@/lib/formato";

// Accesos por departamento (solo los que tienen inmuebles), con la
// foto de uno de sus inmuebles.
export default function ExplorarCiudades({ departamentos }) {
  if (departamentos.length < 2) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16" aria-labelledby="titulo-ciudades">
      <h2 id="titulo-ciudades" className="font-display text-2xl font-semibold text-slate-900 sm:text-[1.75rem]">Explora por departamento</h2>
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {departamentos.slice(0, 8).map(({ departamento, n, foto }) => (
          <li key={departamento}>
            <Link href={`/?departamento=${encodeURIComponent(departamento)}#inmuebles`}
              className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-brand-100">
              {foto && (
                <Image src={foto} alt="" fill sizes="(min-width:1024px) 280px, 45vw"
                  className="object-cover transition duration-500 group-hover:scale-[1.05]" />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" />
              <span className="absolute bottom-3 left-3 right-3 text-white">
                <span className="block font-display text-lg font-semibold leading-tight">{departamento}</span>
                <span className="flex items-center gap-1 text-xs text-white/85">
                  {cantidad(n, "inmueble", "inmuebles")}
                  <LuArrowRight size={12} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
