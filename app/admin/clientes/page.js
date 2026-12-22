import PanelShell from "@/components/admin/PanelShell";
import VistaContactos from "@/components/contactos/VistaContactos";
import { listarContactos, resumenContactos } from "@/lib/contactos";

export const dynamic = "force-dynamic";

export const metadata = { title: "Contactos | BOLIVIA MARKET" };

// El middleware ya exige un administrador en /admin.
export default async function ContactosPage({ searchParams }) {
  const p = (await searchParams) ?? {};
  const q = typeof p.q === "string" ? p.q.trim().slice(0, 100) : "";
  const etiqueta = typeof p.etiqueta === "string" ? p.etiqueta : "";

  const [contactos, resumen] = await Promise.all([
    listarContactos({ q, etiqueta }),
    resumenContactos()
  ]);

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl">
        <VistaContactos base="/admin" contactos={contactos} resumen={resumen} q={q} etiqueta={etiqueta} puedeCrear />
      </div>
    </PanelShell>
  );
}
