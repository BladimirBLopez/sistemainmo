
import { Encabezado, Filtros } from "@/components/ui";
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

  if (!agente) redirect("/acceso");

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
      p.dormitorios, p.banos,
      COALESCE(p.superficie_construida_m2, p.superficie_terreno_m2)::text AS superficie,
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
    <main className="p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <Encabezado
          titulo="Mis inmuebles"
          descripcion="Los inmuebles que tienes asignados para vender o alquilar."
        />

        <Filtros busqueda={q} placeholder="Título, ciudad o zona" />

        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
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
