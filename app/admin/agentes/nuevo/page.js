import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioAgente from "@/components/admin/FormularioAgente";

export const dynamic = "force-dynamic";

export default async function NuevoAgentePage() {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Encabezado
          titulo="Nuevo asesor"
          descripcion="Con su Gmail entra solo al espacio del asesor."
          volver={{ href: "/admin/agentes", texto: "Asesores" }}
        />
        <FormularioAgente />
      </div>
    </PanelShell>
  );
}
