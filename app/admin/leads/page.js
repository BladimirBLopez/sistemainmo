import FilaLead from "@/components/leads/FilaLead";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { Encabezado, Filtros, Indicadores, Vacio } from "@/components/ui";
import { LuHandshake, LuSparkles, LuTriangleAlert, LuUsers } from "react-icons/lu";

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

const prioridades = ["baja", "media", "alta", "urgente"];

export default async function LeadsPage({ searchParams }) {
  const store = await cookies();

  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const p = searchParams ? await searchParams : {};
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 100) : "";
  const estado = Object.hasOwn(estados, p.estado) ? p.estado : "";
  const prioridad = prioridades.includes(p.prioridad) ? p.prioridad : "";
  const agenteId = typeof p.agente_id === "string" &&
    /^[1-9]\d{0,18}$/.test(p.agente_id) ? p.agente_id : "";

  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const [leads, agentes, resumen] = await Promise.all([
    sql`
      SELECT l.id, l.nombre_contacto, l.telefono, l.email,
        l.origen, l.estado, l.prioridad, l.tipo_operacion,
        l.tipo_inmueble, l.ciudad, l.zona, l.presupuesto_min,
        l.presupuesto_max, l.moneda, l.proximo_seguimiento_en,
        l.actualizado_en, a.nombre_completo AS agente_nombre,
        (SELECT COUNT(*)::int FROM public.lead_actividades la
          WHERE la.lead_id = l.id) AS actividades
      FROM public.leads l
      LEFT JOIN public.agentes a ON a.id = l.agente_id
      WHERE (
        ${q} = '' OR l.nombre_contacto ILIKE ${patron}
        OR l.telefono ILIKE ${patron}
        OR COALESCE(l.email, '') ILIKE ${patron}
        OR COALESCE(l.ciudad, '') ILIKE ${patron}
      )
      AND (${estado} = '' OR l.estado = ${estado})
      AND (${prioridad} = '' OR l.prioridad = ${prioridad})
      AND (
        ${agenteId || null}::bigint IS NULL
        OR l.agente_id = ${agenteId || null}::bigint
      )
      ORDER BY
        CASE l.prioridad
          WHEN 'urgente' THEN 1
          WHEN 'alta' THEN 2
          WHEN 'media' THEN 3
          ELSE 4
        END,
        l.actualizado_en DESC
      LIMIT 200
    `,
    sql`
      SELECT id, nombre_completo
      FROM public.agentes
      WHERE estado = 'activo'
      ORDER BY nombre_completo
    `,
    sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'nuevo')::int AS nuevos,
        COUNT(*) FILTER (WHERE estado = 'negociacion')::int AS negociacion,
        COUNT(*) FILTER (
          WHERE proximo_seguimiento_en < NOW()
          AND estado NOT IN ('ganado', 'perdido', 'pausado')
        )::int AS pendientes
      FROM public.leads
    `
  ]);

  const datos = resumen[0];

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6">

        <Encabezado
          titulo="Interesados"
          descripcion="Personas que preguntaron por una propiedad y su seguimiento."
          accion={{ href: "/admin/leads/nuevo", texto: "Nuevo" }}
        />

        <Indicadores items={[
          { icono: LuUsers, titulo: "Total", valor: datos.total, detalle: "Registrados" },
          { icono: LuSparkles, titulo: "Nuevos", valor: datos.nuevos, detalle: "Sin contactar", tono: "ok" },
          { icono: LuHandshake, titulo: "En negociación", valor: datos.negociacion, detalle: "En proceso", tono: "alerta" },
          { icono: LuTriangleAlert, titulo: "Seguimientos vencidos", valor: datos.pendientes, detalle: "Requieren atención", tono: datos.pendientes ? "peligro" : "neutro" }
        ]} />

        <Filtros
          busqueda={q}
          placeholder="Nombre, teléfono, correo o ciudad"
          activos={[estado, prioridad, agenteId].filter(Boolean).length}
          limpiar="/admin/leads"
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

          <select name="agente_id" defaultValue={agenteId} className="input" aria-label="Asesor">
            <option value="">Todos los asesores</option>
            {agentes.map(a => (
              <option key={String(a.id)} value={a.id}>{a.nombre_completo}</option>
            ))}
          </select>
        </Filtros>

        <section className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">Seguimiento</h2>
            <span className="text-sm text-slate-500">{leads.length} {leads.length === 1 ? "resultado" : "resultados"}</span>
          </div>

          {leads.length === 0 ? (
            <Vacio
              titulo={q || estado || prioridad || agenteId ? "Nada coincide con la búsqueda." : "Aún no hay interesados."}
              texto="Los que escriben desde la web o WhatsApp aparecen aquí solos."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {leads.map(l => (
                <FilaLead key={String(l.id)} l={l} base="/admin/leads" />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
