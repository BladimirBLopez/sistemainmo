import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import VistaContactos from "@/components/contactos/VistaContactos";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { listarContactos, resumenContactos } from "@/lib/contactos";

export const dynamic = "force-dynamic";

export const metadata = { title: "Mis contactos | BOLIVIA MARKET" };

// El asesor ve los contactos asignados y los de sus consultas.
export default async function MisContactosPage({ searchParams }) {
  const agente = await obtenerAgenteDeCookies(await cookies());
  if (!agente) redirect("/acceso");

  const p = (await searchParams) ?? {};
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 100) : "";
  const etiqueta = typeof p.etiqueta === "string" ? p.etiqueta : "";
  const alcance = String(agente.id);

  const [contactos, resumen] = await Promise.all([
    listarContactos({ alcance, q, etiqueta }),
    resumenContactos(alcance)
  ]);

  return (
    <main className="p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <VistaContactos base="/agente" contactos={contactos} resumen={resumen} q={q} etiqueta={etiqueta} />
      </div>
    </main>
  );
}
