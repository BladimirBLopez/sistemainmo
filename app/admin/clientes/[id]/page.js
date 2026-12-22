import { notFound } from "next/navigation";
import PanelShell from "@/components/admin/PanelShell";
import FichaContacto from "@/components/contactos/FichaContacto";
import EstadoCuentaCliente from "@/components/admin/EstadoCuentaCliente";
import { obtenerContacto } from "@/lib/contactos";

export const dynamic = "force-dynamic";

// El middleware ya exige un administrador en /admin.
export default async function ContactoPage({ params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const contacto = await obtenerContacto(id);
  if (!contacto) notFound();

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl">
        <FichaContacto c={contacto} base="/admin"
          extra={contacto.etiquetas.includes("cliente") ? <EstadoCuentaCliente clienteId={id} /> : null} />
      </div>
    </PanelShell>
  );
}
