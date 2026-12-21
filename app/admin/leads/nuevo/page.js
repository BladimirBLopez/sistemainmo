import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioLead from "@/components/leads/FormularioLead";

export const dynamic = "force-dynamic";

export default async function NuevoLeadPage() {
  const store = await cookies();

  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const agentes = await sql`
    SELECT id, nombre_completo
    FROM public.agentes
    WHERE estado = 'activo'
    ORDER BY nombre_completo
  `;

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-4xl space-y-5">
        <Encabezado
          titulo="Nuevo interesado"
          descripcion="Si no eliges asesor, se asigna solo por turno."
          volver={{ href: "/admin/leads", texto: "Interesados" }}
        />
        <FormularioLead modo="admin" agentes={agentes} />
      </div>
    </PanelShell>
  );
}
