import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioInversionista from "@/components/admin/FormularioInversionista";

export const dynamic = "force-dynamic";

export default async function NuevoInversionistaPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <Encabezado titulo="Nuevo inversionista" volver={{ href: "/admin/inversionistas", texto: "Inversionistas" }} />
        <FormularioInversionista />
      </div>
    </PanelShell>
  );
}
