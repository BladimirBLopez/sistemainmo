import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioCampana from "@/components/admin/FormularioCampana";

export const dynamic = "force-dynamic";

export default async function EditarCampanaPage({ params }) {
  const store = await cookies();

  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const { id } = await params;

  if (!/^[1-9]\d{0,17}$/.test(String(id))) {
    notFound();
  }

  const [campana] = await sql`
    SELECT
      id,
      nombre,
      descripcion,
      objetivo,
      tipo,
      estado,
      presupuesto::text AS presupuesto,
      moneda,
      fecha_inicio::text AS fecha_inicio,
      fecha_fin::text AS fecha_fin
    FROM public.marketing_campanas
    WHERE id = ${id}::bigint
    LIMIT 1
  `;

  if (!campana) notFound();

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Encabezado
          titulo="Editar campaña"
          volver={{ href: `/admin/marketing/${id}`, texto: "Volver a la campaña" }}
        />

        <FormularioCampana
          campana={{
            ...campana,
            id: String(campana.id)
          }}
        />
      </div>
    </PanelShell>
  );
}
