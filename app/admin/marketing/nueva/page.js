import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioCampana from "@/components/admin/FormularioCampana";

export const dynamic = "force-dynamic";

export default async function NuevaCampanaPage() {
  const store = await cookies();

  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Encabezado
          titulo="Nueva campaña"
          descripcion="Una campaña comercial o publicitaria."
          volver={{ href: "/admin/marketing", texto: "Marketing" }}
        />

        <FormularioCampana />
      </div>
    </PanelShell>
  );
}
