
import { Volver } from "@/components/ui";
import { dinero, numero } from "@/lib/formato";
import EstadoBadge from "@/components/EstadoBadge";
import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import FormularioFoto from "@/components/admin/FormularioFoto";
import BotonPortada from "@/components/admin/BotonPortada";

const OPERACION = { venta: "Venta", alquiler: "Alquiler", anticretico: "Anticrético" };
const PUBLICACION = { pendiente: "En revisión", borrador: "Borrador", oculta: "Oculta" };

export const dynamic = "force-dynamic";

export default async function FichaPropiedadAgente({ params }) {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect("/acceso");

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [p] = await sql`
    SELECT p.*
    FROM public.propiedades p
    WHERE p.id = ${id}
      AND EXISTS (
        SELECT 1
        FROM public.agente_propiedades ap
        WHERE ap.agente_id = ${agente.id}
          AND ap.propiedad_id = p.id
      )
    LIMIT 1
  `;

  if (!p) notFound();

  const fotos = await sql`
    SELECT id, secure_url, es_portada
    FROM public.propiedad_imagenes
    WHERE propiedad_id = ${id}
    ORDER BY es_portada DESC, orden, id
    LIMIT 30
  `;

  const caracteristicas = [
    ["Dormitorios", p.dormitorios],
    ["Baños", p.banos],
    ["Parqueos", p.parqueos],
    ["Terreno", p.superficie_terreno_m2 != null ? `${numero(p.superficie_terreno_m2, 0)} m²` : null],
    ["Construcción", p.superficie_construida_m2 != null ? `${numero(p.superficie_construida_m2, 0)} m²` : null]
  ].filter(([, v]) => v != null && v !== 0);

  return (
    <main className="p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <Volver href="/agente/propiedades" texto="Mis inmuebles" />

        <section className="card space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="badge-brand">{OPERACION[p.tipo_operacion] || "Sin operación"}</span>
            <EstadoBadge estado={p.estado_comercial} />
            {PUBLICACION[p.estado_publicacion] && <span className="badge-warn">{PUBLICACION[p.estado_publicacion]}</span>}
          </div>
          <div>
            <p className="num font-display text-3xl font-semibold text-brand-950">
              {p.precio != null ? dinero(p.precio, p.moneda) : "Precio no registrado"}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">{p.titulo}</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {[p.tipo && p.tipo[0].toUpperCase() + p.tipo.slice(1),
                [p.zona, p.ciudad, p.departamento].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href={`/agente/propiedades/${id}/editar`} className="btn-primary btn-sm">Editar datos</Link>
            {p.estado_publicacion === "publicada" && (
              <Link href={`/propiedad/${id}`} className="btn-ghost btn-sm">Ver como lo ve el público</Link>
            )}
          </div>

          {caracteristicas.length > 0 && (
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#e2e6ec] bg-[#e2e6ec] sm:grid-cols-5">
              {caracteristicas.map(([label, value]) => (
                <div key={label} className="bg-white p-3">
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="num mt-0.5 font-semibold text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {p.descripcion && (
            <p className="whitespace-pre-wrap text-sm text-slate-700">{p.descripcion}</p>
          )}
        </section>

        <section className="card">
          <h2 className="section-title">Fotos ({fotos.length})</h2>

          <FormularioFoto propiedadId={String(p.id)} modo="agente" />

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {fotos.map(foto => (
              <div key={String(foto.id)} className="relative aspect-video">
                <Image
                  src={foto.secure_url}
                  alt={p.titulo}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="rounded-xl object-cover"
                />

                {foto.es_portada ? (
                  <span className="absolute left-3 top-3 rounded-lg bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
                    Portada
                  </span>
                ) : (
                  <BotonPortada
                    propiedadId={String(p.id)}
                    fotoId={String(foto.id)}
                    modo="agente"
                  />
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
