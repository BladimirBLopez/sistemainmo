import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import PestanasVentas from "@/components/admin/PestanasVentas";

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

const borde = (f, vencida) =>
  vencida
    ? (f.dias <= -30 ? "border-l-red-700" : "border-l-red-400")
    : (f.dias <= 2 ? "border-l-amber-500" : "border-l-amber-300");

function plazo(f, vencida) {
  if (vencida)
    return <span className="badge-bad">Vencida hace {-f.dias} día(s)</span>;
  if (f.dias === 0) return <span className="badge-warn">Vence hoy</span>;
  return (
    <span className={f.dias <= 2 ? "badge-warn" : "badge-gold"}>
      Vence en {f.dias} día(s)
    </span>
  );
}

function Acciones({ f, wa }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`/admin/ventas/${f.venta_id}`} className="btn-primary btn-sm">
        Pagar
      </Link>
      {wa ? (
        <a href={wa} target="_blank" rel="noopener noreferrer"
          className="btn-ghost btn-sm">
          WhatsApp
        </a>
      ) : (
        <span className="text-xs text-slate-400">Sin teléfono válido</span>
      )}
    </div>
  );
}

function Lista({ titulo, lista, vencida }) {
  return (
    <section className="space-y-3">
      <h3 className="section-title">{titulo} ({lista.length})</h3>

      <div className="tabla-wrap hidden md:block">
        <table className="tabla">
          <thead>
            <tr>
              <th>Propiedad</th>
              <th>Cliente</th>
              <th>Cuota</th>
              <th>Vence</th>
              <th className="!text-right">Saldo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {lista.map(f => (
              <tr key={f.id}>
                <td>
                  <Link href={`/admin/ventas/${f.venta_id}`}
                    className="font-semibold text-slate-900 hover:text-brand-700">
                    {f.titulo}
                  </Link>
                </td>
                <td>{f.cliente}</td>
                <td className="whitespace-nowrap">
                  {conceptos[f.concepto] || f.concepto} {f.numero}
                </td>
                <td className="whitespace-nowrap">{fecha(f.vence_en)}</td>
                <td className="num whitespace-nowrap text-right font-semibold text-slate-900">
                  {dinero(f.saldo, f.moneda)}
                </td>
                <td>{plazo(f, vencida)}</td>
                <td><Acciones f={f} wa={enlaceWhatsApp(f, vencida)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {lista.map(f => (
          <article key={f.id} className={`card border-l-4 ${borde(f, vencida)}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">{f.titulo}</p>
                <p className="text-sm text-slate-500">{f.cliente}</p>
              </div>
              {plazo(f, vencida)}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">
                  {conceptos[f.concepto] || f.concepto} {f.numero}
                </dt>
                <dd className="font-semibold text-slate-900">{fecha(f.vence_en)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Saldo</dt>
                <dd className="num font-semibold text-slate-900">
                  {dinero(f.saldo, f.moneda)}
                </dd>
              </div>
            </dl>
            <div className="mt-4">
              <Acciones f={f} wa={enlaceWhatsApp(f, vencida)} />
            </div>
          </article>
        ))}
      </div>
    </section>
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

  const monto = (lista, color) =>
    lista.length > 0
      ? lista.map(t => (
          <p key={t} className={`num mt-1.5 font-display text-xl font-bold sm:text-2xl ${color}`}>{t}</p>
        ))
      : <p className="mt-1.5 font-display text-xl font-bold text-slate-300">—</p>;

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-6xl space-y-6">
        <section className="space-y-4">
          <div>
            <h2 className="page-title">Cobranza</h2>
            <p className="page-sub">
              Cuotas vencidas y las que vencen en los próximos 7 días.
            </p>
          </div>
          <PestanasVentas activa="cobranza" />
        </section>

        {!fallo && filas.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="card border-l-4 border-l-red-500">
              <p className="kpi-label">Vencido</p>
              {monto(totalVencido, "text-red-700")}
              <p className="kpi-detalle">{vencidas.length} cuota(s)</p>
            </div>
            <div className="card border-l-4 border-l-amber-400">
              <p className="kpi-label">Vence en 7 días</p>
              {monto(totalSemana, "text-amber-700")}
              <p className="kpi-detalle">{porVencer.length} cuota(s)</p>
            </div>
          </div>
        )}

        {fallo && (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
            No se pudo cargar la cobranza.
          </p>
        )}
        {!fallo && filas.length === 0 && (
          <div className="vacio">No hay cuotas vencidas ni por vencer.</div>
        )}

        {vencidas.length > 0 && (
          <Lista titulo="Vencidas" lista={vencidas} vencida />
        )}
        {porVencer.length > 0 && (
          <Lista titulo="Por vencer" lista={porVencer} vencida={false} />
        )}
      </div>
    </PanelShell>
  );
}
