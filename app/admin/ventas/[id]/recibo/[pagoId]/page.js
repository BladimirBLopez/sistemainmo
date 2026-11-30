import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import BotonImprimir from "@/components/admin/BotonImprimir";

export const dynamic = "force-dynamic";

const dinero = (v, moneda) =>
  `${moneda === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");
const conceptos = {
  anticipo: "Anticipo", inicial: "Inicial", pago_unico: "Pago único",
  desembolso_banco: "Desembolso del banco", cuota: "Cuota"
};
const metodos = {
  efectivo: "Efectivo", qr: "QR", transferencia: "Transferencia", deposito: "Depósito"
};

export default async function ReciboPage({ params }) {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  const { id, pagoId } = await params;
  if (!/^[1-9]\d{0,17}$/.test(String(id)) || !/^[1-9]\d{0,17}$/.test(String(pagoId)))
    notFound();

  let r = null;
  let fallo = false;
  try {
    [r] = await sql`
      SELECT pg.id::text AS id, pg.monto::text AS monto, pg.metodo, pg.estado,
             pg.fecha_pago::text AS fecha_pago,
             to_char(pg.creado_en AT TIME ZONE 'America/La_Paz', 'HH24:MI') AS hora,
             pg.notas, v.moneda, v.precio_total::text AS precio,
             p.titulo, c.nombre_completo AS cliente,
             cu.numero, cu.concepto,
             COALESCE((SELECT SUM(x.monto) FROM public.pagos x
               WHERE x.venta_id = v.id AND x.estado = 'registrado'), 0)::text AS pagado
      FROM public.pagos pg
      JOIN public.ventas v ON v.id = pg.venta_id
      JOIN public.propiedades p ON p.id = v.propiedad_id
      JOIN public.clientes c ON c.id = v.cliente_id
      LEFT JOIN public.cuotas cu ON cu.id = pg.cuota_id
      WHERE pg.id = ${pagoId}::bigint AND pg.venta_id = ${id}::bigint`;
  } catch {
    fallo = true;
  }

  if (!fallo && !r) notFound();

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/admin/ventas/${id}`} className="text-sm font-semibold text-slate-600">
          ← Volver a la venta
        </Link>
        {r && r.estado === "registrado" && <BotonImprimir />}
      </div>

      {fallo && (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          No se pudo cargar el recibo.
        </p>
      )}

      {r && r.estado !== "registrado" && (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          Este pago está anulado, no tiene recibo.
        </p>
      )}

      {r && r.estado === "registrado" && (
        <section className="rounded-2xl bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Bolivia Market</h1>
              <p className="text-xs text-slate-500">FALTA: NIT, dirección y logo</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900">
                Recibo R-{String(r.id).padStart(6, "0")}
              </p>
              <p className="text-sm text-slate-500">
                {fecha(r.fecha_pago)}{r.hora ? ` ${r.hora}` : ""}
              </p>
            </div>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Recibimos de</dt>
              <dd className="text-right font-medium text-slate-900">{r.cliente}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Propiedad</dt>
              <dd className="text-right font-medium text-slate-900">{r.titulo}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Concepto</dt>
              <dd className="text-right font-medium text-slate-900">
                {r.concepto ? `${conceptos[r.concepto] || r.concepto} ${r.numero}` : "Pago"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Método de pago</dt>
              <dd className="text-right font-medium text-slate-900">{metodos[r.metodo] || r.metodo}</dd>
            </div>
          </dl>

          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-center print:border print:border-slate-300">
            <p className="text-xs uppercase text-slate-500">Monto recibido</p>
            <p className="text-2xl font-bold text-slate-900">{dinero(r.monto, r.moneda)}</p>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-slate-500">Precio total</dt>
              <dd className="font-medium text-slate-900">{dinero(r.precio, r.moneda)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Saldo actual</dt>
              <dd className="font-medium text-slate-900">
                {dinero(Number(r.precio) - Number(r.pagado), r.moneda)}
              </dd>
            </div>
          </dl>

          {r.notas && <p className="mt-4 text-sm text-slate-700">{r.notas}</p>}

          <div className="mt-10 grid grid-cols-2 gap-8 text-center text-xs text-slate-500">
            <div className="border-t border-slate-400 pt-2">Firma de quien recibe</div>
            <div className="border-t border-slate-400 pt-2">Firma del cliente</div>
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">FALTA: texto legal del recibo</p>
        </section>
      )}
    </main>
  );
}
