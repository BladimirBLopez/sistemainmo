import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";

export const dynamic = "force-dynamic";

const colores = { activo: "badge-ok", inactivo: "badge-neutral" };

export default async function InversionistasPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/admin/login");

  const lista = await sql`
    SELECT i.id, i.nombre, i.documento, i.telefono, i.email, i.estado,
      (SELECT COUNT(*)::int FROM public.inversiones v
        WHERE v.inversionista_id = i.id AND v.estado = 'vigente') AS vigentes
    FROM public.inversionistas i
    ORDER BY i.creado_en DESC
  `;

  return (
    <PanelShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-brand-600">Constructora</p>
              <h2 className="page-title mt-2">Inversionistas</h2>
              <p className="page-sub">Fichas e inversiones por proyecto.</p>
            </div>
            <Link href="/admin/inversionistas/nuevo" className="btn-primary">+ Nuevo inversionista</Link>
          </div>
        </section>

        <section className="card">
          {lista.length === 0 ? (
            <div className="vacio">
              <p className="font-semibold text-slate-700">Todavía no hay inversionistas.</p>
              <p className="mt-2 text-sm text-slate-500">Registra el primero para empezar.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lista.map(i => (
                <article key={String(i.id)} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <Link href={`/admin/inversionistas/${i.id}`} className="font-bold text-slate-900 hover:text-brand-600">
                      {i.nombre}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {i.documento || "Sin documento"} · {i.telefono || i.email || "Sin contacto"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-slate-600">{i.vigentes} inversiones vigentes</span>
                    <span className={colores[i.estado] || "badge-neutral"}>{i.estado}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PanelShell>
  );
}
