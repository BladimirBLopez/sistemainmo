import PanelShell from "@/components/admin/PanelShell";
import PanelAccesos from "@/components/admin/PanelAccesos";
import { adminCentralHabilitado } from "@/lib/activacion-usuario";
import { sqlAuth as sql } from "@/lib/db";

export const dynamic = "force-dynamic";

// El middleware ya exige un administrador en /admin.
export default async function AccesosPage() {
  const filas = await sql`
    SELECT 'agente' AS tipo, p.id::text AS id, p.nombre_completo AS nombre,
           p.email, p.telefono, p.estado,
           p.usuario_id IS NOT NULL AS vinculado,
           i.id::text AS invitacion_id, i.expira_en
    FROM public.agentes p
    LEFT JOIN LATERAL (
      SELECT id, expira_en FROM public.invitaciones
      WHERE agente_id = p.id AND utilizada_en IS NULL
        AND revocada_en IS NULL AND expira_en > now()
      ORDER BY id DESC LIMIT 1
    ) i ON true

    UNION ALL

    SELECT 'cliente', p.id::text, p.nombre_completo,
           p.email, p.telefono, p.estado,
           p.usuario_id IS NOT NULL,
           i.id::text, i.expira_en
    FROM public.clientes p
    LEFT JOIN LATERAL (
      SELECT id, expira_en FROM public.invitaciones
      WHERE cliente_id = p.id AND utilizada_en IS NULL
        AND revocada_en IS NULL AND expira_en > now()
      ORDER BY id DESC LIMIT 1
    ) i ON true

    UNION ALL

    SELECT 'inversionista', p.id::text, p.nombre,
           p.email, p.telefono, p.estado,
           p.usuario_id IS NOT NULL,
           i.id::text, i.expira_en
    FROM public.inversionistas p
    LEFT JOIN LATERAL (
      SELECT id, expira_en FROM public.invitaciones
      WHERE inversionista_id = p.id AND utilizada_en IS NULL
        AND revocada_en IS NULL AND expira_en > now()
      ORDER BY id DESC LIMIT 1
    ) i ON true

    ORDER BY 1, 3
    LIMIT 1000
  `;

  const personas = filas.map(f => ({
    tipo: f.tipo,
    id: f.id,
    nombre: f.nombre,
    email: f.email || "",
    telefono: f.telefono || "",
    activo: f.estado === "activo",
    vinculado: f.vinculado === true,
    invitacionId: f.invitacion_id,
    vence: f.expira_en ? new Date(f.expira_en).toISOString() : null
  }));

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="card">
          <h2 className="page-title">Accesos</h2>
          <p className="mt-2 text-sm text-slate-500">
            Invita a agentes, clientes e inversionistas a entrar con su
            cuenta de Google. Cada invitación vale 24 horas y solo funciona
            con el correo registrado en su ficha.
          </p>
        </section>

        {!adminCentralHabilitado() && (
          <p className="alert alert-warn">
            El acceso central del administrador está apagado. Puedes ver la
            lista, pero para invitar debes entrar por &quot;Mi acceso&quot; con
            tu huella o llave de seguridad.
          </p>
        )}

        <PanelAccesos personas={personas} />
      </div>
    </PanelShell>
  );
}
