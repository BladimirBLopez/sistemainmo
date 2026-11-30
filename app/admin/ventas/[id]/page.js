import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { RegistrarPago, AnularPago, AnularVenta } from "@/components/admin/AccionesVenta";
import BotonComprobante from "@/components/admin/BotonComprobante";

export const dynamic = "force-dynamic";

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");
const colores = {
  activa: "bg-blue-50 text-blue-700",
  completada: "bg-emerald-50 text-emerald-700",
  anulada: "bg-red-50 text-red-700",
  registrado: "bg-emerald-50 text-emerald-700",
  anulado: "bg-red-50 text-red-700"
};
const modalidades = {
  contado: "Contado",
  cuotas: "Cuotas",
  reserva_anticipo: "Reserva + cuotas",
  credito_bancario: "Crédito bancario"
};
const conceptos = {
  anticipo: "Anticipo", inicial: "Inicial", pago_unico: "Pago único",
  desembolso_banco: "Desembolso del banco", cuota: "Cuota"
};

export default async function DetalleVentaPage({ params }) {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id))) notFound();

  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
  let venta = null;
  let cuotas = [];
  let pagos = [];
  let fallo = false;

  try {
    [[venta], cuotas, pagos] = await Promise.all([
      sql`
        SELECT v.id::text AS id, p.titulo, c.nombre_completo AS cliente,
               a.nombre_completo AS agente, v.modalidad, v.moneda, v.estado,
               v.precio_total::text AS precio, v.fecha_venta::text AS fecha_venta,
               v.comision_porcentaje::text AS comision, v.notas,
               v.motivo_anulacion,
               COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                 WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0)::text AS pagado
        FROM public.ventas v
        JOIN public.propiedades p ON p.id = v.propiedad_id
        JOIN public.clientes c ON c.id = v.cliente_id
        LEFT JOIN public.agentes a ON a.id = v.agente_id
        WHERE v.id = ${id}::bigint`,
      sql`
        SELECT cu.id::text AS id, cu.numero, cu.concepto,
               cu.monto::text AS monto, cu.vence_en::text AS vence_en,
               COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                 WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0)::text AS pagado
        FROM public.cuotas cu
        WHERE cu.venta_id = ${id}::bigint
        ORDER BY cu.numero`,
      sql`
        SELECT pg.id::text AS id, pg.monto::text AS monto, pg.metodo,
               pg.fecha_pago::text AS fecha_pago, pg.estado,
               to_char(pg.creado_en AT TIME ZONE 'America/La_Paz', 'HH24:MI') AS hora,
               pg.notas, pg.motivo_anulacion,
               (SELECT pc.url FROM public.pago_comprobantes pc
                 WHERE pc.pago_id = pg.id) AS comprobante
        FROM public.pagos pg
        WHERE pg.venta_id = ${id}::bigint
        ORDER BY pg.fecha_pago DESC, pg.id DESC`
    ]);
  } catch {
    fallo = true;
  }

  if (!fallo && !venta) notFound();

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-5">
        <Link href="/admin/ventas" className="text-sm font-semibold text-slate-600">
          ← Volver a ventas
        </Link>

        {fallo && (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudo cargar la venta.
          </p>
        )}

        {venta && (
          <>
            <section className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{venta.titulo}</h2>
                  <p className="text-sm text-slate-500">{venta.cliente}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colores[venta.estado] || ""}`}>
                  {venta.estado}
                </span>
              </div>
              <div className="mt-4">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round((Number(venta.pagado) / Number(venta.precio)) * 100))}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{Math.min(100, Math.round((Number(venta.pagado) / Number(venta.precio)) * 100))}% cobrado</p>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                <div>
                  <dt className="text-slate-500">Precio</dt>
                  <dd className="font-medium text-slate-900">{dinero(venta.precio, venta.moneda)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Pagado</dt>
                  <dd className="font-medium text-slate-900">{dinero(venta.pagado, venta.moneda)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Saldo</dt>
                  <dd className="font-medium text-slate-900">
                    {dinero(Number(venta.precio) - Number(venta.pagado), venta.moneda)}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-slate-500">
                {modalidades[venta.modalidad] || venta.modalidad} · Venta del {fecha(venta.fecha_venta)}
                {venta.agente ? ` · Agente: ${venta.agente}` : ""}
                {venta.comision ? ` · Comisión ${venta.comision}%` : ""}
              </p>
              {venta.notas && <p className="mt-2 text-sm text-slate-700">{venta.notas}</p>}
              {venta.estado !== "anulada" && <AnularVenta id={venta.id} />}
              {venta.motivo_anulacion && (
                <p className="mt-2 text-sm text-red-700">Motivo de anulación: {venta.motivo_anulacion}</p>
              )}
            </section>

            <section className="rounded-2xl bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-lg font-bold text-slate-900">Cuotas</h3>
              <div className="space-y-2 text-sm">
                {cuotas.map(q => {
                  const saldo = Number(q.monto) - Number(q.pagado);
                  const vencida = saldo > 0 && q.vence_en < hoy;
                  return (
                    <div key={q.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                      <span>
                        {q.numero}. {conceptos[q.concepto] || q.concepto} · {fecha(q.vence_en)}
                        {saldo <= 0 && (
                          <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">pagada</span>
                        )}
                        {saldo > 0 && !vencida && Number(q.pagado) > 0 && (
                          <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">parcial</span>
                        )}
                        {vencida && (
                          <span className="ml-2 text-xs text-red-700">
                            {Math.round((new Date(hoy) - new Date(q.vence_en)) / 86400000)} d de atraso
                          </span>
                        )}
                        {vencida && (
                          <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                            vencida
                          </span>
                        )}
                      </span>
                      <span className="font-medium text-slate-900">
                        {dinero(q.pagado, venta.moneda)} / {dinero(q.monto, venta.moneda)}
                      </span>
                      {saldo > 0 && venta.estado === "activa" && (
                        <div className="w-full">
                          <RegistrarPago ventaId={venta.id} cuotaId={q.id} saldo={saldo} />
                        </div>
                      )}
                    </div>
                  );
                })}
                {cuotas.length === 0 && <p className="text-slate-500">Sin cuotas.</p>}
              </div>
            </section>

            <section className="rounded-2xl bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-lg font-bold text-slate-900">Pagos</h3>
              <div className="space-y-2 text-sm">
                {pagos.map(g => (
                  <div key={g.id} className="border-b border-slate-100 pb-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span>
                        {fecha(g.fecha_pago)}{g.hora ? ` ${g.hora}` : ""} · {g.metodo}
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${colores[g.estado] || ""}`}>
                          {g.estado}
                        </span>
                      </span>
                      <span className="font-medium text-slate-900">{dinero(g.monto, venta.moneda)}</span>
                    </div>
                    {g.notas && <p className="text-xs text-slate-500">{g.notas}</p>}
                    {g.comprobante && (
                      <a href={g.comprobante} target="_blank" rel="noopener noreferrer"
                        className="mt-1 inline-block text-xs font-semibold text-slate-700 underline">
                        Ver comprobante
                      </a>
                    )}
                    {g.estado === "registrado" && (
                      <Link href={`/admin/ventas/${venta.id}/recibo/${g.id}`}
                        className="mr-3 mt-1 inline-block text-xs font-semibold text-slate-700 underline">
                        Recibo
                      </Link>
                    )}
                    {g.estado === "registrado" && !g.comprobante && venta.estado !== "anulada" && (
                      <BotonComprobante id={g.id} />
                    )}
                    {g.estado === "registrado" && venta.estado !== "anulada" && (
                      <AnularPago id={g.id} />
                    )}
                    {g.motivo_anulacion && (
                      <p className="text-xs text-red-700">Anulado: {g.motivo_anulacion}</p>
                    )}
                  </div>
                ))}
                {pagos.length === 0 && <p className="text-slate-500">Sin pagos registrados.</p>}
              </div>
            </section>
          </>
        )}
      </div>
    </PanelShell>
  );
}
