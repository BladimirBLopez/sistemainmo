import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { cargarPropiedadParaEditar } from "@/lib/propiedad-edicion";
import PanelShell from "@/components/admin/PanelShell";
import { Volver } from "@/components/ui";
import FormularioPropiedad from "@/components/admin/FormularioPropiedad";
import FotosPorAmbiente from "@/components/admin/FotosPorAmbiente";

export const dynamic = "force-dynamic";

export default async function EditarPropiedadPage({ params }) {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [datos, proyectos] = await Promise.all([
    cargarPropiedadParaEditar(id),
    sql`SELECT id, nombre FROM public.proyectos ORDER BY nombre`
  ]);

  if (!datos) notFound();

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-4">
        <Volver href={`/admin/propiedades?ficha=${id}`} texto="Volver a la ficha" />

        <FormularioPropiedad
          propiedad={datos.propiedad}
          proyectos={proyectos.map(p => ({ id: String(p.id), nombre: p.nombre }))}
        />

        <section className="card">
          <FotosPorAmbiente propiedadId={id} fotos={datos.fotos} tipo={datos.propiedad.tipo} modo="admin" />
        </section>
      </div>
    </PanelShell>
  );
}
