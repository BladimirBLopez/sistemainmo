import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Indicadores, Vacio } from "@/components/ui";
import ListaComisiones from "@/components/comisiones/ListaComisiones";
import { listarComisiones, totalesComision } from "@/lib/comisiones";
import { dinero } from "@/lib/formato";

export const dynamic = "force-dynamic";

const montos = t => ["USD", "BOB"].filter(m => t[m] > 0).map(m => dinero(t[m], m)).join(" + ") || dinero(0, "USD");

// El middleware ya exige un administrador en /admin.
export default async function ComisionesPage() {
  const ventas = await listarComisiones();
  const totales = totalesComision(ventas);

  const asesores = new Map();
  for (const v of ventas) {
    if (!asesores.has(v.agente_id)) asesores.set(v.agente_id, { nombre: v.asesor, ventas: [] });
    asesores.get(v.agente_id).ventas.push(v);
  }

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Encabezado
          titulo="Comisiones"
          descripcion="Lo que gana cada asesor por sus ventas. Marca cada comisión al pagarla: el asesor lo ve en su espacio."
        />

        <Indicadores items={[
          { titulo: "Por pagar", valor: montos(totales.pendiente), tono: "alerta" },
          { titulo: "Pagado", valor: montos(totales.pagado), tono: "ok" }
        ]} />

        {asesores.size === 0 ? (
          <Vacio
            titulo="Aún no hay comisiones."
            texto="Aparecen cuando registras una venta con asesor y porcentaje de comisión."
          />
        ) : (
          [...asesores.entries()].map(([id, a]) => {
            const t = totalesComision(a.ventas);
            const pendiente = t.pendiente.USD + t.pendiente.BOB > 0;
            return (
              <details key={id} className="card group !p-0" open={pendiente}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{a.nombre}</p>
                    <p className="text-xs text-slate-500">
                      {a.ventas.length} {a.ventas.length === 1 ? "venta" : "ventas"}
                    </p>
                  </div>
                  <p className="num shrink-0 text-right text-sm">
                    {pendiente
                      ? <><span className="font-semibold text-amber-700">{montos(t.pendiente)}</span> <span className="text-slate-500">por pagar</span></>
                      : <span className="text-emerald-700">Todo pagado</span>}
                  </p>
                </summary>
                <div className="border-t border-[#eef1f5] px-4">
                  <ListaComisiones filas={a.ventas} admin />
                </div>
              </details>
            );
          })
        )}
      </div>
    </PanelShell>
  );
}
