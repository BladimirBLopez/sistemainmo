import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import NuevaInversion from "@/components/admin/NuevaInversion";

export const dynamic = "force-dynamic";

const dinero = v => Number(v || 0).toLocaleString("es-BO",
  { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const tipos = { participacion: "Participación", prestamo: "Préstamo", terreno: "Terreno" };
const estados = { vigente: "Vigente", liquidada: "Liquidada", anulada: "Anulada" };
const colores = { vigente: "badge-ok", liquidada: "badge-brand", anulada: "badge-bad" };

export default async function InversionistaPage({ params }) {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/admin/login");

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id))) notFound();

  const [inv] = await sql`
    SELECT id, nombre, documento, telefono, email, notas, estado
    FROM public.inversionistas WHERE id = ${id}::bigint LIMIT 1
  `;
  if (!inv) notFound();

  const inversiones = await sql`
    SELECT v.id, v.tipo, v.moneda, v.estado, v.monto::text AS monto,
      v.porcentaje::text AS porcentaje, p.nombre AS proyecto,
      COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'aporte' AND m.estado = 'registrado'), 0)::text AS aportado,
      COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'devolucion' AND m.estado = 'registrado'), 0)::text AS devuelto,
      COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'ganancia' AND m.estado = 'registrado'), 0)::text AS ganancias,
      (COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'aporte' AND m.estado = 'registrado'), 0)
       - COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'devolucion' AND m.estado = 'registrado'), 0))::text AS saldo
    FROM public.inversiones v
    JOIN public.proyectos p ON p.id = v.proyecto_id
    LEFT JOIN public.inversion_movimientos m ON m.inversion_id = v.id
    WHERE v.inversionista_id = ${id}::bigint
    GROUP BY v.id, p.nombre
    ORDER BY v.creado_en DESC
  `;

  const proyectos = await sql`
    SELECT id::text AS id, nombre FROM public.proyectos ORDER BY nombre
  `;

  const datos = [
    ["Documento", inv.documento || "—"],
    ["Teléfono", inv.telefono || "—"],
    ["Correo", inv.email || "—"]
  ];
  const mon = m => (m === "BOB" ? "Bs " : "USD ");

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Link href="/admin/inversionistas" className="text-sm font-semibold text-brand-600">← Volver a inversionistas</Link>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black text-slate-900">{inv.nombre}</h2>
              <span className={inv.estado === "activo" ? "badge-ok" : "badge-neutral"}>{inv.estado}</span>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            {datos.map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-4">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
          {inv.notas && <p className="mt-4 text-sm text-slate-500">{inv.notas}</p>}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h3 className="font-bold text-slate-900">Inversiones por proyecto</h3>
          <div className="mt-3">
            <NuevaInversion inversionistaId={String(id)} proyectos={proyectos} />
          </div>
          {inversiones.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Todavía no tiene inversiones registradas.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {inversiones.map(v => (
                <article key={String(v.id)} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{v.proyecto}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {tipos[v.tipo] || v.tipo}{v.porcentaje ? ` · ${v.porcentaje}%` : ""} · Pactado {mon(v.moneda)}{dinero(v.monto)}
                      </p>
                    </div>
                    <span className={colores[v.estado] || "badge-neutral"}>{estados[v.estado] || v.estado}</span>
                  </div>
                  <dl className="mt-3 grid gap-3 sm:grid-cols-4">
                    {[["Aportado", v.aportado], ["Devuelto", v.devuelto],
                      ["Ganancias pagadas", v.ganancias], ["Saldo", v.saldo]].map(([k, x]) => (
                      <div key={k} className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs text-slate-500">{k}</dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900">{mon(v.moneda)}{dinero(x)}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PanelShell>
  );
}
