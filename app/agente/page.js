import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { Encabezado, Indicadores, Seccion, Vacio } from "@/components/ui";
import { fechaHora } from "@/lib/formato";
import { LuCalendarClock, LuHouse, LuTarget, LuUsers } from "react-icons/lu";

export const dynamic = "force-dynamic";

export default async function PanelAgentePage() {
  const store = await cookies();

  const sesion = await obtenerAgenteDeCookies(store);

  if (!sesion) redirect("/acceso");

  const [agente] = await sql`
    SELECT nombre_completo, email
    FROM public.agentes
    WHERE id = ${sesion.id} AND estado = 'activo'
    LIMIT 1
  `;

  if (!agente) redirect("/acceso");

  const [resumen] = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM public.agente_propiedades
       WHERE agente_id = ${sesion.id}) AS propiedades,
      (SELECT COUNT(*)::int FROM public.clientes c
       WHERE public.agente_ve_contacto(${sesion.id}::bigint, c.id)) AS clientes,
      (SELECT COUNT(*)::int FROM public.leads
       WHERE agente_id = ${sesion.id}) AS leads,
      (SELECT COUNT(*)::int FROM public.leads
       WHERE agente_id = ${sesion.id} AND estado = 'nuevo') AS leads_nuevos,
      (SELECT COUNT(*)::int
       FROM public.lead_actividades la
       JOIN public.leads l ON l.id = la.lead_id
       WHERE l.agente_id = ${sesion.id}
         AND la.tipo = 'visita'
         AND la.estado = 'pendiente'
         AND la.programado_en >= NOW()) AS visitas_pendientes
  `;

  // Lo que el asesor tiene que hacer: actividades pendientes
  // de sus interesados, la mas proxima primero.
  const pendientes = await sql`
    SELECT la.id::text AS id, la.lead_id::text AS lead_id, la.tipo, la.titulo,
      la.programado_en, l.nombre_contacto
    FROM public.lead_actividades la
    JOIN public.leads l ON l.id = la.lead_id
    WHERE l.agente_id = ${sesion.id}
      AND la.estado = 'pendiente'
      AND la.programado_en IS NOT NULL
    ORDER BY la.programado_en
    LIMIT 6
  `;

  const nombre = agente.nombre_completo.split(" ")[0];

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-5">
        <Encabezado
          titulo={`Hola, ${nombre}`}
          descripcion={`${resumen.leads_nuevos} ${resumen.leads_nuevos === 1 ? "interesado nuevo" : "interesados nuevos"} y ${resumen.visitas_pendientes} ${resumen.visitas_pendientes === 1 ? "visita por hacer" : "visitas por hacer"}.`}
          accion={{ href: "/agente/leads/nuevo", texto: "Interesado" }}
        />

        <Indicadores items={[
          { icono: LuTarget, titulo: "Interesados", valor: resumen.leads, detalle: `${resumen.leads_nuevos} nuevos`, tono: resumen.leads_nuevos ? "ok" : "marca", href: "/agente/leads" },
          { icono: LuCalendarClock, titulo: "Visitas por hacer", valor: resumen.visitas_pendientes, tono: resumen.visitas_pendientes ? "alerta" : "neutro", href: "/agente/visitas" },
          { icono: LuHouse, titulo: "Inmuebles", valor: resumen.propiedades, detalle: "Asignados", href: "/agente/propiedades" },
          { icono: LuUsers, titulo: "Contactos", valor: resumen.clientes, detalle: "Tus personas", href: "/agente/clientes" }
        ]} />

        <Seccion
          titulo="Próximas actividades"
          extra={<Link href="/agente/visitas" className="font-medium text-brand-700 hover:underline">Ver agenda</Link>}
        >
          {pendientes.length === 0 ? (
            <Vacio
              titulo="No tienes actividades programadas."
              texto="Agenda una llamada o visita desde la ficha de un interesado."
            />
          ) : (
            <ul className="-my-1 divide-y divide-slate-100">
              {pendientes.map(a => {
                const vencida = new Date(a.programado_en) < new Date();
                return (
                  <li key={a.id}>
                    <Link href={`/agente/leads/${a.lead_id}`}
                      className="flex items-center justify-between gap-3 py-3 hover:bg-brand-50/40">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-brand-950">{a.titulo}</span>
                        <span className="block truncate text-xs text-slate-500">{a.nombre_contacto}</span>
                      </span>
                      <span className={`num shrink-0 text-xs font-semibold ${vencida ? "text-red-700" : "text-slate-600"}`}>
                        {vencida ? "Atrasada · " : ""}{fechaHora(a.programado_en)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Seccion>
      </div>
    </>
  );
}
