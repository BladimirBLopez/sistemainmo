import Link from "next/link";
import { cantidad } from "@/lib/formato";

// Accesos por departamento: solo los que tienen inmuebles.
export default function ExplorarCiudades({ departamentos }) {
  if (departamentos.length < 2) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14" aria-labelledby="titulo-ciudades">
      <h2 id="titulo-ciudades" className="font-display text-2xl font-semibold text-brand-950">Explora por departamento</h2>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {departamentos.map(({ departamento, n }) => (
          <li key={departamento}>
            <Link href={`/?departamento=${encodeURIComponent(departamento)}#inmuebles`}
              className="block rounded-xl border border-slate-200/80 bg-white px-4 py-3 transition-colors hover:border-brand-300">
              <span className="block font-semibold text-brand-950">{departamento}</span>
              <span className="text-xs text-slate-500">{cantidad(n, "inmueble", "inmuebles")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
