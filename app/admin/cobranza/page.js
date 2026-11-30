import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";

export const dynamic = "force-dynamic";

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");
const conceptos = {
  anticipo: "Anticipo", inicial: "Inicial", pago_unico: "Pago único",
  desembolso_banco: "Desembolso del banco", cuota: "Cuota"
};

function enlaceWhatsApp(f, vencida) {
  const d = String(f.telefono || "").replace(/\D/g, "");
  if (!d) return null;
  const n = d.startsWith("591") ? d : d.length === 8 ? `591${d}` : d;
  if (n.length < 10) return null;
  const texto =
    `Hola ${f.cliente}, te recordamos que el pago (${conceptos[f.concepto] || f.concepto} ${f.numero}) ` +
    `de "${f.titulo}" por ${dinero(f.saldo, f.moneda)} ${vencida ? "venció" : "vence"} el ${fecha(f.vence_en)}. ` +
    `Cualquier consulta, avísanos.`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

function Tarjeta({ f, vencida }) {
  const wa = enlaceWhatsApp(f, vencida);
  return (
    <article className={`rounded-2xl border-l-4 bg-white p-5 shadow-sm ${
      vencida
        ? (f.dias <= -30 ? "border-red-700" : "border-red-400")
        : (f.dias <= 2 ? "border-amber-500" : "border-amber-300")}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{f.titulo}</p>
          <p className="text-sm text-slate-500">{f.cliente}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
          vencida ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
          {vencida
            ? `Vencida hace ${-f.dias} día(s)`
            : f.dias === 0 ? "Vence hoy" : `Vence en ${f.dias} día(s)`}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-slate-500">{conceptos[f.concepto] || f.concepto} {f.numero}</dt>
          <dd className="font-medium text-slate-900">{fecha(f.vence_en)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Saldo</dt>
          <dd className="font-medium text-slate-900">{dinero(f.saldo, f.moneda)}</dd>
        </div>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/admin/ventas/${f.venta_id}`} className="btn-primary px-4 py-2 text-sm">
          Pagar
        </Link>
        {!wa && (
          <span className="self-center text-xs text-slate-400">Sin teléfono válido</span>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer"
            className="btn-ghost px-4 py-2 text-sm">
            WhatsApp
          </a>
        )}
      </div>
    </article>
  );
}

export default async function CobranzaPage() {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  let filas = [];
  let fallo = false;
  try {
    filas = await sql`
      SELECT * FROM (
        SELECT cu.id::text AS id, cu.numero, cu.concepto,
               cu.vence_en::text AS vence_en,
               (cu.vence_en - (NOW() AT TIME ZONE 'America/La_Paz')::date)::int AS dias,
               (cu.monto - COALESCE((SELECT SUM(pg.monto) FROM public.pagos pg
                 WHERE pg.cuota_id = cu.id AND pg.estado = 'registrado'), 0))::text AS saldo,
               v.id::text AS venta_id, v.moneda, p.titulo,
               c.nombre_completo AS cliente, c.telefono
        FROM public.cuotas cu
        JOIN public.ventas v ON v.id = cu.venta_id
        JOIN public.propiedades p ON p.id = v.propiedad_id
        JOIN public.clientes c ON c.id = v.cliente_id
        WHERE v.estado = 'activa'
          AND cu.vence_en <= (NOW() AT TIME ZONE 'America/La_Paz')::date + 7
      ) t
      WHERE t.saldo::numeric > 0
      ORDER BY t.vence_en, t.venta_id
      LIMIT 300`;
  } catch {
    fallo = true;
  }

  const vencidas = filas.filter(f => f.dias < 0);
  const porVencer = filas.filter(f => f.dias >= 0);
  const sumar = lista => {
    const t = {};
    for (const f of lista)
      t[f.moneda] = (t[f.moneda] || 0) + Math.round(Number(f.saldo) * 100);
    return Object.entries(t).map(([m, cent]) => dinero(cent / 100, m));
  };
  const totalVencido = sumar(vencidas);
  const totalSemana = sumar(porVencer);

  return (
    <PanelShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <nav className="flex flex-wrap gap-2">
          <Link href="/admin/ventas" className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">Ventas</Link>
          <Link href="/admin/ventas?vista=reservas" className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">Reservas</Link>
          <Link href="/admin/cobranza" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Cobranza</Link>
        </nav>
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-900">Cobranza</h2>
          <p className="mt-2 text-sm text-slate-500">
            Cuotas vencidas y las que vencen en los próximos 7 días.
          </p>
        </section>

        {!fallo && filas.length > 0 && (
          <section className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border-l-4 border-red-500 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Vencido</p>
              {totalVencido.length > 0
                ? totalVencido.map(t => <p key={t} className="text-lg font-bold text-red-700">{t}</p>)
                : <p className="text-lg font-bold text-slate-400">—</p>}
              <p className="text-xs text-slate-500">{vencidas.length} cuota(s)</p>
            </div>
            <div className="rounded-2xl border-l-4 border-amber-400 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Vence en 7 días</p>
              {totalSemana.length > 0
                ? totalSemana.map(t => <p key={t} className="text-lg font-bold text-amber-700">{t}</p>)
                : <p className="text-lg font-bold text-slate-400">—</p>}
              <p className="text-xs text-slate-500">{porVencer.length} cuota(s)</p>
            </div>
          </section>
        )}

        {fallo && (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudo cargar la cobranza.
          </p>
        )}
        {!fallo && filas.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-sm text-slate-500 shadow-sm">
            No hay cuotas vencidas ni por vencer.
          </p>
        )}

        {vencidas.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Vencidas ({vencidas.length})</h3>
            {vencidas.map(f => <Tarjeta key={f.id} f={f} vencida />)}
          </section>
        )}
        {porVencer.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-slate-900">Por vencer ({porVencer.length})</h3>
            {porVencer.map(f => <Tarjeta key={f.id} f={f} vencida={false} />)}
          </section>
        )}
      </div>
    </PanelShell>
  );
}
