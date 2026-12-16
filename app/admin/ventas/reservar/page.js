import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import FormularioReserva from "@/components/admin/FormularioReserva";

export const dynamic = "force-dynamic";

export default async function ReservarPage() {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  let propiedades = [];
  let clientes = [];
  let agentes = [];
  let fallo = false;

  try {
    [propiedades, clientes, agentes] = await Promise.all([
      sql`
        SELECT id::text AS id, titulo, precio::text AS precio, moneda
        FROM public.propiedades
        WHERE estado_comercial = 'disponible' AND tipo_operacion = 'venta'
        ORDER BY titulo
        LIMIT 500`,
      sql`
        SELECT id::text AS id, nombre_completo
        FROM public.clientes
        ORDER BY nombre_completo
        LIMIT 500`,
      sql`
        SELECT id::text AS id, nombre_completo
        FROM public.agentes
        WHERE estado = 'activo'
        ORDER BY nombre_completo
        LIMIT 300`
    ]);
  } catch {
    fallo = true;
  }

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Reservar propiedad</h2>
          <p className="mt-2 text-sm text-slate-500">
            Registra el anticipo y la fecha de vencimiento. La propiedad queda reservada.
          </p>
        </div>

        {fallo ? (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudieron cargar los datos del formulario.
          </p>
        ) : (
          <FormularioReserva
            propiedades={propiedades}
            clientes={clientes}
            agentes={agentes}
          />
        )}
      </div>
    </PanelShell>
  );
}
