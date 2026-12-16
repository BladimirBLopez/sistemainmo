import { dineroLabel as dinero } from "@/lib/formato";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  FiHome, FiUsers, FiTarget, FiCalendar,
  FiPlus, FiArrowRight, FiDollarSign, FiClock, FiAlertCircle
} from "react-icons/fi";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { BarrasVentas, DonaTipos } from "@/components/admin/GraficosInicio";
import { EtiquetaEstado } from "@/components/leads/UiLead";

export const dynamic = "force-dynamic";

const fecha = (valor) =>
  valor
    ? new Date(valor).toLocaleString("es", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/La_Paz"
      })
    : "—";

function Tarjeta({ titulo, valor, detalle, Icono, href, destacada }) {
  const caja = destacada ? "bg-brand-600 text-white" : "bg-white text-slate-900";
  const sub = destacada ? "text-white/70" : "text-slate-400";
  const icono = destacada ? "bg-white text-brand-600" : "bg-slate-100 text-slate-600";
  return (
    <Link href={href}
      className={`group flex min-h-[9.5rem] flex-col justify-between rounded-3xl p-5 shadow-soft transition hover:shadow-lift ${caja}`}>
      <div className="flex items-start justify-between gap-3">
        <p className={`text-sm font-medium ${destacada ? "text-white/85" : "text-slate-500"}`}>{titulo}</p>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${icono}`}>
          <Icono size={18} />
        </span>
      </div>
      <div>
        <p className="num font-display text-4xl font-bold">{valor}</p>
        <p className={`mt-1 text-xs ${sub}`}>{detalle}</p>
      </div>
    </Link>
  );
}

function Vacio({ texto }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-400">
      {texto}
    </p>
  );
}

function Plata({ titulo, href, borde, Icono, tono, detalle, children }) {
  const Raiz = href ? Link : "div";
  return (
    <Raiz
      {...(href ? { href } : {})}
      className={`card ${href ? "transition hover:shadow-lift" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="kpi-label">{titulo}</p>
          {children}
          {detalle && <p className="kpi-detalle">{detalle}</p>}
        </div>
        <span className={`rounded-xl p-2.5 ${tono}`}>
          <Icono size={20} />
        </span>
      </div>
    </Raiz>
  );
}

export default async function AdminPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!(await verificarSesion(token))) {
    redirect("/admin/login");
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

  const montos = (lista, color) =>
    lista.length === 0 ? (
      <p className="mt-1.5 font-display text-2xl font-bold text-slate-300">—</p>
    ) : (
      lista.map((x) => (
        <p key={x.moneda}
          className={`num mt-1.5 font-display text-xl font-bold sm:text-2xl ${color}`}>
          {dinero(x.total, x.moneda)}
        </p>
      ))
    );

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-6xl space-y-6">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-black text-slate-900">Hola, administrador 👋</h2>
            <p className="mt-1 text-sm text-slate-500">
              Tienes {c.leads_nuevos} interesados nuevos y {c.proximas} actividades programadas.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/admin/ventas/vender" className="btn bg-slate-900 text-white hover:bg-slate-700">
              <FiPlus /> Nueva venta
            </Link>
            <Link href="/admin/propiedades/nueva" className="btn-ghost">
              <FiPlus /> Nuevo inmueble
            </Link>
            <Link href="/admin/clientes/nuevo" className="btn-ghost">
              <FiPlus /> Nuevo cliente
            </Link>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="section-title">Cobros</h3>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Plata titulo="Cobrado este mes" href="/admin/ventas"
              borde="border-l-emerald-500" Icono={FiDollarSign}
              tono="bg-emerald-50 text-emerald-700">
              {montos(cobradoMes, "text-emerald-700")}
            </Plata>
            <Plata titulo="Por cobrar" href="/admin/ventas"
              borde="border-l-brand-500" Icono={FiClock}
              tono="bg-brand-50 text-brand-700">
              {montos(porCobrar, "text-slate-900")}
            </Plata>
            <Plata titulo="Vencido" href="/admin/cobranza"
              borde="border-l-red-500" Icono={FiAlertCircle}
              tono="bg-red-50 text-red-700">
              {montos(vencido, "text-red-700")}
            </Plata>
            <Plata titulo="Reservas por vencer" href="/admin/ventas?vista=reservas"
              borde="border-l-gold-500" Icono={FiCalendar}
              tono="bg-gold-50 text-gold-700" detalle="En los próximos 3 días">
              <p className="kpi-valor">{porVencer}</p>
            </Plata>
          </div>
        </section>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Tarjeta destacada titulo="Propiedades" valor={c.propiedades}
            detalle="Registradas" Icono={FiHome}
            href="/admin/propiedades" color="bg-brand-50 text-brand-700" />
          <Tarjeta titulo="Clientes" valor={c.clientes}
            detalle={`${c.agentes} agentes activos`} Icono={FiUsers}
            href="/admin/clientes" color="bg-gold-50 text-gold-700" />
          <Tarjeta titulo="Interesados" valor={c.leads}
            detalle={`${c.leads_nuevos} nuevos`} Icono={FiTarget}
            href="/admin/leads" color="bg-emerald-50 text-emerald-700" />
          <Tarjeta titulo="Actividades próximas" valor={c.proximas}
            detalle="Pendientes programadas" Icono={FiCalendar}
            href="/admin/visitas" color="bg-amber-50 text-amber-700" />
        </div>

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
              <Vacio texto="Aún no hay interesados registrados." />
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
                          {fecha(l.actualizado_en)}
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
              <Vacio texto="No hay actividades programadas." />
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
                        {fecha(a.programado_en)}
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
              <Vacio texto="Sin ventas este mes." />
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
              <Vacio texto="Sin leads en los últimos 30 días." />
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
              <Vacio texto="Sin vistas registradas." />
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
