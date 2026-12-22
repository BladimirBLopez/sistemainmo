import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Indicadores, Volver } from "@/components/ui";
import AsignacionesAgente from "@/components/admin/AsignacionesAgente";

export const dynamic = "force-dynamic";

export default async function DetalleAgentePage({ params }) {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const { id } = await params;

  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [agente] = await sql`
    SELECT id, nombre_completo, email, telefono, estado, creado_en
    FROM public.agentes
    WHERE id = ${id}
    LIMIT 1
  `;

  if (!agente) notFound();

  const propiedades = await sql`
    SELECT p.id, p.titulo, p.tipo, p.ciudad, p.zona
    FROM public.agente_propiedades ap
    JOIN public.propiedades p ON p.id = ap.propiedad_id
    WHERE ap.agente_id = ${id}
    ORDER BY ap.asignado_en DESC
  `;

  const clientes = await sql`
    SELECT c.id, c.nombre_completo, c.telefono, c.email
    FROM public.agente_clientes ac
    JOIN public.clientes c ON c.id = ac.cliente_id
    WHERE ac.agente_id = ${id}
    ORDER BY ac.asignado_en DESC
  `;

  const [carga] = await sql`
    SELECT
      (SELECT count(*)::int FROM public.leads
       WHERE agente_id = ${id} AND estado NOT IN ('ganado', 'perdido')) AS interesados,
      (SELECT count(*)::int FROM public.ventas
       WHERE agente_id = ${id} AND estado IN ('activa', 'completada')) AS ventas
  `;

  const activo = agente.estado === "activo";

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Volver href="/admin/equipo" texto="Equipo" />

        <section className="card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="page-title">{agente.nombre_completo}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Asesor · {[agente.email, agente.telefono].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className={activo ? "badge-ok" : "badge-neutral"}>{activo ? "Activo" : "Sin acceso"}</span>
          </div>
          <Link href={`/admin/agentes/${id}/editar`} className="btn-ghost btn-sm">Editar datos</Link>
        </section>

        <Indicadores items={[
          { titulo: "Interesados en curso", valor: carga.interesados, href: `/admin/leads?agente_id=${id}` },
          { titulo: "Ventas", valor: carga.ventas },
          { titulo: "Inmuebles asignados", valor: propiedades.length },
          { titulo: "Contactos asignados", valor: clientes.length }
        ]} />

        <div>
          <h2 className="section-title">Qué puede ver</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Los inmuebles y contactos que le asignes. Los de sus interesados los ve solo, sin asignarlos.
          </p>
        </div>

        <AsignacionesAgente
          agenteId={String(agente.id)}
          propiedadesIniciales={propiedades.map(p => ({
            ...p,
            id: String(p.id)
          }))}
          clientesIniciales={clientes.map(c => ({
            ...c,
            id: String(c.id)
          }))}
        />
      </div>
    </PanelShell>
  );
}
