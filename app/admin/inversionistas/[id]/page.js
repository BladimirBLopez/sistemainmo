import { dinero } from "@/lib/formato";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Seccion, Volver } from "@/components/ui";
import MovimientosInversion from "@/components/admin/MovimientosInversion";
import NuevaInversion from "@/components/admin/NuevaInversion";

export const dynamic = "force-dynamic";

const tipos = { participacion: "Participación", prestamo: "Préstamo", terreno: "Terreno" };
const estados = { vigente: "Vigente", liquidada: "Liquidada", anulada: "Anulada" };
const colores = { vigente: "badge-ok", liquidada: "badge-brand", anulada: "badge-bad" };

export default async function InversionistaPage({ params }) {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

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

  const [proyectos, movimientos] = await Promise.all([
    sql`SELECT id::text AS id, nombre FROM public.proyectos ORDER BY nombre`,
    sql`
      SELECT m.id::text AS id, m.inversion_id::text AS inversion_id, m.tipo,
        m.monto::text AS monto, m.fecha::text AS fecha, m.metodo, m.notas, m.estado
      FROM public.inversion_movimientos m
      JOIN public.inversiones v ON v.id = m.inversion_id
      WHERE v.inversionista_id = ${id}::bigint
      ORDER BY m.fecha DESC, m.id DESC
    `
  ]);

  const datos = [
    ["Documento", inv.documento || "—"],
    ["Teléfono", inv.telefono || "—"],
    ["Correo", inv.email || "—"]
  ];

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Volver href="/admin/inversionistas" texto="Inversionistas" />

        <section className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="page-title">{inv.nombre}</h1>
            <span className={inv.estado === "activo" ? "badge-ok" : "badge-neutral"}>
              {inv.estado === "activo" ? "Activo" : "Inactivo"}
            </span>
          </div>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
            {datos.filter(([, v]) => v !== "—").map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="text-sm font-medium text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
          {inv.notas && <p className="text-sm text-slate-500">{inv.notas}</p>}
        </section>

        <Seccion titulo="Inversiones">
          <NuevaInversion inversionistaId={String(id)} proyectos={proyectos} />
          {inversiones.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Todavía no tiene inversiones registradas.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {inversiones.map(v => (
                <article key={String(v.id)} className="rounded-xl border border-[#e2e6ec] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{v.proyecto}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {v.tipo === "participacion" && v.porcentaje ? `${Number(v.porcentaje)}% de participación` : tipos[v.tipo] || v.tipo}
                        {" · "}comprometido {dinero(v.monto, v.moneda)}
                      </p>
                    </div>
                    <span className={colores[v.estado] || "badge-neutral"}>{estados[v.estado] || v.estado}</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#e2e6ec] bg-[#e2e6ec] sm:grid-cols-4">
                    {[["Aportado", v.aportado], ["Falta aportar", Math.max(0, Number(v.monto) - Number(v.aportado))],
                      ["Devuelto", v.devuelto], ["Ganancias pagadas", v.ganancias]].map(([k, x]) => (
                      <div key={k} className="bg-white p-3">
                        <dt className="text-xs text-slate-500">{k}</dt>
                        <dd className="num mt-0.5 text-sm font-semibold text-slate-900">{dinero(x, v.moneda)}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-3">
                    <MovimientosInversion
                      inversionId={String(v.id)}
                      moneda={v.moneda}
                      vigente={v.estado === "vigente"}
                      movimientos={movimientos.filter(m => m.inversion_id === String(v.id))}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </Seccion>
      </div>
    </PanelShell>
  );
}
