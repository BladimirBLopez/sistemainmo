import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import FichaLead from "@/components/leads/FichaLead";

export const dynamic = "force-dynamic";

export default async function FichaLeadAgente({ params }) {
  const store = await cookies();

  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect(destinoAccesoComercial(store, "agente"));

  const { id } = await params;

  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [lead] = await sql`
    SELECT
      l.*,
      c.nombre_completo AS cliente_nombre,
      c.id AS cliente_visible_id,
      p.titulo AS propiedad_titulo,
      p.id AS propiedad_visible_id
    FROM public.leads l
    LEFT JOIN public.clientes c
      ON c.id = l.cliente_id
      AND EXISTS (
        SELECT 1 FROM public.agente_clientes ac
        WHERE ac.agente_id = ${agente.id}
          AND ac.cliente_id = c.id
      )
    LEFT JOIN public.propiedades p
      ON p.id = l.propiedad_id
      AND EXISTS (
        SELECT 1 FROM public.agente_propiedades ap
        WHERE ap.agente_id = ${agente.id}
          AND ap.propiedad_id = p.id
      )
    WHERE l.id = ${id}
      AND l.agente_id = ${agente.id}
    LIMIT 1
  `;

  if (!lead) notFound();

  const actividades = await sql`
    SELECT
      la.*,
      a.nombre_completo AS agente_nombre
    FROM public.lead_actividades la
    LEFT JOIN public.agentes a
      ON a.id = la.creado_por_agente_id
    WHERE la.lead_id = ${id}
    ORDER BY la.creado_en DESC
    LIMIT 100
  `;

  const actividadesUI = actividades.map(a => ({
    ...a,
    id: String(a.id),
    lead_id: String(a.lead_id)
  }));

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <Link href="/agente/leads" className="text-sm font-semibold text-brand-600">
          ← Volver a mis Leads
        </Link>

        <FichaLead
          lead={lead}
          actividades={actividadesUI}
          modo="agente"
          clienteId={lead.cliente_visible_id ? String(lead.cliente_visible_id) : null}
          propiedadId={lead.propiedad_visible_id ? String(lead.propiedad_visible_id) : null}
        />
      </div>
    </main>
  );
}
