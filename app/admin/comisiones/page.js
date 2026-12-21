import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { dinero, fecha } from "@/lib/formato";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Indicadores, Vacio } from "@/components/ui";

export const dynamic = "force-dynamic";

// Comision de cada asesor: precio de sus ventas vigentes
// (activas y completadas) por el porcentaje pactado.
export default async function ComisionesPage() {
  const store = await cookies();
  if (!(await verificarSesion(store.get(COOKIE_NAME)?.value))) redirect("/acceso");

  const ventas = await sql`
    SELECT v.id::text AS id, v.fecha_venta::text AS fecha, v.moneda,
      v.precio_total::text AS precio,
      COALESCE(v.comision_porcentaje, 0)::text AS porcentaje,
      ROUND(v.precio_total * COALESCE(v.comision_porcentaje, 0) / 100, 2)::text AS comision,
      a.id::text AS agente_id, a.nombre_completo AS asesor,
      p.titulo AS propiedad
    FROM public.ventas v
    JOIN public.agentes a ON a.id = v.agente_id
    JOIN public.propiedades p ON p.id = v.propiedad_id
    WHERE v.estado IN ('activa', 'completada')
    ORDER BY a.nombre_completo, v.fecha_venta DESC
  `;

  const asesores = new Map();
  const totales = { BOB: 0, USD: 0 };

  for (const v of ventas) {
    if (!asesores.has(v.agente_id)) {
      asesores.set(v.agente_id, { nombre: v.asesor, ventas: [], BOB: 0, USD: 0 });
    }
    const a = asesores.get(v.agente_id);
    a.ventas.push(v);
    a[v.moneda] += Number(v.comision);
    totales[v.moneda] += Number(v.comision);
  }

  const montos = obj => ["USD", "BOB"]
    .filter(m => obj[m] > 0)
    .map(m => dinero(obj[m], m))
    .join(" + ") || dinero(0, "USD");

  return (
    <PanelShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <Encabezado
          titulo="Comisiones"
          descripcion="Lo que gana cada asesor por sus ventas vigentes."
        />

        <Indicadores items={[
          { titulo: "Comisiones", valor: montos(totales), tono: "ok" },
          { titulo: "Ventas con asesor", valor: ventas.length }
        ]} />

        {asesores.size === 0 ? (
          <Vacio
            titulo="Aún no hay comisiones."
            texto="Aparecen cuando registras una venta con asesor y porcentaje."
          />
        ) : (
          [...asesores.entries()].map(([id, a]) => (
            <details key={id} className="card group !p-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{a.nombre}</p>
                  <p className="text-xs text-slate-500">
                    {a.ventas.length} {a.ventas.length === 1 ? "venta" : "ventas"}
                  </p>
                </div>
                <p className="num shrink-0 text-right text-sm font-bold text-emerald-700">{montos(a)}</p>
              </summary>
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {a.ventas.map(v => (
                  <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <Link href={`/admin/ventas/${v.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                        {v.propiedad}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {fecha(v.fecha)} · {dinero(v.precio, v.moneda)} · {Number(v.porcentaje)}%
                      </p>
                    </div>
                    <span className="num shrink-0 font-semibold text-emerald-700">{dinero(v.comision, v.moneda)}</span>
                  </li>
                ))}
              </ul>
            </details>
          ))
        )}
      </div>
    </PanelShell>
  );
}
