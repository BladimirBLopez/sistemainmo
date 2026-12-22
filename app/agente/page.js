import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LuCalendarClock, LuHouse, LuShoppingBag, LuTarget } from "react-icons/lu";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { dinero } from "@/lib/formato";
import { cambio, resumenPeriodo, agendaDelMes, interesadosRecientes, masVistos } from "@/lib/panel/inicio";
import { Encabezado, Indicadores } from "@/components/ui";
import MiniAgenda from "@/components/panel/inicio/MiniAgenda";
import { InteresadosRecientes, MasVistos } from "@/components/panel/inicio/Listas";

export const dynamic = "force-dynamic";

const VS = "vs el mes pasado";

export default async function PanelAgentePage() {
  const store = await cookies();
  const sesion = await obtenerAgenteDeCookies(store);
  if (!sesion) redirect("/acceso");

  const [[agente], [conteos], resumen, agenda, recientes, vistos] = await Promise.all([
    sql`
      SELECT nombre_completo
      FROM public.agentes
      WHERE id = ${sesion.id} AND estado = 'activo'
      LIMIT 1
    `,
    sql`
      SELECT
        (SELECT COUNT(*)::int FROM public.agente_propiedades
         WHERE agente_id = ${sesion.id}) AS propiedades,
        (SELECT COUNT(*)::int
         FROM public.lead_actividades la
         JOIN public.leads l ON l.id = la.lead_id
         WHERE l.agente_id = ${sesion.id}
           AND la.tipo = 'visita'
           AND la.estado = 'pendiente'
           AND la.programado_en >= NOW()) AS visitas_pendientes
    `,
    resumenPeriodo("mes", sesion.id),
    agendaDelMes(sesion.id, { limite: 5, atrasadas: true }),
    interesadosRecientes(sesion.id, 5),
    masVistos(sesion.id, 4)
  ]);

  if (!agente) redirect("/acceso");

  const nombre = agente.nombre_completo.split(" ")[0];
  const nuevos = resumen.interesados.actual;
  const ventas = resumen.ventas;
  const nVentas = ventas.reduce((a, v) => a + v.n_actual, 0);
  const nVentasAntes = ventas.reduce((a, v) => a + v.n_anterior, 0);
  const visitas = conteos.visitas_pendientes;

  return (
    <div className="animate-entrada mx-auto max-w-5xl space-y-5">
      <Encabezado
        titulo={`Hola, ${nombre}`}
        descripcion={`${nuevos} ${nuevos === 1 ? "interesado nuevo" : "interesados nuevos"} este mes y ${visitas} ${visitas === 1 ? "visita por hacer" : "visitas por hacer"}.`}
      />

      <Indicadores items={[
        {
          icono: LuTarget, titulo: "Interesados nuevos", valor: nuevos, tono: "ok",
          tendencia: { valor: cambio(nuevos, resumen.interesados.anterior), texto: VS },
          detalle: cambio(nuevos, resumen.interesados.anterior) == null ? "Llegaron este mes" : null,
          href: "/agente/leads"
        },
        {
          icono: LuCalendarClock, titulo: "Visitas por hacer", valor: visitas,
          tono: visitas ? "alerta" : "neutro", detalle: "Desde hoy", href: "/agente/visitas"
        },
        {
          icono: LuShoppingBag, titulo: "Ventas del mes", valor: nVentas,
          detalle: ventas.some(v => Number(v.actual) > 0)
            ? ventas.filter(v => Number(v.actual) > 0).map(v => dinero(v.actual, v.moneda)).join(" + ") : "Cerradas por ti",
          tendencia: { valor: cambio(nVentas, nVentasAntes), texto: VS }, href: "/agente/comisiones"
        },
        {
          icono: LuHouse, titulo: "Inmuebles", valor: conteos.propiedades, detalle: "Asignados a ti",
          href: "/agente/propiedades"
        }
      ]} />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <MiniAgenda dias={agenda.dias} proximas={agenda.proximas}
          rutaLead="/agente/leads" rutaAgenda="/agente/visitas" />
        <InteresadosRecientes filas={recientes} ruta="/agente/leads" />
      </div>

      <MasVistos filas={vistos} ruta="/agente/propiedades" rutaTodos="/agente/propiedades" />
    </div>
  );
}
