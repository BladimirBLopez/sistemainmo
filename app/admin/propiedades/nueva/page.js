import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { sql } from "@/lib/db";
import FormularioPropiedad from "@/components/admin/FormularioPropiedad";

export const dynamic = "force-dynamic";

export default async function NuevaPropiedadPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!(await verificarSesion(token))) {
    redirect("/admin/login");
  }

  const proyectos = (await sql`SELECT id, nombre FROM public.proyectos ORDER BY nombre`)
    .map(p => ({ id: String(p.id), nombre: p.nombre }));

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-4">
        <Link
          href="/admin/propiedades"
          className="inline-flex items-center gap-2 text-sm font-medium text-brand-600"
        >
          <FiArrowLeft /> Volver a propiedades
        </Link>

        <FormularioPropiedad proyectos={proyectos} />
      </div>
    </PanelShell>
  );
}
