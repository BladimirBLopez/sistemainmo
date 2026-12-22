import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import { cargarPropiedadParaEditar } from "@/lib/propiedad-edicion";
import { Encabezado } from "@/components/ui";
import FormularioPropiedad from "@/components/admin/FormularioPropiedad";
import FotosPorAmbiente from "@/components/admin/FotosPorAmbiente";

export const dynamic = "force-dynamic";

export default async function EditarPropiedadAgente({ params }) {
  const agente = await obtenerAgenteDeCookies(await cookies());
  if (!agente) redirect("/acceso");

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const datos = await cargarPropiedadParaEditar(id, agente.id);
  if (!datos) notFound();

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-4">
        <Encabezado titulo="Editar inmueble" volver={{ href: `/agente/propiedades/${id}`, texto: "Volver a la ficha" }} />

        <FormularioPropiedad propiedad={datos.propiedad} modo="agente" />

        <section className="card">
          <FotosPorAmbiente propiedadId={id} fotos={datos.fotos} tipo={datos.propiedad.tipo} modo="agente" />
        </section>
      </div>
    </>
  );
}
