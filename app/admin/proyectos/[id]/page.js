import { dinero, fecha } from "@/lib/formato";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Indicadores, Seccion, Volver } from "@/components/ui";
import EtapasProyecto from "@/components/admin/EtapasProyecto";
import { ESTADOS_UNIDAD } from "@/lib/proyectos-opciones";

export const dynamic = "force-dynamic";


const ESTADOS = {
  planificacion: "Planificación", en_obra: "En obra", pausado: "Pausado",
  terminado: "Terminado", cancelado: "Cancelado"
};
const TIPOS_INVERSION = { participacion: "Participación", prestamo: "Préstamo", terreno: "Aporte de terreno" };
const TIPOS = {
  residencial: "Residencial", comercial: "Comercial",
  lotizacion: "Lotización", otro: "Otro"
};

export default async function ProyectoPage({ params }) {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id))) notFound();

  const [proyecto] = await sql`
    SELECT id, nombre, descripcion, tipo, departamento, ciudad, zona, direccion,
      estado, avance_porcentaje, avance_modo, presupuesto::text AS presupuesto, moneda,
      fecha_inicio::text AS fecha_inicio,
      fecha_fin_estimada::text AS fecha_fin_estimada,
      fecha_fin_real::text AS fecha_fin_real
    FROM public.proyectos WHERE id = ${id}::bigint LIMIT 1
  `;
  if (!proyecto) notFound();

  const [unidades, gastos, etapas, inversiones] = await Promise.all([
    sql`SELECT id, titulo, tipo, estado_comercial
        FROM public.propiedades WHERE proyecto_id = ${id}::bigint ORDER BY id`,
    sql`SELECT moneda, COALESCE(SUM(monto),0)::text AS total
        FROM public.proyecto_gastos WHERE proyecto_id = ${id}::bigint GROUP BY moneda`,
    sql`SELECT id::text AS id, nombre, orden, estado, avance_porcentaje,
          fecha_inicio::text AS fecha_inicio, fecha_fin::text AS fecha_fin
        FROM public.proyecto_etapas WHERE proyecto_id = ${id}::bigint ORDER BY orden, id`,
    // Quien financia el proyecto y cuanto aporto.
    sql`SELECT v.id::text AS id, v.tipo, v.monto::text AS monto, v.moneda, v.porcentaje::text AS porcentaje,
          i.id::text AS inversionista_id, i.nombre,
          COALESCE(SUM(m.monto) FILTER (WHERE m.tipo = 'aporte' AND m.estado = 'registrado'), 0)::text AS aportado
        FROM public.inversiones v
        JOIN public.inversionistas i ON i.id = v.inversionista_id
        LEFT JOIN public.inversion_movimientos m ON m.inversion_id = v.id
        WHERE v.proyecto_id = ${id}::bigint AND v.estado = 'vigente'
        GROUP BY v.id, i.id
        ORDER BY v.monto DESC`
  ]);

  // Totales por moneda (no se mezclan bolivianos con dolares).
  const sumar = (filas, campo) => {
    const t = {};
    for (const f of filas) t[f.moneda] = (t[f.moneda] || 0) + Number(f[campo] || 0);
    return Object.entries(t).map(([m, v]) => dinero(v, m)).join(" + ") || dinero(0, proyecto.moneda);
  };

  const datos = [
    ["Estado", ESTADOS[proyecto.estado] || proyecto.estado],
    ["Tipo", TIPOS[proyecto.tipo] || proyecto.tipo],
    ["Ubicación", [proyecto.zona, proyecto.ciudad, proyecto.departamento].filter(Boolean).join(", ") || "—"],
    ["Inicio", fecha(proyecto.fecha_inicio)],
    ["Fin estimado", fecha(proyecto.fecha_fin_estimada)],
    ["Fin real", fecha(proyecto.fecha_fin_real)]
  ];

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Volver href="/admin/proyectos" texto="Proyectos" />

        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="page-title">{proyecto.nombre}</h1>
              {proyecto.descripcion && <p className="mt-2 text-sm text-slate-500">{proyecto.descripcion}</p>}
            </div>
            <Link href={`/admin/proyectos/${id}/editar`}
              className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700">
              Editar
            </Link>
          </div>

          <div className="mt-5 h-3 w-full rounded-full bg-slate-100">
            <div className="h-3 rounded-full bg-gold-500" style={{ width: `${proyecto.avance_porcentaje}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500">{proyecto.avance_porcentaje}% de avance</p>

          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {datos.map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-4">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Indicadores items={[
          { titulo: "Presupuesto", valor: dinero(proyecto.presupuesto, proyecto.moneda) },
          { titulo: "Gastado en obra", valor: sumar(gastos, "total"), href: "/admin/gastos" },
          { titulo: "Comprometido por inversionistas", valor: sumar(inversiones, "monto") },
          { titulo: "Aportado", valor: sumar(inversiones, "aportado"), tono: "ok" }
        ]} />

        <EtapasProyecto proyectoId={String(id)} etapas={etapas} modo={proyecto.avance_modo} />

        <Seccion titulo="Inversionistas" extra={
          <Link href="/admin/inversionistas" className="text-sm font-medium text-brand-700 hover:underline">
            Registrar inversión
          </Link>
        }>
          {inversiones.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nadie invierte en este proyecto todavía. Las inversiones se registran en la ficha de cada inversionista.
            </p>
          ) : (
            <ul className="divide-y divide-[#eef1f5]">
              {inversiones.map(v => {
                const pct = Math.min(100, Math.round(Number(v.aportado) / Number(v.monto) * 100) || 0);
                return (
                  <li key={v.id} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Link href={`/admin/inversionistas/${v.inversionista_id}`} className="font-medium text-slate-900 hover:text-brand-700">
                        {v.nombre}
                      </Link>
                      <span className="num text-sm text-slate-600">
                        {dinero(v.aportado, v.moneda)} de {dinero(v.monto, v.moneda)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {v.tipo === "participacion" && v.porcentaje ? `${Number(v.porcentaje)}% de participación` : TIPOS_INVERSION[v.tipo] || v.tipo}
                    </p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-gold-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Seccion>

        <section className="card">
          <h3 className="font-bold text-slate-900">Unidades del proyecto</h3>
          {unidades.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Aún no hay propiedades enlazadas. Se asignarán desde el formulario de propiedad.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {unidades.map(u => (
                <Link key={String(u.id)} href={`/admin/propiedades/${u.id}`}
                  className="flex items-center justify-between gap-3 py-3 hover:text-brand-600">
                  <span className="font-semibold text-slate-800">{u.titulo}</span>
                  <span className={`${ESTADOS_UNIDAD[u.estado_comercial]?.[1] || "badge-neutral"} shrink-0 text-[11px]`}>
                    {ESTADOS_UNIDAD[u.estado_comercial]?.[0] || u.estado_comercial}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </PanelShell>
  );
}
