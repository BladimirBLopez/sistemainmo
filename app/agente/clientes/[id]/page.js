import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import FichaContacto from "@/components/contactos/FichaContacto";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { obtenerContacto } from "@/lib/contactos";

export const dynamic = "force-dynamic";

export default async function ContactoAgentePage({ params }) {
  const agente = await obtenerAgenteDeCookies(await cookies());
  if (!agente) redirect("/acceso");

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const contacto = await obtenerContacto(id, String(agente.id));
  if (!contacto) notFound();

  return (
    <main className="p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <FichaContacto c={contacto} base="/agente" />
      </div>
    </main>
  );
}
