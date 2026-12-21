import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Indicadores, Vacio } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AgentesPage() {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const agentes = await sql`
    SELECT
      a.id,
      a.nombre_completo,
      a.email,
      a.telefono,
      a.estado,
      a.creado_en,
      (
        SELECT COUNT(*)::int
        FROM public.agente_propiedades ap
        WHERE ap.agente_id = a.id
      ) AS propiedades,
      (
        SELECT COUNT(*)::int
        FROM public.agente_clientes ac
        WHERE ac.agente_id = a.id
      ) AS clientes
    FROM public.agentes a
    ORDER BY a.creado_en DESC
    LIMIT 300
  `;

  return (
    <PanelShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <Encabezado
          titulo="Asesores"
          descripcion="Tu equipo comercial y lo que tiene asignado."
          accion={{ href: "/admin/agentes/nuevo", texto: "Nuevo" }}
        />

        <Indicadores items={[
          { titulo: "Total", valor: agentes.length },
          { titulo: "Activos", valor: agentes.filter(a => a.estado === "activo").length, tono: "ok" },
          { titulo: "Inactivos", valor: agentes.filter(a => a.estado === "inactivo").length, tono: "neutro" }
        ]} />

        <section className="card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900">Equipo</h2>
            <span className="text-sm text-slate-500">{agentes.length} en total</span>
          </div>

          {agentes.length === 0 ? (
            <Vacio
              titulo="Aún no hay asesores."
              texto="Registra uno con su Gmail: entra solo, sin invitaciones."
              accion={{ href: "/admin/agentes/nuevo", texto: "Registrar asesor" }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {agentes.map(agente => (
                <Link
                  key={String(agente.id)}
                  href={`/admin/agentes/${agente.id}`}
                  className="block rounded-xl p-4 transition hover:bg-slate-50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        {agente.nombre_completo}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {agente.email}
                        {agente.telefono ? ` · ${agente.telefono}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-neutral">
                        {agente.propiedades} {agente.propiedades === 1 ? "inmueble" : "inmuebles"}
                      </span>
                      <span className="badge-neutral">
                        {agente.clientes} {agente.clientes === 1 ? "cliente" : "clientes"}
                      </span>
                      <span className={`${agente.estado === "activo" ? "badge-ok" : "badge-neutral"} capitalize`}>
                        {agente.estado}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </PanelShell>
  );
}
