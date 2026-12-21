import { dinero } from "@/lib/formato";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Vacio } from "@/components/ui";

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

const tipos = {
  residencial: "Residencial",
  comercial: "Comercial",
  lotizacion: "Lotización",
  otro: "Otro"
};

export default async function ProyectosPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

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
        <Encabezado
          titulo="Proyectos y obras"
          descripcion="Avance, presupuesto y unidades de cada proyecto."
          accion={{ href: "/admin/proyectos/nuevo", texto: "Nuevo" }}
        />

        <section className="card">
          {proyectos.length === 0 ? (
            <Vacio
              titulo="Aún no hay proyectos."
              accion={{ href: "/admin/proyectos/nuevo", texto: "Registrar proyecto" }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {proyectos.map(p => (
                <article key={String(p.id)} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <Link href={`/admin/proyectos/${p.id}`} className="font-bold text-slate-900 hover:text-brand-600">
                      {p.nombre}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {tipos[p.tipo] || p.tipo} · {p.ciudad || "Sin ciudad"} · {p.unidades} {p.unidades === 1 ? "unidad" : "unidades"}
                    </p>
                    <div className="mt-2 h-2 w-48 max-w-full rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-gold-500" style={{ width: `${p.avance_porcentaje}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{p.avance_porcentaje}% de avance</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <strong className="text-sm text-slate-800">
                      {dinero(p.presupuesto, p.moneda)}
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
