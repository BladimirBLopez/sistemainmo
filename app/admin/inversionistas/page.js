import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql, sqlAuth } from "@/lib/db";
import { Encabezado, Vacio } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function InversionistasPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

  // El enlace con la cuenta (usuario_id) solo lo lee la conexion de
  // acceso (sqlAuth); la comercial no tiene permiso sobre esa columna.
  const [filas, conCuenta] = await Promise.all([
    sql`
      SELECT i.id, i.nombre, i.documento, i.telefono, i.email, i.estado,
        (SELECT COUNT(*)::int FROM public.inversiones v
          WHERE v.inversionista_id = i.id AND v.estado = 'vigente') AS vigentes
      FROM public.inversionistas i
      ORDER BY i.id DESC
    `,
    sqlAuth`
      SELECT id::text AS id FROM public.inversionistas
      WHERE usuario_id IS NOT NULL
    `
  ]);
  const entraron = new Set(conCuenta.map(f => f.id));
  const lista = filas.map(i => ({ ...i, entro: entraron.has(String(i.id)) }));

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">
        <Encabezado
          titulo="Inversionistas"
          descripcion="Solo por invitación: regístralo con su Gmail y entrará con Google a ver sus inversiones."
          accion={{ href: "/admin/inversionistas/nuevo", texto: "Nuevo" }}
        />

        <section className="card">
          {lista.length === 0 ? (
            <Vacio
              titulo="Aún no hay inversionistas."
              texto="Registra a cada inversionista con su Gmail. Al entrar con Google verá sus inversiones, aportes y el avance de obra."
              accion={{ href: "/admin/inversionistas/nuevo", texto: "Registrar inversionista" }}
            />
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
                    <span className="text-sm text-slate-600">{i.vigentes} {i.vigentes === 1 ? "inversión vigente" : "inversiones vigentes"}</span>
                    {i.estado === "activo"
                      ? <span className={i.entro ? "badge-ok" : "badge-warn"}>{i.entro ? "Ya entró" : "Aún no entró"}</span>
                      : <span className="badge-neutral">Inactivo</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
