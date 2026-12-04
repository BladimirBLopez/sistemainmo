import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";

export const dynamic = "force-dynamic";

const TIPOS = [
  "pago",
  "pago_anulado",
  "ingreso_anticipo",
  "devolucion_anticipo",
  "anticipo_aplicado"
];

const TIPO_LABEL = {
  pago: "Pago de venta",
  pago_anulado: "Pago anulado",
  ingreso_anticipo: "Anticipo recibido",
  devolucion_anticipo: "Devolución de anticipo",
  anticipo_aplicado: "Anticipo aplicado a venta"
};

const METODOS = {
  efectivo: "Efectivo",
  qr: "QR",
  transferencia: "Transferencia",
  deposito: "Depósito"
};

const BADGE_ESTADO = {
  registrado: "badge-ok",
  anulado: "badge-bad",
  retenido: "badge-warn",
  aplicado: "badge-brand",
  devuelto: "badge-gold",
  perdido: "badge-neutral"
};

const ESTADOS = {
  registrado: "Registrado",
  anulado: "Anulado",
  retenido: "Retenido",
  aplicado: "Aplicado",
  devuelto: "Devuelto",
  perdido: "Perdido"
};

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v || 0).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const fecha = v => v ? String(v).slice(0, 10).split("-").reverse().join("/") : "—";

function validarFecha(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v))
    return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === v ? v : null;
}

function jsonArray(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? parsed : [];
    } catch {}
  }
  return [];
}

function Montos({ lista, campo, color }) {
  const ordenados = [...lista].sort((a, b) =>
    a.moneda.localeCompare(b.moneda)
  );

  if (!ordenados.length)
    return <p className="mt-1.5 font-display text-2xl font-bold text-slate-300">—</p>;

  return ordenados.map(x => (
    <p key={`${campo}-${x.moneda}`}
      className={`num mt-1.5 font-display text-xl font-bold sm:text-2xl ${color}`}>
      {dinero(x[campo], x.moneda)}
    </p>
  ));
}

function EfectoCaja({ f }) {
  const n = Number(f.impacto || 0);

  if (n > 0)
    return <span className="font-semibold text-emerald-700">
      + {dinero(n, f.moneda)}
    </span>;

  if (n < 0)
    return <span className="font-semibold text-red-700">
      − {dinero(Math.abs(n), f.moneda)}
    </span>;

  return <span className="text-xs text-slate-500">Sin efecto en caja</span>;
}

function Referencia({ f }) {
  if (f.venta_id) {
    return (
      <Link href={`/admin/ventas/${f.venta_id}`}
        className="font-semibold text-brand-700 hover:underline">
        Venta #{f.venta_id}
      </Link>
    );
  }

  if (f.reserva_id) {
    return (
      <Link href="/admin/ventas?vista=reservas"
        className="font-semibold text-brand-700 hover:underline">
        Reserva #{f.reserva_id}
      </Link>
    );
  }

  return "—";
}

function DetalleOperacion({ f }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold text-slate-900">
        {f.propiedad || "Propiedad"}
      </p>
      <p className="text-xs text-slate-500">
        {f.cliente || "Cliente"}
      </p>
    </div>
  );
}

