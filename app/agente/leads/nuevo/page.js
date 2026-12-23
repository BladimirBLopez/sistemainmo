import { Encabezado } from "@/components/ui";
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
    <>
      <div className="mx-auto max-w-5xl space-y-5">
        <Encabezado
          titulo="Nuevo interesado"
          descripcion="Registra a una persona que busca un inmueble."
          volver={{ href: "/agente/leads", texto: "Mis interesados" }}
        />
        <FormularioLead modo="agente" />
      </div>
    </>
  );
}
