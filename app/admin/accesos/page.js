import PanelShell from "@/components/admin/PanelShell";
import PanelAccesos from "@/components/admin/PanelAccesos";
import { sqlAuth as sql } from "@/lib/db";
import { listarSolicitudes } from "@/lib/solicitudes";

export const dynamic = "force-dynamic";

// El middleware ya exige un administrador en /admin.
export default async function AccesosPage() {
  const [filas, solicitudes] = await Promise.all([
    sql`
      SELECT 'agente' AS tipo, p.id::text AS id, p.nombre_completo AS nombre,
             p.email, p.telefono, p.estado, u.ultimo_acceso_en, p.usuario_id IS NOT NULL AS vinculado
      FROM public.agentes p LEFT JOIN public.usuarios u ON u.id = p.usuario_id
      UNION ALL
      SELECT 'cliente', p.id::text, p.nombre_completo,
             p.email, p.telefono, p.estado, u.ultimo_acceso_en, p.usuario_id IS NOT NULL
      FROM public.clientes p LEFT JOIN public.usuarios u ON u.id = p.usuario_id
      UNION ALL
      SELECT 'inversionista', p.id::text, p.nombre,
             p.email, p.telefono, p.estado, u.ultimo_acceso_en, p.usuario_id IS NOT NULL
      FROM public.inversionistas p LEFT JOIN public.usuarios u ON u.id = p.usuario_id
      ORDER BY 1, 3
      LIMIT 1000
    `,
    listarSolicitudes()
  ]);

  const personas = filas.map(f => ({
    tipo: f.tipo,
    id: f.id,
    nombre: f.nombre,
    email: f.email || "",
    telefono: f.telefono || "",
    activo: f.estado === "activo",
    vinculado: f.vinculado === true,
    ultimoAcceso: f.ultimo_acceso_en ? new Date(f.ultimo_acceso_en).toISOString() : null
  }));

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="card">
          <h2 className="page-title">Accesos</h2>
          <p className="mt-2 text-sm text-slate-500">
            Cada persona entra con la cuenta de Google del correo que tiene en su
            ficha: el acceso se activa solo en su primer ingreso. Aquí ves quién ya
            entró y puedes avisarle por WhatsApp.
          </p>
        </section>

        <PanelAccesos personas={personas} solicitudes={solicitudes} />
      </div>
    </PanelShell>
  );
}
