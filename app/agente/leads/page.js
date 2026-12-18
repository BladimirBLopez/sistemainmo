import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { LuPhone as Phone, LuMessageCircle as MessageCircle } from "react-icons/lu";
import { EtiquetaEstado, PuntoPrioridad, AlertaSeguimiento, linkWhatsapp, franjaLead } from "@/components/leads/UiLead";

export const dynamic = "force-dynamic";

const estados = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  calificado: "Calificado",
  visita_programada: "Visita programada",
  negociacion: "En negociación",
  ganado: "Ganado",
  perdido: "Perdido",
  pausado: "Pausado"
};

export default async function MisLeads({ searchParams }) {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect(destinoAccesoComercial(store, "agente"));

  const p = searchParams ? await searchParams : {};
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 100) : "";
  const estado = Object.hasOwn(estados, p.estado) ? p.estado : "";
  const prioridades = ["baja", "media", "alta", "urgente"];
  const prioridad = prioridades.includes(p.prioridad) ? p.prioridad : "";
  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const [leads, resumen] = await Promise.all([
    sql`
      SELECT l.id, l.nombre_contacto, l.telefono, l.email,
        l.origen, l.estado, l.prioridad, l.tipo_operacion,
        l.tipo_inmueble, l.ciudad, l.zona, l.presupuesto_min,
        l.presupuesto_max, l.moneda, l.actualizado_en, l.proximo_seguimiento_en,
        (SELECT COUNT(*)::int FROM public.lead_actividades la
          WHERE la.lead_id = l.id) AS actividades
      FROM public.leads l
      WHERE l.agente_id = ${agente.id}
        AND (
          ${q} = '' OR l.nombre_contacto ILIKE ${patron}
          OR l.telefono ILIKE ${patron}
          OR COALESCE(l.email, '') ILIKE ${patron}
          OR COALESCE(l.ciudad, '') ILIKE ${patron}
        )
        AND (${estado} = '' OR l.estado = ${estado})
        AND (${prioridad} = '' OR l.prioridad = ${prioridad})
      ORDER BY l.actualizado_en DESC
      LIMIT 200
    `,
    sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'nuevo')::int AS nuevos,
        COUNT(*) FILTER (WHERE estado = 'negociacion')::int AS negociacion
      FROM public.leads
      WHERE agente_id = ${agente.id}
    `
  ]);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
<h1 className="mt-2 text-2xl font-bold text-slate-900">Mis Leads</h1>
            <p className="mt-1 text-sm text-slate-500">
              Gestiona tus oportunidades comerciales asignadas.
            </p>
          </div>
          <Link href="/agente/leads/nuevo"
            className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white">
            + Nuevo prospecto
          </Link>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            ["Mis prospectos", resumen[0].total],
            ["Nuevos", resumen[0].nuevos],
            ["En negociación", resumen[0].negociacion]
          ].map(([t, n]) => (
            <article key={t} className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{t}</p>
              <p className="mt-2 text-3xl font-bold text-slate-900">{n}</p>
            </article>
          ))}
        </section>

        <form method="GET" className="grid gap-3 rounded-2xl bg-white p-5 sm:grid-cols-4">
          <input name="q" defaultValue={q}
            placeholder="Nombre, teléfono o ciudad"
            className="input sm:col-span-2" />

          <select name="estado" defaultValue={estado} className="input">
            <option value="">Todos los estados</option>
            {Object.entries(estados).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>

          <select name="prioridad" defaultValue={prioridad} className="input">
            <option value="">Todas las prioridades</option>
            {prioridades.map(v => <option key={v} value={v}>{v}</option>)}
          </select>

          <button type="submit" className="btn-primary">
            Buscar
          </button>
          <Link href="/agente/leads"
            className="btn-ghost">
            Limpiar
          </Link>
        </form>

        <section className="space-y-3">
          <div className="pb-4 font-bold text-slate-900">
            {leads.length} prospectos encontrados
          </div>

          {leads.map(l => (
            <article key={String(l.id)} className={`relative rounded-2xl border border-l-4 border-slate-200 ${franjaLead(l.estado, l.prioridad)} bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/agente/leads/${l.id}`} className="text-base font-bold text-brand-700 after:absolute after:inset-0 hover:underline">
                    {l.nombre_contacto}
                  </Link>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Phone size={14} /> {l.telefono}
                    </span>
                    {l.email ? <span>{l.email}</span> : null}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    {[l.tipo_operacion, l.tipo_inmueble, l.ciudad, l.zona]
                      .filter(Boolean).join(" · ") || "Sin preferencias registradas"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <EtiquetaEstado estado={l.estado} />
                  <PuntoPrioridad prioridad={l.prioridad} />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <AlertaSeguimiento
                  fecha={["ganado", "perdido", "pausado"].includes(l.estado) ? null : l.proximo_seguimiento_en}
                />
                {linkWhatsapp(l.telefono) ? (
                  <a href={linkWhatsapp(l.telefono)} target="_blank" rel="noopener noreferrer"
                    className="relative z-10 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                ) : null}
              </div>

              <p className="mt-3 text-xs text-slate-400">
                Origen: {l.origen} · Actividades: {l.actividades}
                {l.presupuesto_min != null || l.presupuesto_max != null
                  ? ` · Presupuesto: ${l.presupuesto_min ?? "—"} - ${l.presupuesto_max ?? "—"} ${l.moneda}`
                  : ""}
              </p>
            </article>
          ))}

          {leads.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">
              No tienes prospectos asignados o no hay resultados para estos filtros.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
