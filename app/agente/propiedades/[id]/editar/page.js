import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import FormularioPropiedad from "@/components/admin/FormularioPropiedad";
import FotosPorAmbiente from "@/components/admin/FotosPorAmbiente";

export const dynamic = "force-dynamic";

export default async function EditarPropiedadAgente({ params }) {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect(destinoAccesoComercial(store, "agente"));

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

  const operaciones = (await sql`
    SELECT tipo_operacion, precio, moneda, es_principal, activa, condiciones
    FROM public.propiedad_operaciones
    WHERE propiedad_id = ${id}
    ORDER BY es_principal DESC, tipo_operacion
  `).map(o => ({
    tipo_operacion: o.tipo_operacion,
    precio: String(o.precio),
    moneda: o.moneda,
    es_principal: o.es_principal,
    activa: o.activa,
    condiciones: o.condiciones ?? {}
  }));

  const valor = v => v == null ? "" : String(v);

  const fotos = (await sql`
    SELECT id, secure_url, es_portada, ambiente
    FROM public.propiedad_imagenes
    WHERE propiedad_id = ${id}
    ORDER BY es_portada DESC, orden, id
  `).map(f => ({ id: String(f.id), secure_url: f.secure_url, es_portada: f.es_portada, ambiente: f.ambiente }));

  const inicial = {
    id: String(p.id),
    titulo: p.titulo,
    tipo: p.tipo,
    descripcion: valor(p.descripcion),
    departamento: valor(p.departamento),
    ciudad: valor(p.ciudad),
    zona: valor(p.zona),
    direccion_privada: valor(p.direccion_privada),
    geo_place_id: valor(p.geo_place_id),
    latitud: valor(p.latitud),
    longitud: valor(p.longitud),
    estado_publicacion: p.estado_publicacion,
    estado_comercial: p.estado_comercial,
    tipo_operacion: valor(p.tipo_operacion),
    precio: valor(p.precio),
    moneda: valor(p.moneda),
    dormitorios: valor(p.dormitorios),
    banos: valor(p.banos),
    parqueos: valor(p.parqueos),
    superficie_terreno_m2: valor(p.superficie_terreno_m2),
    superficie_construida_m2: valor(p.superficie_construida_m2),
    operaciones,
    detalle: p.detalle_dinamico ?? {}
  };

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href={`/agente/propiedades/${id}`}
          className="mb-4 inline-block text-sm font-semibold text-brand-600"
        >
          ← Volver a la ficha
        </Link>
        <FormularioPropiedad propiedad={inicial} modo="agente" />

        <section className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
          <FotosPorAmbiente propiedadId={String(id)} fotos={fotos} tipo={p.tipo} modo="agente" />
        </section>
      </div>
    </main>
  );
}
