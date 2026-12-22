import { dinero } from "@/lib/formato";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { LuChevronRight } from "react-icons/lu";
import { Anillo, Encabezado, Vacio } from "@/components/ui";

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
      (SELECT COUNT(*)::int FROM public.propiedades u WHERE u.proyecto_id = p.id) AS unidades,
      (SELECT COUNT(*)::int FROM public.propiedades u WHERE u.proyecto_id = p.id
        AND u.estado_comercial IN ('vendida', 'reservada')) AS colocadas
    FROM public.proyectos p
    ORDER BY p.creado_en DESC
  `;

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">
        <Encabezado
          titulo="Proyectos y obras"
          descripcion="Avance, presupuesto y unidades de cada proyecto."
          accion={{ href: "/admin/proyectos/nuevo", texto: "Nuevo" }}
        />

        {proyectos.length === 0 ? (
          <section className="card">
            <Vacio
              titulo="Aún no hay proyectos."
              accion={{ href: "/admin/proyectos/nuevo", texto: "Registrar proyecto" }}
            />
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {proyectos.map(p => (
              <Link key={String(p.id)} href={`/admin/proyectos/${p.id}`}
                className="group flex flex-col rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow-md sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base font-semibold text-slate-900 group-hover:text-brand-700">{p.nombre}</h2>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {tipos[p.tipo] || p.tipo} · {p.ciudad || "Sin ciudad"}
                    </p>
                    <span className={`mt-2 ${colores[p.estado] || "badge-neutral"}`}>
                      {estados[p.estado] || p.estado}
                    </span>
                  </div>
                  <Anillo valor={p.avance_porcentaje} tono="obra" tam={56}
                    etiqueta={`${p.avance_porcentaje}% de avance de obra`} />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Presupuesto</dt>
                    <dd className="num font-semibold text-slate-900">{dinero(p.presupuesto, p.moneda)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Vendidas o reservadas</dt>
                    <dd className="num font-semibold text-slate-900">
                      {p.colocadas} de {p.unidades}
                    </dd>
                  </div>
                </dl>

                <span className="mt-3 flex items-center gap-1 text-xs font-medium text-brand-700">
                  Ver obra, etapas y gastos <LuChevronRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
