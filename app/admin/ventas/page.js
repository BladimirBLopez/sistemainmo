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

const colores = {
  activa: "bg-blue-50 text-blue-700",
  completada: "bg-emerald-50 text-emerald-700",
  convertida: "bg-emerald-50 text-emerald-700",
  cancelada: "bg-slate-100 text-slate-600",
  vencida: "bg-amber-50 text-amber-700",
  anulada: "bg-red-50 text-red-700"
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
    `rounded-xl px-4 py-2 text-sm font-semibold ${
      vista === v ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`;

  return (
    <PanelShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">Ventas y reservas</h2>
          <p className="mt-2 text-sm text-slate-500">
            Reservas con anticipo, ventas, saldo por cobrar y cuotas vencidas.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/admin/ventas" className={tab("ventas")}>Ventas</Link>
            <Link href="/admin/ventas?vista=reservas" className={tab("reservas")}>Reservas</Link>
            <Link href="/admin/cobranza" className={tab("cobranza")}>Cobranza</Link>
            <details className="relative ml-auto">
              <summary className="btn-primary cursor-pointer list-none px-4 py-2 text-sm [&::-webkit-details-marker]:hidden">
                + Nuevo
              </summary>
              <div className="absolute right-0 z-10 mt-2 w-44 space-y-1 rounded-xl bg-white p-2 shadow-lg ring-1 ring-slate-100">
                <Link href="/admin/ventas/reservar" className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Nueva reserva
                </Link>
                <Link href="/admin/ventas/vender" className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Nueva venta
                </Link>
              </div>
            </details>
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Por cobrar</p>
            {porCobrar.length === 0 ? (
              <p className="mt-1 text-xl font-bold text-slate-900">—</p>
            ) : porCobrar.map(x => (
              <p key={x.moneda} className="mt-1 text-xl font-bold text-slate-900">
                {dinero(x.por_cobrar, x.moneda)}
              </p>
            ))}
          </div>
          <Link href="/admin/cobranza" className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Vencido</p>
            {vencido.length === 0 ? (
              <p className="mt-1 text-xl font-bold text-slate-900">—</p>
            ) : vencido.map(x => (
              <p key={x.moneda} className="mt-1 text-xl font-bold text-red-700">
                {dinero(x.vencido, x.moneda)}
              </p>
            ))}
          </Link>
          <Link href="/admin/ventas?vista=reservas" className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Reservas por vencer (3 días)</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{porVencer}</p>
          </Link>
        </div>

        <form method="get" className="flex flex-wrap gap-2">
          {vista === "reservas" && <input type="hidden" name="vista" value="reservas" />}
          {vista === "ventas" && estadoFiltro && <input type="hidden" name="estado" value={estadoFiltro} />}
          <input name="q" defaultValue={q} maxLength={60}
            placeholder="Buscar propiedad o cliente" className="input flex-1" />
          <button type="submit" className="btn-ghost px-4 py-2 text-sm">Buscar</button>
        </form>
        {vista === "ventas" && (
          <div className="flex flex-wrap gap-2">
            {[["", "Todas"], ["activa", "Activas"], ["completada", "Completadas"], ["anulada", "Anuladas"]].map(([e, t]) => (
              <Link key={e} href={enlace(e)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  estadoFiltro === e ? "bg-slate-900 text-white" : "bg-white text-slate-700 shadow-sm"}`}>
                {t}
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
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm">
            {q || estadoFiltro
              ? "Sin resultados para ese filtro."
              : `Todavía no hay ${vista === "ventas" ? "ventas" : "reservas"} registradas.`}
          </p>
        )}

        <div className="grid gap-3">
          {filas.map(f => (
            <article key={f.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  {vista === "ventas" ? (
                    <Link href={`/admin/ventas/${f.id}`} className="block font-semibold text-slate-900 hover:underline">
                      {f.titulo}
                    </Link>
                  ) : (
                    <p className="font-semibold text-slate-900">{f.titulo}</p>
                  )}
                  <p className="text-sm text-slate-500">{f.cliente}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${colores[f.estado] || ""}`}>
                  {f.estado}
                </span>
              </div>
              {vista === "reservas" ? (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-slate-500">Anticipo</dt>
                    <dd className="font-medium text-slate-900">{dinero(f.anticipo, f.moneda)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Vence</dt>
                    <dd className="font-medium text-slate-900">
                      {fecha(f.vence_en)}
                      {f.estado === "activa" && f.dias != null && (
                        <span className={`ml-2 text-xs ${f.dias <= 3 ? "text-amber-700" : "text-slate-500"}`}>
                          {f.dias < 0 ? "vencida" : f.dias === 0 ? "vence hoy" : `faltan ${f.dias} d`}
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              ) : (
                <>
                  {Number(f.precio) > 0 && (
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(100, Math.round((Number(f.pagado) / Number(f.precio)) * 100))}%` }} />
                    </div>
                  )}
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <dt className="text-slate-500">Precio</dt>
                      <dd className="font-medium text-slate-900">{dinero(f.precio, f.moneda)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Pagado</dt>
                      <dd className="font-medium text-slate-900">{dinero(f.pagado, f.moneda)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Saldo</dt>
                      <dd className="font-medium text-slate-900">{dinero(f.saldo, f.moneda)}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 text-xs text-slate-500">
                    {modalidades[f.modalidad] || f.modalidad}
                    {f.vencidas > 0 && (
                      <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700">
                        {f.vencidas} cuota(s) vencida(s)
                      </span>
                    )}
                  </p>
                </>
              )}
            {vista === "reservas" && f.estado === "activa" && (
                <BotonCancelarReserva id={f.id} />
              )}
            </article>
          ))}
        </div>
      </div>
    </PanelShell>
  );
}
