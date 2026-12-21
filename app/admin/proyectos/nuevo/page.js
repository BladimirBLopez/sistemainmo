import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioProyecto from "@/components/admin/FormularioProyecto";

export const dynamic = "force-dynamic";

export default async function NuevoProyectoPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Encabezado titulo="Nuevo proyecto" volver={{ href: "/admin/proyectos", texto: "Proyectos" }} />
        <FormularioProyecto />
      </div>
    </PanelShell>
  );
}
