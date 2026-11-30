import Link from "next/link";
import { sql } from "@/lib/db";

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");
const colores = {
  activa: "bg-blue-50 text-blue-700",
  completada: "bg-emerald-50 text-emerald-700",
  anulada: "bg-red-50 text-red-700"
};

export default async function EstadoCuentaCliente({ clienteId }) {
  let ventas = [];
  let reservas = [];
  let fallo = false;

  try {
    [ventas, reservas] = await Promise.all([
      sql`
        SELECT v.id::text AS id, p.titulo, v.moneda, v.estado,
               v.precio_total::text AS precio,
               COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                 WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0)::text AS pagado,
               (SELECT COUNT(*) FROM public.cuotas cu
                 WHERE cu.venta_id = v.id
                   AND cu.vence_en < (NOW() AT TIME ZONE 'America/La_Paz')::date
                   AND cu.monto > COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                     WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0))::int AS vencidas
        FROM public.ventas v
        JOIN public.propiedades p ON p.id = v.propiedad_id
        WHERE v.cliente_id = ${clienteId}::bigint
        ORDER BY v.creado_en DESC
        LIMIT 50`,
      sql`
        SELECT r.id::text AS id, p.titulo, r.anticipo::text AS anticipo,
               r.moneda, r.vence_en::text AS vence_en
        FROM public.reservas r
        JOIN public.propiedades p ON p.id = r.propiedad_id
        WHERE r.cliente_id = ${clienteId}::bigint AND r.estado = 'activa'
        ORDER BY r.vence_en
        LIMIT 20`
    ]);
  } catch {
    fallo = true;
  }

  const totales = {};
  for (const v of ventas) {
    if (v.estado === "anulada") continue;
    const t = (totales[v.moneda] ||= { precio: 0, pagado: 0, vencidas: 0 });
    t.precio += Number(v.precio);
    t.pagado += Number(v.pagado);
    t.vencidas += v.vencidas;
  }
  const monedas = Object.keys(totales);

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-bold text-slate-900">Estado de cuenta</h3>

      {fallo && <p className="text-sm text-red-700">No se pudo cargar el estado de cuenta.</p>}
      {!fallo && ventas.length === 0 && reservas.length === 0 && (
        <p className="text-sm text-slate-500">Sin movimientos.</p>
      )}

      {monedas.map(m => {
        const t = totales[m];
        return (
          <dl key={m} className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <div>
              <dt className="text-slate-500">Comprado</dt>
              <dd className="font-semibold text-slate-900">{dinero(t.precio, m)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Pagado</dt>
              <dd className="font-semibold text-slate-900">{dinero(t.pagado, m)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Saldo</dt>
              <dd className="font-semibold text-slate-900">{dinero(t.precio - t.pagado, m)}</dd>
            </div>
            {t.vencidas > 0 && (
              <p className="col-span-3 text-xs font-semibold text-red-700">
                {t.vencidas} cuota(s) vencida(s)
              </p>
            )}
          </dl>
        );
      })}

      {ventas.length > 0 && (
        <div className="space-y-2 text-sm">
          {ventas.map(v => (
            <Link key={v.id} href={`/admin/ventas/${v.id}`}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <span className="font-medium text-slate-900">{v.titulo}</span>
              <span className="flex items-center gap-2">
                <span className="text-slate-600">
                  {dinero(v.pagado, v.moneda)} / {dinero(v.precio, v.moneda)}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${colores[v.estado] || ""}`}>
                  {v.estado}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}

      {reservas.length > 0 && (
        <div className="mt-4 space-y-2 text-sm">
          <p className="font-semibold text-slate-900">Reservas activas</p>
          {reservas.map(r => (
            <div key={r.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
              <span>{r.titulo}</span>
              <span className="text-slate-600">
                Anticipo {dinero(r.anticipo, r.moneda)} · vence {fecha(r.vence_en)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
