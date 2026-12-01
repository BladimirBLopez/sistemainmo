import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { RegistrarPago, AnularPago, AnularVenta } from "@/components/admin/AccionesVenta";
import CrearContrato from "@/components/admin/CrearContrato";
import BotonComprobante from "@/components/admin/BotonComprobante";

export const dynamic = "force-dynamic";

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");
const badges = {
  activa: "badge-brand",
  completada: "badge-ok",
  anulada: "badge-bad",
  registrado: "badge-ok",
  anulado: "badge-bad"
};
const metodos = {
  efectivo: "Efectivo",
  qr: "QR",
  transferencia: "Transferencia",
  deposito: "Depósito"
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

  const pct = venta
    ? Math.min(100, Math.round((Number(venta.pagado) / Number(venta.precio)) * 100))
    : 0;
  const estadoBadge = e => (
    <span className={`${badges[e] || "badge-neutral"} capitalize`}>{e}</span>
  );
  const dato = (etiqueta, valor) => (
    <div>
      <dt className="text-xs text-slate-500">{etiqueta}</dt>
      <dd className="font-semibold text-slate-900">{valor}</dd>
    </div>
  );

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-4xl space-y-5">
        <Link href="/admin/ventas"
          className="text-sm font-semibold text-slate-600 hover:text-brand-700">
          ← Volver a ventas
        </Link>

        {fallo && (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudo cargar la venta.
          </p>
        )}

        {venta && (
          <>
            <section className="card space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="page-title">{venta.titulo}</h2>
                  <p className="page-sub">{venta.cliente}</p>
                </div>
                {estadoBadge(venta.estado)}
              </div>

              <div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{pct}% cobrado</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="kpi-label">Precio</p>
                  <p className="num mt-1 font-display text-xl font-bold text-slate-900">
                    {dinero(venta.precio, venta.moneda)}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="kpi-label">Pagado</p>
                  <p className="num mt-1 font-display text-xl font-bold text-emerald-700">
                    {dinero(venta.pagado, venta.moneda)}
                  </p>
                </div>
                <div className="rounded-xl bg-brand-50 p-4">
                  <p className="kpi-label">Saldo</p>
                  <p className="num mt-1 font-display text-xl font-bold text-brand-800">
                    {dinero(Number(venta.precio) - Number(venta.pagado), venta.moneda)}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
                {dato("Modalidad", modalidades[venta.modalidad] || venta.modalidad)}
                {dato("Fecha de venta", fecha(venta.fecha_venta))}
                {dato("Agente", venta.agente || "—")}
                {dato("Comisión", venta.comision ? `${venta.comision}%` : "—")}
              </dl>

              {venta.notas && <p className="text-sm text-slate-700">{venta.notas}</p>}
              {venta.estado !== "anulada" && <AnularVenta id={venta.id} />}
              {venta.estado === "activa" && <CrearContrato ventaId={venta.id} />}
              {venta.motivo_anulacion && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  Motivo de anulación: {venta.motivo_anulacion}
                </p>
              )}
            </section>

            <section className="card">
              <h3 className="section-title mb-4">Cuotas</h3>
              <div className="space-y-3">
                {cuotas.map(q => {
                  const saldo = Number(q.monto) - Number(q.pagado);
                  const vencida = saldo > 0 && q.vence_en < hoy;
                  const parcial = saldo > 0 && !vencida && Number(q.pagado) > 0;
                  const dias = Math.round((new Date(hoy) - new Date(q.vence_en)) / 86400000);
                  const borde =
                    saldo <= 0 ? "border-l-emerald-500"
                    : vencida ? "border-l-red-500"
                    : parcial ? "border-l-amber-400"
                    : "border-l-slate-200";
                  return (
                    <div key={q.id}
                      className={`rounded-xl border border-l-4 border-slate-200/70 ${borde} p-4`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {q.numero}. {conceptos[q.concepto] || q.concepto}
                          </p>
                          <p className="text-xs text-slate-500">Vence el {fecha(q.vence_en)}</p>
                        </div>
                        <div className="text-right">
                          <p className="num text-sm font-semibold text-slate-900">
                            {dinero(q.pagado, venta.moneda)} / {dinero(q.monto, venta.moneda)}
                          </p>
                          <div className="mt-1">
                            {saldo <= 0 && <span className="badge-ok">Pagada</span>}
                            {vencida && <span className="badge-bad">Vencida hace {dias} d</span>}
                            {parcial && <span className="badge-warn">Parcial</span>}
                          </div>
                        </div>
                      </div>
                      {saldo > 0 && venta.estado === "activa" && (
                        <div className="mt-3">
                          <RegistrarPago ventaId={venta.id} cuotaId={q.id} saldo={saldo} />
                        </div>
                      )}
                    </div>
                  );
                })}
                {cuotas.length === 0 && <div className="vacio">Sin cuotas.</div>}
              </div>
            </section>

            <section className="card">
              <h3 className="section-title mb-4">Pagos</h3>
              <div className="space-y-3">
                {pagos.map(g => (
                  <div key={g.id}
                    className={`rounded-xl border border-slate-200/70 p-4 ${g.estado === "anulado" ? "bg-slate-50" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {fecha(g.fecha_pago)}{g.hora ? ` · ${g.hora}` : ""}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="badge-neutral">{metodos[g.metodo] || g.metodo}</span>
                          {estadoBadge(g.estado)}
                        </div>
                      </div>
                      <p className={`num text-sm font-semibold ${g.estado === "anulado" ? "text-slate-400 line-through" : "text-slate-900"}`}>
                        {dinero(g.monto, venta.moneda)}
                      </p>
                    </div>
                    {g.notas && <p className="mt-2 text-xs text-slate-500">{g.notas}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                      {g.comprobante && (
                        <a href={g.comprobante} target="_blank" rel="noopener noreferrer"
                          className="font-semibold text-brand-700 hover:underline">
                          Ver comprobante
                        </a>
                      )}
                      {g.estado === "registrado" && (
                        <Link href={`/admin/ventas/${venta.id}/recibo/${g.id}`}
                          className="font-semibold text-brand-700 hover:underline">
                          Recibo
                        </Link>
                      )}
                      {g.estado === "registrado" && !g.comprobante && venta.estado !== "anulada" && (
                        <BotonComprobante id={g.id} />
                      )}
                      {g.estado === "registrado" && venta.estado !== "anulada" && (
                        <AnularPago id={g.id} />
                      )}
                    </div>
                    {g.motivo_anulacion && (
                      <p className="mt-2 text-xs text-red-700">Anulado: {g.motivo_anulacion}</p>
                    )}
                  </div>
                ))}
                {pagos.length === 0 && <div className="vacio">Sin pagos registrados.</div>}
              </div>
            </section>
          </>
        )}
      </div>
    </PanelShell>
  );
}
