import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import FormularioInversionista from "@/components/admin/FormularioInversionista";

export const dynamic = "force-dynamic";

export default async function NuevoInversionistaPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/admin/login");

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Link href="/admin/inversionistas" className="text-sm font-semibold text-brand-600">← Volver a inversionistas</Link>
          <h2 className="mt-4 text-2xl font-black text-slate-900">Nuevo inversionista</h2>
        </div>
        <FormularioInversionista />
      </div>
    </PanelShell>
  );
}
