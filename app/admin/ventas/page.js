import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import { liberarReservasVencidas } from "@/lib/liberar-reservas";
import PanelShell from "@/components/admin/PanelShell";
import BotonCancelarReserva from "@/components/admin/BotonCancelarReserva";

export const dynamic = "force-dynamic";

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");

const badges = {
  activa: "badge-brand",
  completada: "badge-ok",
  convertida: "badge-ok",
  cancelada: "badge-neutral",
  vencida: "badge-warn",
  anulada: "badge-bad"
};
const modalidades = {
  contado: "Contado",
  cuotas: "Cuotas",
  reserva_anticipo: "Reserva + cuotas",
  credito_bancario: "Crédito bancario"
};

export default async function VentasPage({ searchParams }) {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  const parametros = searchParams ? await searchParams : {};
  const vista = parametros.vista === "reservas" ? "reservas" : "ventas";
  const q = String(parametros.q || "").trim().slice(0, 60);
  const qLike = q.replace(/[\\%_]/g, "\\$&");
  const estadoFiltro = ["activa", "completada", "anulada"].includes(parametros.estado)
    ? parametros.estado : "";

  let filas = [];
  let fallo = false;
  try {
    if (vista === "reservas") {
      await liberarReservasVencidas();
      filas = await sql`
        SELECT r.id::text AS id, p.titulo, c.nombre_completo AS cliente,
               r.anticipo::text AS anticipo, r.moneda, r.estado,
               r.vence_en::text AS vence_en,
               (r.vence_en - (NOW() AT TIME ZONE 'America/La_Paz')::date)::int AS dias
        FROM public.reservas r
        JOIN public.propiedades p ON p.id = r.propiedad_id
        JOIN public.clientes c ON c.id = r.cliente_id
        WHERE (${q}::text = '' OR p.titulo ILIKE '%' || ${qLike}::text || '%'
               OR c.nombre_completo ILIKE '%' || ${qLike}::text || '%')
        ORDER BY r.creado_en DESC
        LIMIT 200`;
    } else {
      filas = await sql`
        SELECT v.id::text AS id, p.titulo, c.nombre_completo AS cliente,
               v.modalidad, v.moneda, v.estado,
               v.precio_total::text AS precio,
               COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                 WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0)::text AS pagado,
               (v.precio_total - COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                 WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0))::text AS saldo,
               (SELECT COUNT(*) FROM public.cuotas cu
                 WHERE cu.venta_id = v.id
                   AND cu.vence_en < (NOW() AT TIME ZONE 'America/La_Paz')::date
                   AND cu.monto > COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                     WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0))::int AS vencidas
        FROM public.ventas v
        JOIN public.propiedades p ON p.id = v.propiedad_id
        JOIN public.clientes c ON c.id = v.cliente_id
        WHERE (${q}::text = '' OR p.titulo ILIKE '%' || ${qLike}::text || '%'
               OR c.nombre_completo ILIKE '%' || ${qLike}::text || '%')
          AND (${estadoFiltro}::text = '' OR v.estado::text = ${estadoFiltro}::text)
        ORDER BY v.creado_en DESC
        LIMIT 200`;
    }
  } catch {
    fallo = true;
  }

  let porCobrar = [];
  let vencido = [];
  let porVencer = 0;
  try {
    const [a, b, c] = await Promise.all([
      sql`
        SELECT t.moneda, SUM(t.precio - t.pagado)::text AS por_cobrar
        FROM (
          SELECT v.moneda, v.precio_total AS precio,
                 COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                   WHERE pg.venta_id = v.id AND pg.estado = 'registrado'), 0) AS pagado
          FROM public.ventas v WHERE v.estado = 'activa'
        ) t
        GROUP BY t.moneda ORDER BY t.moneda`,
      sql`
        SELECT t.moneda, SUM(t.saldo)::text AS vencido
        FROM (
          SELECT v.moneda,
                 cu.monto - COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                   WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0) AS saldo
          FROM public.cuotas cu
          JOIN public.ventas v ON v.id = cu.venta_id
          WHERE v.estado = 'activa'
            AND cu.vence_en < (NOW() AT TIME ZONE 'America/La_Paz')::date
        ) t
        WHERE t.saldo > 0
        GROUP BY t.moneda ORDER BY t.moneda`,
      sql`
        SELECT COUNT(*)::int AS n FROM public.reservas
        WHERE estado = 'activa'
          AND vence_en >= (NOW() AT TIME ZONE 'America/La_Paz')::date
          AND vence_en <= (NOW() AT TIME ZONE 'America/La_Paz')::date + 3`
    ]);
    porCobrar = a;
    vencido = b;
    porVencer = c[0]?.n || 0;
  } catch {}
  const enlace = e => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (e) p.set("estado", e);
    const s = p.toString();
    return "/admin/ventas" + (s ? "?" + s : "");
  };
  const tab = v =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      vista === v
        ? "bg-white text-brand-700 shadow-sm"
        : "text-slate-600 hover:text-slate-900"}`;
  const chip = activo =>
    `rounded-full px-3 py-1.5 text-xs font-semibold transition ${
      activo
        ? "bg-brand-700 text-white shadow-sm"
        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`;
  const estado = e => (
    <span className={`${badges[e] || "badge-neutral"} capitalize`}>{e}</span>
  );
  const avance = f =>
    Number(f.precio) > 0
      ? Math.min(100, Math.round((Number(f.pagado) / Number(f.precio)) * 100))
      : 0;
  const plazo = f =>
    f.estado === "activa" && f.dias != null ? (
      <span className={`ml-2 text-xs ${f.dias <= 3 ? "font-semibold text-amber-700" : "text-slate-500"}`}>
        {f.dias < 0 ? "vencida" : f.dias === 0 ? "vence hoy" : `faltan ${f.dias} d`}
      </span>
    ) : null;
  const vencidasTxt = f =>
    f.vencidas > 0 ? (
      <span className="badge-bad">{f.vencidas} cuota(s) vencida(s)</span>
    ) : null;
  const barra = f => (
    <div className="flex items-center gap-2">
      <div className="h-2 w-full min-w-[4rem] overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${avance(f)}%` }} />
      </div>
      <span className="num text-xs text-slate-500">{avance(f)}%</span>
    </div>
  );
  const montos = (lista, campo, color) =>
    lista.length === 0 ? (
      <p className="mt-1.5 font-display text-xl font-bold text-slate-300">—</p>
    ) : (
      lista.map(x => (
        <p key={x.moneda} className={`mt-1.5 font-display text-xl font-bold num sm:text-2xl ${color}`}>
          {dinero(x[campo], x.moneda)}
        </p>
      ))
    );

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-6xl space-y-6">
        <section className="space-y-4">
          <div className="page-head">
            <div>
              <h2 className="page-title">Ventas y reservas</h2>
              <p className="page-sub">
                Reservas con anticipo, ventas, saldo por cobrar y cuotas vencidas.
              </p>
            </div>
            <details className="relative">
              <summary className="btn-primary cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                + Nuevo
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-48 space-y-1 rounded-xl bg-white p-2 shadow-lift ring-1 ring-slate-100">
                <Link href="/admin/ventas/reservar" className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Nueva reserva
                </Link>
                <Link href="/admin/ventas/vender" className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Nueva venta
                </Link>
              </div>
            </details>
          </div>
          <div className="inline-flex gap-1 rounded-xl bg-slate-100 p-1">
            <Link href="/admin/ventas" className={tab("ventas")}>Ventas</Link>
            <Link href="/admin/ventas?vista=reservas" className={tab("reservas")}>Reservas</Link>
            <Link href="/admin/cobranza" className={tab("cobranza")}>Cobranza</Link>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card border-l-4 border-l-brand-500">
            <p className="kpi-label">Por cobrar</p>
            {montos(porCobrar, "por_cobrar", "text-slate-900")}
          </div>
          <Link href="/admin/cobranza" className="card border-l-4 border-l-red-500 transition hover:shadow-lift">
            <p className="kpi-label">Vencido</p>
            {montos(vencido, "vencido", "text-red-700")}
          </Link>
          <Link href="/admin/ventas?vista=reservas" className="card border-l-4 border-l-gold-500 transition hover:shadow-lift">
            <p className="kpi-label">Reservas por vencer (3 días)</p>
            <p className="kpi-valor">{porVencer}</p>
          </Link>
        </div>

        <form method="get" className="flex gap-2">
          {vista === "reservas" && <input type="hidden" name="vista" value="reservas" />}
          {vista === "ventas" && estadoFiltro && <input type="hidden" name="estado" value={estadoFiltro} />}
          <input name="q" defaultValue={q} maxLength={60}
            placeholder="Buscar propiedad o cliente" className="input flex-1" />
          <button type="submit" className="btn-primary">Buscar</button>
        </form>
        {vista === "ventas" && (
          <div className="flex flex-wrap gap-2">
            {[["", "Todas"], ["activa", "Activas"], ["completada", "Completadas"], ["anulada", "Anuladas"]].map(([e, tx]) => (
              <Link key={e} href={enlace(e)} className={chip(estadoFiltro === e)}>
                {tx}
              </Link>
            ))}
          </div>
        )}

        {fallo && (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudo cargar la lista.
          </p>
        )}
        {!fallo && filas.length === 0 && (
          <div className="vacio">
            {q || estadoFiltro
              ? "Sin resultados para ese filtro."
              : `Todavía no hay ${vista === "ventas" ? "ventas" : "reservas"} registradas.`}
          </div>
        )}

        {!fallo && filas.length > 0 && (
          <>
            <div className="tabla-wrap hidden md:block">
              <table className="tabla">
                <thead>
                  {vista === "ventas" ? (
                    <tr>
                      <th>Propiedad</th>
                      <th>Cliente</th>
                      <th>Modalidad</th>
                      <th className="!text-right">Precio</th>
                      <th className="!text-right">Pagado</th>
                      <th className="!text-right">Saldo</th>
                      <th>Avance</th>
                      <th>Estado</th>
                    </tr>
                  ) : (
                    <tr>
                      <th>Propiedad</th>
                      <th>Cliente</th>
                      <th className="!text-right">Anticipo</th>
                      <th>Vence</th>
                      <th>Estado</th>
                      <th></th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {filas.map(f =>
                    vista === "ventas" ? (
                      <tr key={f.id}>
                        <td>
                          <Link href={`/admin/ventas/${f.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
                            {f.titulo}
                          </Link>
                        </td>
                        <td>{f.cliente}</td>
                        <td>
                          <div>{modalidades[f.modalidad] || f.modalidad}</div>
                          <div className="mt-1">{vencidasTxt(f)}</div>
                        </td>
                        <td className="num whitespace-nowrap text-right">{dinero(f.precio, f.moneda)}</td>
                        <td className="num whitespace-nowrap text-right">{dinero(f.pagado, f.moneda)}</td>
                        <td className="num whitespace-nowrap text-right font-semibold text-slate-900">{dinero(f.saldo, f.moneda)}</td>
                        <td className="min-w-[8rem]">{barra(f)}</td>
                        <td>{estado(f.estado)}</td>
                      </tr>
                    ) : (
                      <tr key={f.id}>
                        <td className="font-semibold text-slate-900">{f.titulo}</td>
                        <td>{f.cliente}</td>
                        <td className="num whitespace-nowrap text-right">{dinero(f.anticipo, f.moneda)}</td>
                        <td className="whitespace-nowrap">
                          {fecha(f.vence_en)}
                          {plazo(f)}
                        </td>
                        <td>{estado(f.estado)}</td>
                        <td>
                          {f.estado === "activa" && <BotonCancelarReserva id={f.id} />}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 md:hidden">
              {filas.map(f => (
                <article key={f.id} className="card">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {vista === "ventas" ? (
                        <Link href={`/admin/ventas/${f.id}`} className="block font-semibold text-slate-900 hover:text-brand-700">
                          {f.titulo}
                        </Link>
                      ) : (
                        <p className="font-semibold text-slate-900">{f.titulo}</p>
                      )}
                      <p className="text-sm text-slate-500">{f.cliente}</p>
                    </div>
                    {estado(f.estado)}
                  </div>
                  {vista === "reservas" ? (
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Anticipo</dt>
                        <dd className="num font-semibold text-slate-900">{dinero(f.anticipo, f.moneda)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Vence</dt>
                        <dd className="font-semibold text-slate-900">
                          {fecha(f.vence_en)}
                          {plazo(f)}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <>
                      <div className="mt-4">{barra(f)}</div>
                      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <dt className="text-xs text-slate-500">Precio</dt>
                          <dd className="num font-semibold text-slate-900">{dinero(f.precio, f.moneda)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">Pagado</dt>
                          <dd className="num font-semibold text-slate-900">{dinero(f.pagado, f.moneda)}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-slate-500">Saldo</dt>
                          <dd className="num font-semibold text-slate-900">{dinero(f.saldo, f.moneda)}</dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{modalidades[f.modalidad] || f.modalidad}</span>
                        {vencidasTxt(f)}
                      </div>
                    </>
                  )}
                  {vista === "reservas" && f.estado === "activa" && (
                    <div className="mt-3">
                      <BotonCancelarReserva id={f.id} />
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </PanelShell>
  );
}
