import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { liberarReservasVencidas } from "@/lib/liberar-reservas";
import PanelShell from "@/components/admin/PanelShell";
import FormularioVenta from "@/components/admin/FormularioVenta";

export const dynamic = "force-dynamic";

export default async function VenderPage() {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
  let reservas = [];
  let propiedades = [];
  let clientes = [];
  let agentes = [];
  let fallo = false;

  try {
    await liberarReservasVencidas();
    [reservas, propiedades, clientes, agentes] = await Promise.all([
      sql`
        SELECT r.id::text AS id, r.propiedad_id::text AS propiedad_id,
               r.cliente_id::text AS cliente_id, r.agente_id::text AS agente_id,
               r.anticipo::text AS anticipo, r.fecha_reserva::text AS fecha_reserva,
               p.titulo, p.precio::text AS precio, p.moneda,
               c.nombre_completo AS cliente
        FROM public.reservas r
        JOIN public.propiedades p ON p.id = r.propiedad_id
        JOIN public.clientes c ON c.id = r.cliente_id
        WHERE r.estado = 'activa' AND p.tipo_operacion = 'venta'
        ORDER BY r.creado_en DESC
        LIMIT 200`,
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
          <h2 className="text-2xl font-bold text-slate-900">Registrar venta</h2>
          <p className="mt-2 text-sm text-slate-500">
            Elige una reserva activa o una propiedad disponible. Revisa el plan de cobro antes de guardar.
          </p>
        </div>

        {fallo ? (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudieron cargar los datos del formulario.
          </p>
        ) : (
          <FormularioVenta
            reservas={reservas}
            propiedades={propiedades}
            clientes={clientes}
            agentes={agentes}
            hoy={hoy}
          />
        )}
      </div>
    </PanelShell>
  );
}
