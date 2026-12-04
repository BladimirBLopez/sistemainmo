import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";

export const dynamic = "force-dynamic";

const estados = {
  planificacion: "Planificación", en_obra: "En obra", pausado: "Pausado",
  terminado: "Terminado", cancelado: "Cancelado"
};
const colores = {
  planificacion: "badge-neutral",
  en_obra: "badge-ok",
  pausado: "badge-warn",
  terminado: "badge-brand",
  cancelado: "badge-bad"
};
const dinero = v => Number(v || 0).toLocaleString("es-BO",
  { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function ProyectosPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/admin/login");

  const proyectos = await sql`
    SELECT p.id, p.nombre, p.tipo, p.estado, p.avance_porcentaje,
      p.presupuesto::text AS presupuesto, p.moneda, p.ciudad,
      (SELECT COUNT(*)::int FROM public.propiedades u WHERE u.proyecto_id = p.id) AS unidades
    FROM public.proyectos p
    ORDER BY p.creado_en DESC
  `;

  return (
    <PanelShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-brand-600">Constructora</p>
              <h2 className="page-title mt-2">Proyectos y obras</h2>
              <p className="page-sub">Avance, presupuesto y unidades de cada proyecto.</p>
            </div>
            <Link href="/admin/proyectos/nuevo" className="btn-primary">+ Nuevo proyecto</Link>
          </div>
        </section>

        <section className="card">
          {proyectos.length === 0 ? (
            <div className="vacio">
              <p className="font-semibold text-slate-700">Todavía no hay proyectos.</p>
              <p className="mt-2 text-sm text-slate-500">Registra el primero para empezar.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {proyectos.map(p => (
                <article key={String(p.id)} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <Link href={`/admin/proyectos/${p.id}`} className="font-bold text-slate-900 hover:text-brand-600">
                      {p.nombre}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {p.tipo} · {p.ciudad || "Sin ciudad"} · {p.unidades} unidades
                    </p>
                    <div className="mt-2 h-2 w-48 max-w-full rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-gold-500" style={{ width: `${p.avance_porcentaje}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{p.avance_porcentaje}% de avance</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <strong className="text-sm text-slate-800">
                      {p.moneda === "BOB" ? "Bs " : "USD "}{dinero(p.presupuesto)}
                    </strong>
                    <span className={colores[p.estado] || "badge-neutral"}>
                      {estados[p.estado] || p.estado}
                    </span>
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
