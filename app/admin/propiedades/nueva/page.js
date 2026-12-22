import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { Encabezado } from "@/components/ui";
import FormularioPropiedad from "@/components/admin/FormularioPropiedad";

export const dynamic = "force-dynamic";

export default async function NuevaPropiedadPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!(await verificarSesion(token))) {
    redirect("/acceso");
  }

  const proyectos = (await sql`SELECT id, nombre FROM public.proyectos ORDER BY nombre`)
    .map(p => ({ id: String(p.id), nombre: p.nombre }));

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Encabezado titulo="Nuevo inmueble" volver={{ href: "/admin/propiedades", texto: "Inmuebles" }} />

      <FormularioPropiedad proyectos={proyectos} />
    </div>
  );
}
