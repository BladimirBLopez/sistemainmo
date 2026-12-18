import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import Link from "next/link";
import TarjetaInteractiva from "@/components/admin/TarjetaInteractiva";
import TarjetaPropiedad from "@/components/TarjetaPropiedad";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";

export const dynamic = "force-dynamic";

export default async function MisPropiedades({ searchParams }) {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect(destinoAccesoComercial(store, "agente"));

  const parametros = searchParams ? await searchParams : {};
  const ficha = typeof parametros.ficha === "string" ? parametros.ficha : "";
  const q = typeof parametros.q === "string"
    ? parametros.q.trim().slice(0, 100)
    : "";

  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const propiedades = await sql`
    SELECT
      p.id, p.titulo, p.tipo, p.ciudad, p.zona,
      p.tipo_operacion, p.precio, p.moneda,
      p.estado_publicacion, p.estado_comercial,
      (
        SELECT i.secure_url
        FROM public.propiedad_imagenes i
        WHERE i.propiedad_id = p.id
          AND i.es_portada = TRUE
        LIMIT 1
      ) AS portada_url,
      (SELECT count(*) FROM public.propiedad_vistas v
        WHERE v.propiedad_id = p.id)::int AS vistas_total,
      (SELECT count(*) FROM public.propiedad_vistas v
        WHERE v.propiedad_id = p.id
          AND v.dia >= (now() AT TIME ZONE 'America/La_Paz')::date - 6
      )::int AS vistas_semana,
      (SELECT count(*) FROM public.leads l
        WHERE l.propiedad_id = p.id)::int AS consultas,
      p.creado_en
    FROM public.agente_propiedades ap
    JOIN public.propiedades p ON p.id = ap.propiedad_id
    WHERE ap.agente_id = ${agente.id}
      AND (
        ${q} = ''
        OR p.titulo ILIKE ${patron}
        OR COALESCE(p.ciudad, '') ILIKE ${patron}
        OR COALESCE(p.zona, '') ILIKE ${patron}
      )
    ORDER BY p.creado_en DESC
    LIMIT 100
  `;

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
<h1 className="mt-2 text-2xl font-bold text-slate-900">
              Mis propiedades
            </h1>
            <p className="text-sm text-slate-500">
              Inmuebles asignados exclusivamente a tu usuario.
            </p>
          </div>
        </header>

        <form className="flex flex-wrap gap-3">
          <input
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder="Buscar por título, ciudad o zona"
            className="input min-w-0 flex-1"
          />
          <button type="submit" className="btn-primary">
            Buscar
          </button>
          <Link
            href="/agente/propiedades"
            className="btn-ghost"
          >
            Limpiar
          </Link>
        </form>

        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {propiedades.map(p => (
            <TarjetaInteractiva
              key={String(p.id)}
              id={String(p.id)}
              titulo={p.titulo}
              modo="agente"
              abiertaInicial={ficha === String(p.id)}
              paramUrl="ficha"
              className="block h-full rounded-2xl"
            >
              <TarjetaPropiedad propiedad={p} />
            </TarjetaInteractiva>
          ))}
        </section>

        {propiedades.length === 0 && (
          <div className="rounded-2xl bg-white p-10 text-center">
            <p className="font-semibold text-slate-700">
              No tienes propiedades asignadas con esta búsqueda.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
