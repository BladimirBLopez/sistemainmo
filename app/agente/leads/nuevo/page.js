
import { Volver } from "@/components/ui";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import FormularioLead from "@/components/leads/FormularioLead";

export const dynamic = "force-dynamic";

export default async function NuevoLeadAgente() {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect("/acceso");

  return (
    <main className="p-4 md:p-8">
      <div className="mx-auto max-w-4xl space-y-5">
        <Volver href="/agente/leads" texto="Mis interesados" />
        <div>
          <h1 className="page-title">Captar prospecto</h1>
          <p className="mt-2 text-sm text-slate-500">
            Registra una nueva oportunidad comercial en tu cartera.
          </p>
        </div>
        <FormularioLead modo="agente" />
      </div>
    </main>
  );
}
