import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { dinero } from "@/lib/formato";
import { Encabezado, Indicadores } from "@/components/ui";
import PestanasMarketing from "@/components/admin/PestanasMarketing";

export const dynamic = "force-dynamic";

const monedas = ["BOB", "USD"];

const formatoNumero = valor =>
  Number(valor || 0).toLocaleString("es-BO");


function montoMoneda(filas, moneda) {
  return filas.find(f => f.moneda === moneda)?.total || 0;
}

const estados = {
  borrador: "Borrador",
  programada: "Programada",
  activa: "Activa",
  pausada: "Pausada",
  finalizada: "Finalizada",
  cancelada: "Cancelada"
};

const colores = {
  borrador: "badge-neutral",
  programada: "badge-brand",
  activa: "badge-ok",
  pausada: "badge-warn",
  finalizada: "badge-neutral",
  cancelada: "badge-bad"
};

export default async function MarketingPage() {
  const store = await cookies();

  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const [
    resumen,
    presupuestos,
    gastos,
    leads,
    contenidos,
    metricas,
    recientes
  ] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'activa')::int AS activas,
        COUNT(*) FILTER (WHERE estado = 'programada')::int AS programadas,
        COUNT(*) FILTER (WHERE estado = 'pausada')::int AS pausadas
      FROM public.marketing_campanas
    `,

    sql`
      SELECT moneda, COALESCE(SUM(presupuesto), 0)::text AS total
      FROM public.marketing_campanas
      GROUP BY moneda
    `,

    sql`
      SELECT moneda, COALESCE(SUM(monto), 0)::text AS total
      FROM public.marketing_gastos
      GROUP BY moneda
    `,

    sql`
      SELECT COUNT(*)::int AS total
      FROM public.leads
      WHERE campana_id IS NOT NULL
    `,

    sql`
      SELECT
        COUNT(*) FILTER (
          WHERE estado IN ('idea', 'pendiente')
        )::int AS pendientes,
        COUNT(*) FILTER (
          WHERE estado = 'programado'
        )::int AS programados
      FROM public.marketing_contenidos
    `,

    sql`
      SELECT
        COALESCE(SUM(alcance), 0)::text AS alcance,
        COALESCE(SUM(impresiones), 0)::text AS impresiones,
        COALESCE(SUM(clics), 0)::text AS clics,
        COALESCE(SUM(interacciones), 0)::text AS interacciones,
        COALESCE(SUM(mensajes), 0)::text AS mensajes
      FROM public.marketing_metricas_diarias
      WHERE fecha >= (NOW() AT TIME ZONE 'America/La_Paz')::date - INTERVAL '29 days'
        AND fecha <= (NOW() AT TIME ZONE 'America/La_Paz')::date
    `,

    sql`
      SELECT
        id, nombre, objetivo, estado,
        presupuesto::text AS presupuesto,
        moneda, fecha_inicio, fecha_fin
      FROM public.marketing_campanas
      ORDER BY creado_en DESC
      LIMIT 6
    `
  ]);

  const datos = resumen[0];
  const contenido = contenidos[0];
  const rendimiento = metricas[0];


  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-7xl space-y-6">

        <section className="space-y-4">
          <Encabezado
            titulo="Marketing"
            descripcion="Campañas, inversión publicitaria y resultados."
            accion={{ href: "/admin/marketing/nueva", texto: "Nueva campaña" }}
          />
          <PestanasMarketing activa="campanas" />
        </section>

        <Indicadores items={[
          { titulo: "Campañas", valor: datos.total, detalle: `${datos.programadas} programadas` },
          { titulo: "Activas", valor: datos.activas, detalle: `${datos.pausadas} pausadas`, tono: "ok" },
          { titulo: "Interesados atribuidos", valor: leads[0].total, detalle: "Llegaron por campañas", href: "/admin/leads" },
          { titulo: "Contenidos pendientes", valor: contenido.pendientes, detalle: `${contenido.programados} programados`, tono: "alerta" }
        ]} />

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="card">
            <h3 className="font-bold text-slate-900">
              Presupuesto planificado
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Presupuesto registrado en las campañas.
            </p>

            <div className="mt-5 space-y-4">
              {monedas.map(moneda => (
                <div key={moneda}
                  className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-sm text-slate-600">
                    {moneda === "BOB" ? "Bolivianos" : "Dólares"}
                  </span>
                  <strong className="text-lg text-slate-900">
                    {dinero(montoMoneda(presupuestos, moneda), moneda)}
                  </strong>
                </div>
              ))}
            </div>
          </article>

          <article className="card">
            <h3 className="font-bold text-slate-900">
              Gastos de marketing
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Inversión registrada en gastos publicitarios.
            </p>

            <div className="mt-5 space-y-4">
              {monedas.map(moneda => (
                <div key={moneda}
                  className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-sm text-slate-600">
                    {moneda === "BOB" ? "Bolivianos" : "Dólares"}
                  </span>
                  <strong className="text-lg text-slate-900">
                    {dinero(montoMoneda(gastos, moneda), moneda)}
                  </strong>
                </div>
              ))}
            </div>
          </article>
        </section>

        <section className="card">
          <div>
            <h3 className="font-bold text-slate-900">
              Rendimiento publicitario
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Métricas registradas durante los últimos 30 días.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ["Alcance", rendimiento.alcance],
              ["Impresiones", rendimiento.impresiones],
              ["Clics", rendimiento.clics],
              ["Interacciones", rendimiento.interacciones],
              ["Mensajes", rendimiento.mensajes]
            ].map(([nombre, valor]) => (
              <div key={nombre} className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{nombre}</p>
                <p className="mt-2 text-xl font-black text-slate-900">
                  {formatoNumero(valor)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">
                Campañas recientes
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Últimas campañas registradas.
              </p>
            </div>
            <span className="text-sm text-slate-500">
              {recientes.length} resultados
            </span>
          </div>

          {recientes.length === 0 ? (
            <div className="vacio mt-5">
              <p className="font-semibold text-slate-700">
                Todavía no hay campañas.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Las campañas aparecerán aquí cuando sean registradas.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-slate-100">
              {recientes.map(campana => (
                <article key={String(campana.id)}
                  className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div>
                    <Link href={`/admin/marketing/${campana.id}`} className="font-bold text-slate-900 hover:text-brand-600">
                      {campana.nombre}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {campana.objetivo.replaceAll("_", " ")}
                      {" · "}
                      {campana.fecha_inicio
                        ? String(campana.fecha_inicio).slice(0, 10)
                        : "Sin fecha de inicio"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <strong className="text-sm text-slate-800">
                      {dinero(campana.presupuesto, campana.moneda)}
                    </strong>
                    <span className={`${
                      colores[campana.estado] || "badge-neutral"
                    }`}>
                      {estados[campana.estado] || campana.estado}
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
