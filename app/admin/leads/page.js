import FilaLead from "@/components/leads/FilaLead";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { Encabezado, Filtros, Vacio, Vistas } from "@/components/ui";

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
  // seguimiento=vencido: solo los que tienen la proxima accion atrasada.
  const vencidos = p.seguimiento === "vencido";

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
        NOT ${vencidos}::boolean
        OR (l.proximo_seguimiento_en < NOW()
          AND l.estado NOT IN ('ganado', 'perdido', 'pausado'))
      )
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

  // Atajos: mantienen la busqueda, la prioridad y el asesor elegidos.
  const enlace = cambios => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, prioridad, agente_id: agenteId, ...cambios })) if (v) u.set(k, v);
    const t = u.toString();
    return t ? `/admin/leads?${t}` : "/admin/leads";
  };
  const activa = vencidos ? "vencidos" : estado === "nuevo" ? "nuevos"
    : estado === "negociacion" ? "negociacion" : estado ? null : "todos";

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-5">

        <Encabezado
          titulo="Interesados"
          descripcion="Personas que preguntaron por una propiedad y su seguimiento."
          accion={{ href: "/admin/leads/nuevo", texto: "Nuevo" }}
        />

        <Vistas activa={activa} items={[
          { clave: "todos", texto: "Todos", n: datos.total, href: enlace({}) },
          { clave: "vencidos", texto: "Seguimiento atrasado", n: datos.pendientes, tono: "peligro", href: enlace({ seguimiento: "vencido" }) },
          { clave: "nuevos", texto: "Nuevos", n: datos.nuevos, href: enlace({ estado: "nuevo" }) },
          { clave: "negociacion", texto: "En negociación", n: datos.negociacion, href: enlace({ estado: "negociacion" }) }
        ]} />

        <Filtros
          busqueda={q}
          placeholder="Nombre, teléfono, correo o ciudad"
          activos={[estado, prioridad, agenteId].filter(Boolean).length}
          limpiar="/admin/leads"
        >
          {vencidos && <input type="hidden" name="seguimiento" value="vencido" />}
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
          <p className="mb-1 text-xs text-slate-500">
            {leads.length} {leads.length === 1 ? "interesado" : "interesados"} · primero los urgentes
          </p>

          {leads.length === 0 ? (
            <Vacio
              titulo={q || estado || prioridad || agenteId || vencidos ? "Nada coincide con la búsqueda." : "Aún no hay interesados."}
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
