import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import FichaLead from "@/components/leads/FichaLead";

export const dynamic = "force-dynamic";

export default async function FichaLeadAdmin({ params }) {
  const store = await cookies();

  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) {
    redirect("/admin/login");
  }

  const { id } = await params;

  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [lead] = await sql`
    SELECT
      l.*,
      a.nombre_completo AS agente_nombre,
      c.nombre_completo AS cliente_nombre,
      p.titulo AS propiedad_titulo
    FROM public.leads l
    LEFT JOIN public.agentes a ON a.id = l.agente_id
    LEFT JOIN public.clientes c ON c.id = l.cliente_id
    LEFT JOIN public.propiedades p ON p.id = l.propiedad_id
    WHERE l.id = ${id}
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
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-7xl space-y-5">
        <Link href="/admin/leads" className="text-sm font-semibold text-brand-600">
          ← Volver a Leads
        </Link>

        <FichaLead
          lead={lead}
          actividades={actividadesUI}
          modo="admin"
          clienteId={lead.cliente_id ? String(lead.cliente_id) : null}
          propiedadId={lead.propiedad_id ? String(lead.propiedad_id) : null}
        />
      </div>
    </PanelShell>
  );
}
