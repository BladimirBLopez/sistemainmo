import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado } from "@/components/ui";
import FormularioCliente from "@/components/admin/FormularioCliente";

export const dynamic = "force-dynamic";

export default async function NuevoClientePage() {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Encabezado
          titulo="Nuevo contacto"
          descripcion="Si escribe su Gmail, al comprar podrá ver sus pagos en Mi portal."
          volver={{ href: "/admin/clientes", texto: "Contactos" }}
        />

        <FormularioCliente />
      </div>
    </PanelShell>
  );
}
