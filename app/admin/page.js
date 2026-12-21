import { dinero, fechaHora } from "@/lib/formato";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FiPlus, FiArrowRight, FiDollarSign } from "react-icons/fi";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Indicadores } from "@/components/ui";
import { BarrasVentas, DonaTipos } from "@/components/admin/GraficosInicio";
import { EtiquetaEstado } from "@/components/leads/UiLead";

export const dynamic = "force-dynamic";

function SinDatos({ texto }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400">
      {texto}
    </p>
  );
}

export default async function AdminPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!(await verificarSesion(token))) {
    redirect("/acceso");
  }

  const [conteos, leadsRecientes, proximas, ventasMes, conversionLeads, topVistas] = await Promise.all([
    sql`
      SELECT
        (SELECT COUNT(*)::int FROM public.propiedades) AS propiedades,
        (SELECT COUNT(*)::int FROM public.clientes) AS clientes,
        (SELECT COUNT(*)::int FROM public.agentes
          WHERE estado = 'activo') AS agentes,
        (SELECT COUNT(*)::int FROM public.leads) AS leads,
        (SELECT COUNT(*)::int FROM public.leads
          WHERE estado = 'nuevo') AS leads_nuevos,
        (SELECT COUNT(*)::int FROM public.lead_actividades
          WHERE estado = 'pendiente'
          AND programado_en >= NOW()) AS proximas
    `,
    sql`
      SELECT id, nombre_contacto, estado, actualizado_en
      FROM public.leads
      ORDER BY actualizado_en DESC
      LIMIT 5
    `,
    sql`
      SELECT la.id, la.lead_id, la.titulo, la.programado_en,
        l.nombre_contacto
      FROM public.lead_actividades la
      JOIN public.leads l ON l.id = la.lead_id
      WHERE la.estado = 'pendiente' AND la.programado_en >= NOW()
      ORDER BY la.programado_en ASC
      LIMIT 5
    `,
    sql`
      SELECT v.moneda,
        COUNT(*)::int AS cantidad,
        SUM(v.precio_total)::text AS total
      FROM public.ventas v
      WHERE v.estado IN ('activa','completada')
        AND v.fecha_venta >= date_trunc('month', NOW() AT TIME ZONE 'America/La_Paz')::date
      GROUP BY v.moneda ORDER BY v.moneda
    `,
    sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'ganado')::int AS ganados,
        COUNT(*) FILTER (WHERE estado = 'perdido')::int AS perdidos
      FROM public.leads
      WHERE creado_en >= NOW() - INTERVAL '30 days'
    `,
    sql`
      SELECT p.id, p.titulo, p.tipo,
        COUNT(*)::int AS vistas
      FROM public.propiedad_vistas pv
      JOIN public.propiedades p ON p.id = pv.propiedad_id
      GROUP BY p.id, p.titulo, p.tipo
      ORDER BY vistas DESC
      LIMIT 5
    `
  ]);

  const c = conteos[0];

  let ventasMeses = [];
  let tiposProp = [];
  try {
    [ventasMeses, tiposProp] = await Promise.all([
      sql`
        SELECT to_char(date_trunc('month', v.fecha_venta), 'YYYY-MM') AS mes,
          v.moneda, SUM(v.precio_total)::text AS total
        FROM public.ventas v
        WHERE v.estado IN ('activa','completada')
          AND v.fecha_venta >= date_trunc('month', NOW() AT TIME ZONE 'America/La_Paz')::date - INTERVAL '5 months'
        GROUP BY 1, 2 ORDER BY 1`,
      sql`
        SELECT tipo, COUNT(*)::int AS n FROM public.propiedades
        GROUP BY tipo ORDER BY n DESC`
    ]);
  } catch {}
  const monedasGraf = [...new Set(ventasMeses.map(x => x.moneda))].slice(0, 2);
  if (monedasGraf.length === 0) monedasGraf.push("BOB");

  
  let cobradoMes = [];
  let porCobrar = [];
  let vencido = [];
  let porVencer = 0;
  try {
    const [a, b, d, e] = await Promise.all([
      sql`
        SELECT t.moneda, SUM(t.monto)::text AS total
        FROM (
          SELECT pg.moneda, pg.monto AS monto
          FROM public.pagos pg
          LEFT JOIN public.cuotas cu ON cu.id = pg.cuota_id
          WHERE pg.estado = 'registrado'
            AND pg.fecha_pago >= date_trunc('month', NOW() AT TIME ZONE 'America/La_Paz')::date
            AND NOT (
              COALESCE(cu.concepto, '') = 'anticipo'
              AND EXISTS (
                SELECT 1
                FROM public.ventas v
                JOIN public.movimientos_reserva mr
                  ON mr.reserva_id = v.reserva_id
                WHERE v.id = pg.venta_id
                  AND mr.tipo = 'ingreso_anticipo'
              )
            )

          UNION ALL

          SELECT mr.moneda,
                 CASE
                   WHEN mr.tipo = 'ingreso_anticipo' THEN mr.monto
                   WHEN mr.tipo = 'devolucion_anticipo' THEN -mr.monto
                 END AS monto
          FROM public.movimientos_reserva mr
          WHERE mr.tipo IN ('ingreso_anticipo', 'devolucion_anticipo')
            AND mr.fecha_movimiento >= date_trunc('month', NOW() AT TIME ZONE 'America/La_Paz')::date
        ) t
        GROUP BY t.moneda ORDER BY t.moneda`,
      sql`
        SELECT t.moneda, SUM(t.precio - t.pagado)::text AS total
        FROM (
          SELECT v.moneda, v.precio_total AS precio,
                 COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                   WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0) AS pagado
          FROM public.ventas v WHERE v.estado = 'activa'
        ) t
        GROUP BY t.moneda ORDER BY t.moneda`,
      sql`
        SELECT t.moneda, SUM(t.saldo)::text AS total
        FROM (
          SELECT v.moneda,
                 cu.monto - COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                   WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0) AS saldo
          FROM public.cuotas cu
          JOIN public.ventas v ON v.id = cu.venta_id
          WHERE v.estado = 'activa'
            AND cu.vence_en < (NOW() AT TIME ZONE 'America/La_Paz')::date
        ) t
        WHERE t.saldo > 0
        GROUP BY t.moneda ORDER BY t.moneda`,
      sql`
        SELECT COUNT(*)::int AS n FROM public.reservas
        WHERE estado = 'activa'
          AND vence_en >= (NOW() AT TIME ZONE 'America/La_Paz')::date
          AND vence_en <= (NOW() AT TIME ZONE 'America/La_Paz')::date + 3`
    ]);
    cobradoMes = a;
    porCobrar = b;
    vencido = d;
    porVencer = e[0]?.n || 0;
  } catch {}

  const montos = lista => lista.length
    ? lista.map(x => dinero(x.total, x.moneda)).join(" + ")
    : "—";

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-6xl space-y-6">
        <Encabezado
          titulo="Inicio"
          descripcion={`${c.leads_nuevos} ${c.leads_nuevos === 1 ? "interesado nuevo" : "interesados nuevos"} y ${c.proximas} ${c.proximas === 1 ? "actividad programada" : "actividades programadas"}.`}
        />

        <nav aria-label="Atajos" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {[
            ["/admin/ventas/vender", "Nueva venta"],
            ["/admin/ventas/reservar", "Nueva reserva"],
            ["/admin/propiedades/nueva", "Nuevo inmueble"],
            ["/admin/clientes/nuevo", "Nuevo cliente"],
            ["/admin/leads/nuevo", "Nuevo interesado"]
          ].map(([href, texto]) => (
            <Link key={href} href={href} className="btn-ghost btn-sm shrink-0 whitespace-nowrap">
              <FiPlus aria-hidden="true" /> {texto}
            </Link>
          ))}
        </nav>

        <section className="space-y-3">
          <h2 className="section-title">Cobros</h2>
          <Indicadores items={[
            { titulo: "Cobrado este mes", valor: montos(cobradoMes), tono: "ok", href: "/admin/finanzas" },
            { titulo: "Por cobrar", valor: montos(porCobrar), tono: "marca", href: "/admin/ventas" },
            { titulo: "Vencido", valor: montos(vencido), tono: vencido.length ? "peligro" : "neutro", href: "/admin/cobranza" },
            { titulo: "Reservas por vencer", valor: porVencer, detalle: "Próximos 3 días", tono: porVencer ? "alerta" : "neutro", href: "/admin/ventas?vista=reservas" }
          ]} />
        </section>

        <section className="space-y-3">
          <h2 className="section-title">Operación</h2>
          <Indicadores items={[
            { titulo: "Inmuebles", valor: c.propiedades, detalle: "Registrados", href: "/admin/propiedades" },
            { titulo: "Clientes", valor: c.clientes, detalle: `${c.agentes} ${c.agentes === 1 ? "asesor activo" : "asesores activos"}`, href: "/admin/clientes" },
            { titulo: "Interesados", valor: c.leads, detalle: `${c.leads_nuevos} nuevos`, tono: "ok", href: "/admin/leads" },
            { titulo: "Actividades", valor: c.proximas, detalle: "Pendientes", tono: "alerta", href: "/admin/visitas" }
          ]} />
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {monedasGraf.map(m => <BarrasVentas key={m} filas={ventasMeses} moneda={m} />)}
          </div>
          <DonaTipos filas={tiposProp} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="section-title">Interesados recientes</h3>
              <Link href="/admin/leads"
                className="flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                Ver todos <FiArrowRight />
              </Link>
            </div>
            {leadsRecientes.length === 0 ? (
              <SinDatos texto="Aún no hay interesados registrados." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {leadsRecientes.map((l) => (
                  <li key={l.id}>
                    <Link href={`/admin/leads/${l.id}`}
                      className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {l.nombre_contacto}
                        </p>
                        <p className="text-xs text-slate-400">
                          {fechaHora(l.actualizado_en)}
                        </p>
                      </div>
                      <EtiquetaEstado estado={l.estado} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="section-title">Próximas actividades</h3>
              <Link href="/admin/visitas"
                className="flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
                Ver agenda <FiArrowRight />
              </Link>
            </div>
            {proximas.length === 0 ? (
              <SinDatos texto="No hay actividades programadas." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {proximas.map((a) => (
                  <li key={a.id}>
                    <Link href={`/admin/leads/${a.lead_id}`}
                      className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {a.titulo}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          {a.nombre_contacto}
                        </p>
                      </div>
                      <span className="badge-gold whitespace-nowrap">
                        {fechaHora(a.programado_en)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="card">
            <h3 className="section-title">Ventas este mes</h3>
            {ventasMes.length === 0 ? (
              <SinDatos texto="Sin ventas este mes." />
            ) : (
              <div className="mt-3 space-y-3">
                {ventasMes.map((v) => (
                  <div key={v.moneda} className="flex items-center justify-between rounded-xl bg-emerald-50 p-4">
                    <div>
                      <p className="text-xs text-emerald-600">{v.cantidad} venta{v.cantidad !== 1 ? "s" : ""}</p>
                      <p className="mt-1 font-display text-xl font-bold text-emerald-700">{dinero(v.total, v.moneda)}</p>
                    </div>
                    <FiDollarSign className="text-emerald-400" size={28} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h3 className="section-title">Conversión de leads</h3>
            <p className="mt-1 text-xs text-slate-400">Últimos 30 días</p>
            {conversionLeads[0]?.total === 0 ? (
              <SinDatos texto="Sin leads en los últimos 30 días." />
            ) : (
              <div className="mt-3 space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-brand-50 p-4">
                  <span className="text-sm text-slate-600">Total leads</span>
                  <span className="font-display text-xl font-bold text-slate-900">{conversionLeads[0]?.total || 0}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-emerald-50 p-4">
                  <span className="text-sm text-emerald-700">Ganados</span>
                  <span className="font-display text-xl font-bold text-emerald-700">{conversionLeads[0]?.ganados || 0}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-red-50 p-4">
                  <span className="text-sm text-red-600">Perdidos</span>
                  <span className="font-display text-xl font-bold text-red-600">{conversionLeads[0]?.perdidos || 0}</span>
                </div>
                <p className="text-center text-sm font-semibold text-brand-700">
                  Tasa: {conversionLeads[0]?.total > 0 ? Math.round((conversionLeads[0].ganados / conversionLeads[0].total) * 100) : 0}%
                </p>
              </div>
            )}
          </section>

          <section className="card">
            <h3 className="section-title">Más vistas</h3>
            {topVistas.length === 0 ? (
              <SinDatos texto="Sin vistas registradas." />
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {topVistas.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/propiedades/${p.id}`} className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{p.titulo}</p>
                        <p className="text-xs text-slate-400">{p.tipo}</p>
                      </div>
                      <span className="badge-brand whitespace-nowrap">{p.vistas} vista{p.vistas !== 1 ? "s" : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PanelShell>
  );
}
