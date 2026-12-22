import FilaLead from "@/components/leads/FilaLead";
import { Encabezado, Filtros, Indicadores } from "@/components/ui";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { LuHandshake, LuSparkles, LuUsers } from "react-icons/lu";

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

  if (!agente) redirect("/acceso");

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
    <>
      <div className="mx-auto max-w-6xl space-y-5">
        <Encabezado
          titulo="Mis interesados"
          descripcion="Las personas que te tocaron y su seguimiento."
          accion={{ href: "/agente/leads/nuevo", texto: "Nuevo" }}
        />

        <Indicadores items={[
          { icono: LuUsers, titulo: "Asignados", valor: resumen[0].total },
          { icono: LuSparkles, titulo: "Nuevos", valor: resumen[0].nuevos, detalle: "Sin contactar", tono: "ok" },
          { icono: LuHandshake, titulo: "En negociación", valor: resumen[0].negociacion, tono: "alerta" }
        ]} />

        <Filtros
          busqueda={q}
          placeholder="Nombre, teléfono o ciudad"
          activos={[estado, prioridad].filter(Boolean).length}
          limpiar="/agente/leads"
        >
          <select name="estado" defaultValue={estado} className="input" aria-label="Estado">
            <option value="">Todos los estados</option>
            {Object.entries(estados).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>

          <select name="prioridad" defaultValue={prioridad} className="input" aria-label="Prioridad">
            <option value="">Todas las prioridades</option>
            {prioridades.map(v => <option key={v} value={v}>{v[0].toUpperCase() + v.slice(1)}</option>)}
          </select>
        </Filtros>

        <section className="card divide-y divide-slate-100 !py-1">
          <p className="py-3 text-sm text-slate-500">
            {leads.length} {leads.length === 1 ? "resultado" : "resultados"}
          </p>

          {leads.map(l => (
            <FilaLead key={String(l.id)} l={l} base="/agente/leads" mostrarAsesor={false} />
          ))}

          {leads.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">
              No tienes prospectos asignados o no hay resultados para estos filtros.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