export default async function FinanzasPage({ searchParams }) {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  const params = await searchParams;

  const desde = validarFecha(params?.desde);
  const hasta = validarFecha(params?.hasta);
  const moneda = ["BOB", "USD"].includes(params?.moneda)
    ? params.moneda : null;
  const tipo = TIPOS.includes(params?.tipo) ? params.tipo : null;

  const rangoInvalido = Boolean(desde && hasta && desde > hasta);

  let filas = [];
  let resumen = [];
  let pendientes = [];
  let totalMovimientos = 0;
  let fallo = false;

  try {
    const [resultados, saldos] = await Promise.all([
      rangoInvalido ? Promise.resolve([]) : sql`
        WITH movimientos AS (

          SELECT
            'p-' || pg.id::text AS id,
            pg.fecha_pago AS fecha,
            CASE WHEN pg.estado = 'anulado'
              THEN 'pago_anulado' ELSE 'pago' END::text AS tipo,
            CASE
              WHEN pg.estado = 'anulado' THEN 'Pago anulado'
              WHEN cu.concepto = 'inicial' THEN 'Pago de inicial'
              WHEN cu.concepto = 'cuota' THEN 'Pago de cuota'
              WHEN cu.concepto = 'pago_unico' THEN 'Pago único'
              WHEN cu.concepto = 'desembolso_banco' THEN 'Desembolso bancario'
              WHEN cu.concepto = 'anticipo' THEN 'Pago de anticipo'
              ELSE 'Pago registrado'
            END::text AS descripcion,
            pg.monto::numeric AS monto,
            CASE WHEN pg.estado = 'registrado'
              THEN pg.monto::numeric ELSE 0::numeric END AS impacto,
            pg.moneda::text AS moneda,
            pg.metodo::text AS metodo,
            COALESCE(pg.notas, '')::text AS notas,
            v.id::text AS venta_id,
            v.reserva_id::text AS reserva_id,
            p.titulo::text AS propiedad,
            c.nombre_completo::text AS cliente,
            pg.estado::text AS estado

          FROM public.pagos pg
          JOIN public.ventas v ON v.id = pg.venta_id
          JOIN public.propiedades p ON p.id = v.propiedad_id
          JOIN public.clientes c ON c.id = v.cliente_id
          LEFT JOIN public.cuotas cu ON cu.id = pg.cuota_id

          WHERE NOT (
            pg.estado = 'registrado'
            AND COALESCE(cu.concepto, '') = 'anticipo'
            AND v.reserva_id IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.movimientos_reserva mr
              WHERE mr.reserva_id = v.reserva_id
                AND mr.tipo = 'ingreso_anticipo'
            )
          )

          UNION ALL

          SELECT
            'r-' || mr.id::text,
            mr.fecha_movimiento,
            mr.tipo::text,
            CASE
              WHEN mr.tipo = 'ingreso_anticipo'
                THEN 'Anticipo recibido'
              ELSE 'Devolución de anticipo'
            END::text,
            mr.monto::numeric,
            CASE
              WHEN mr.tipo = 'ingreso_anticipo'
                THEN mr.monto::numeric
              ELSE -mr.monto::numeric
            END,
            mr.moneda::text,
            mr.metodo::text,
            COALESCE(mr.notas, '')::text,
            v.id::text,
            r.id::text,
            p.titulo::text,
            c.nombre_completo::text,
            CASE
              WHEN mr.tipo = 'ingreso_anticipo' THEN 'registrado'
              WHEN mr.tipo = 'devolucion_anticipo' THEN 'devuelto'
              ELSE r.estado_anticipo
            END::text

          FROM public.movimientos_reserva mr
          JOIN public.reservas r ON r.id = mr.reserva_id
          JOIN public.propiedades p ON p.id = r.propiedad_id
          JOIN public.clientes c ON c.id = r.cliente_id
          LEFT JOIN public.ventas v
            ON v.reserva_id = r.id
            AND v.estado IN ('activa', 'completada')

          UNION ALL

          SELECT
            'a-' || v.id::text,
            v.fecha_venta,
            'anticipo_aplicado'::text,
            'Anticipo aplicado a venta'::text,
            r.anticipo::numeric,
            0::numeric,
            r.moneda::text,
            r.metodo_anticipo::text,
            'Anticipo previamente recibido. Esta aplicación no genera un nuevo ingreso.'::text,
            v.id::text,
            r.id::text,
            p.titulo::text,
            c.nombre_completo::text,
            'aplicado'::text

          FROM public.ventas v
          JOIN public.reservas r ON r.id = v.reserva_id
          JOIN public.propiedades p ON p.id = v.propiedad_id
          JOIN public.clientes c ON c.id = v.cliente_id
          WHERE r.estado_anticipo = 'aplicado'
            AND r.anticipo > 0
            AND v.estado IN ('activa', 'completada')
        ),

        filtrados AS (
          SELECT *
          FROM movimientos
          WHERE (${desde}::date IS NULL OR fecha >= ${desde}::date)
            AND (${hasta}::date IS NULL OR fecha <= ${hasta}::date)
            AND (${moneda}::text IS NULL OR moneda = ${moneda}::text)
            AND (${tipo}::text IS NULL OR tipo = ${tipo}::text)
        ),

        resumen AS (
          SELECT
            moneda,
            COALESCE(SUM(impacto) FILTER (WHERE impacto > 0), 0)::text AS ingresos,
            COALESCE(SUM(-impacto) FILTER (WHERE impacto < 0), 0)::text AS devoluciones,
            COALESCE(SUM(impacto), 0)::text AS neto
          FROM filtrados
          GROUP BY moneda
        ),

        listado AS (
          SELECT
            id, fecha::text AS fecha, tipo, descripcion,
            monto::text AS monto, impacto::text AS impacto,
            moneda, metodo, notas, venta_id, reserva_id,
            propiedad, cliente, estado
          FROM filtrados
          ORDER BY fecha DESC, id DESC
          LIMIT 500
        ),

        conteo AS (
          SELECT COUNT(*)::int AS total
          FROM filtrados
        )

        SELECT
          COALESCE(
            (SELECT json_agg(to_jsonb(l)) FROM listado l),
            '[]'::json
          ) AS filas,
          COALESCE(
            (SELECT json_agg(to_jsonb(s)) FROM resumen s),
            '[]'::json
          ) AS resumen,
          conteo.total AS total_movimientos
        FROM conteo
      `,

      sql`
        SELECT moneda, SUM(saldo)::text AS total
        FROM (
          SELECT
            v.moneda,
            GREATEST(
              v.precio_total - COALESCE((
                SELECT SUM(pg.monto)
                FROM public.pagos pg
                WHERE pg.venta_id = v.id
                  AND pg.estado = 'registrado'
              ), 0),
              0
            ) AS saldo
          FROM public.ventas v
          WHERE v.estado = 'activa'
        ) t
        WHERE saldo > 0
        GROUP BY moneda
        ORDER BY moneda
      `
    ]);

    const r = resultados[0];

    if (!rangoInvalido && r) {
      filas = jsonArray(r.filas);
      resumen = jsonArray(r.resumen);
      totalMovimientos = Number(r.total_movimientos || 0);
    }

    pendientes = saldos;
  } catch (e) {
    console.error("Error en finanzas:", e);
    fallo = true;
  }

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-7xl space-y-6">

        <section>
          <h2 className="page-title">Finanzas</h2>
          <p className="page-sub">
            Control de ingresos, devoluciones, anticipos y movimientos financieros.
          </p>
        </section>

        {/* RESUMEN FINANCIERO */}
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">

          <div className="card border-l-4 border-l-emerald-500">
            <p className="kpi-label">Ingresos registrados</p>
            <Montos lista={resumen} campo="ingresos" color="text-emerald-700" />
            <p className="kpi-detalle">Según los filtros aplicados</p>
          </div>

          <div className="card border-l-4 border-l-red-500">
            <p className="kpi-label">Devoluciones</p>
            <Montos lista={resumen} campo="devoluciones" color="text-red-700" />
            <p className="kpi-detalle">Dinero devuelto</p>
          </div>

          <div className="card border-l-4 border-l-brand-500">
            <p className="kpi-label">Flujo neto</p>
            <Montos lista={resumen} campo="neto" color="text-slate-900" />
            <p className="kpi-detalle">Ingresos menos devoluciones</p>
          </div>

          <div className="card border-l-4 border-l-amber-500">
            <p className="kpi-label">Por cobrar</p>
            <Montos lista={pendientes} campo="total" color="text-amber-700" />
            <p className="kpi-detalle">Saldo de ventas activas</p>
          </div>

        </section>

        {/* FILTROS */}
        <section className="card space-y-4">
          <div>
            <h3 className="section-title">Filtrar movimientos</h3>
            <p className="text-xs text-slate-500">
              Selecciona el período, moneda y tipo de operación.
            </p>
          </div>

          <form method="GET" action="/admin/finanzas"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">

            <label className="text-sm font-medium text-slate-600">
              Desde
              <input type="date" name="desde" defaultValue={desde || ""}
                className="input mt-1" />
            </label>

            <label className="text-sm font-medium text-slate-600">
              Hasta
              <input type="date" name="hasta" defaultValue={hasta || ""}
                className="input mt-1" />
            </label>

            <label className="text-sm font-medium text-slate-600">
              Moneda
              <select name="moneda" defaultValue={moneda || ""}
                className="input mt-1">
                <option value="">Todas</option>
                <option value="BOB">Bolivianos</option>
                <option value="USD">Dólares</option>
              </select>
            </label>

            <label className="text-sm font-medium text-slate-600">
              Movimiento
              <select name="tipo" defaultValue={tipo || ""}
                className="input mt-1">
                <option value="">Todos</option>
                <option value="pago">Pagos de ventas</option>
                <option value="pago_anulado">Pagos anulados</option>
                <option value="ingreso_anticipo">Anticipos recibidos</option>
                <option value="devolucion_anticipo">Devoluciones</option>
                <option value="anticipo_aplicado">Anticipos aplicados</option>
              </select>
            </label>

            <div className="flex items-end">
              <button type="submit" className="btn-primary w-full">
                Aplicar filtros
              </button>
            </div>

            <div className="flex items-end">
              <Link href="/admin/finanzas" className="btn-ghost w-full text-center">
                Limpiar
              </Link>
            </div>

          </form>
        </section>

        {/* HISTORIAL */}
        <section className="space-y-4">

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="section-title">Historial financiero</h3>
              <p className="text-xs text-slate-500">
                {totalMovimientos} movimiento(s) encontrados
              </p>
            </div>
            {totalMovimientos > 500 && (
              <span className="text-xs text-amber-700">
                Mostrando los últimos 500. Utiliza filtros para consultar otros períodos.
              </span>
            )}
          </div>

          {rangoInvalido && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
              La fecha inicial no puede ser posterior a la fecha final.
            </p>
          )}

          {fallo && (
            <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
              No se pudo cargar el historial financiero.
            </p>
          )}

          {!fallo && filas.length === 0 && !rangoInvalido && (
            <div className="vacio">
              No existen movimientos para los filtros seleccionados.
            </div>
          )}

          {/* TABLA PARA ESCRITORIO */}
          {filas.length > 0 && (
            <>
              <div className="tabla-wrap hidden md:block">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Movimiento</th>
                      <th>Propiedad / cliente</th>
                      <th>Referencia</th>
                      <th>Método</th>
                      <th className="!text-right">Importe</th>
                      <th>Efecto en caja</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map(f => (
                      <tr key={f.id}>
                        <td className="whitespace-nowrap">{fecha(f.fecha)}</td>
                        <td>
                          <span className="font-semibold text-slate-800">
                            {f.descripcion || TIPO_LABEL[f.tipo]}
                          </span>
                        </td>
                        <td><DetalleOperacion f={f} /></td>
                        <td><Referencia f={f} /></td>
                        <td>{METODOS[f.metodo] || f.metodo || "—"}</td>
                        <td className="num whitespace-nowrap text-right font-semibold">
                          {dinero(f.monto, f.moneda)}
                        </td>
                        <td className="whitespace-nowrap">
                          <EfectoCaja f={f} />
                        </td>
                        <td>
                          <span className={BADGE_ESTADO[f.estado] || "badge-neutral"}>
                            {ESTADOS[f.estado] || f.estado}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* TARJETAS PARA CELULAR */}
              <div className="grid gap-3 md:hidden">
                {filas.map(f => (
                  <article key={f.id} className="card space-y-3">

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {TIPO_LABEL[f.tipo] || f.descripcion}
                        </p>
                        <p className="text-xs text-slate-500">
                          {fecha(f.fecha)}
                        </p>
                      </div>
                      <span className={BADGE_ESTADO[f.estado] || "badge-neutral"}>
                        {ESTADOS[f.estado] || f.estado}
                      </span>
                    </div>

                    <DetalleOperacion f={f} />

                    <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                      <div>
                        <p className="text-xs text-slate-500">Importe</p>
                        <p className="num font-bold text-slate-900">
                          {dinero(f.monto, f.moneda)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Efecto en caja</p>
                        <EfectoCaja f={f} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-slate-500">
                        {METODOS[f.metodo] || f.metodo || "—"}
                      </span>
                      <Referencia f={f} />
                    </div>

                  </article>
                ))}
              </div>
            </>
          )}

        </section>

        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
          <strong>Control de anticipos:</strong> el anticipo se registra como
          ingreso cuando se recibe. Cuando se aplica a una venta, aparece como
          movimiento informativo, sin generar un segundo ingreso.
          Las anulaciones se conservan en el historial, pero no afectan el flujo neto.
        </div>

      </div>
    </PanelShell>
  );
}
