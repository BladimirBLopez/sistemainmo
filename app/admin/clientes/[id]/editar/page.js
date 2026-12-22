import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import FormularioCliente from "@/components/admin/FormularioCliente";
import { Volver } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function EditarClientePage({ params }) {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const { id } = await params;

  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [cliente] = await sql`
    SELECT id, nombre_completo, telefono, telefono_secundario, email, tipo_documento, numero_documento, departamento, ciudad, zona, direccion, notas, estado, creado_en, actualizado_en
    FROM public.clientes
    WHERE id = ${id}
    LIMIT 1
  `;

  if (!cliente) notFound();

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Volver href={`/admin/clientes/${id}`} texto="Volver a la ficha" />
        <h1 className="page-title">Editar contacto</h1>
        <FormularioCliente cliente={cliente} />
      </div>
    </PanelShell>
  );
}
