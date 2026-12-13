import { dinero } from "@/lib/formato";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";

export const dynamic = "force-dynamic";

  `${m === "USD" ? "$us" : "Bs"} ${Number(v).toLocaleString("es-BO", {
    minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = v => (v ? v.split("-").reverse().join("/") : "—");
const badges = {
  borrador: "badge-neutral", pendiente_firma: "badge-warn",
  firmado: "badge-ok", anulado: "badge-bad"
};
const estados = {
  borrador: "Borrador", pendiente_firma: "Pendiente de firma",
  firmado: "Firmado", anulado: "Anulado"
};
const tipos = {
  contrato_reserva: "Reserva", promesa_compraventa: "Promesa",
  compraventa: "Compraventa", adenda: "Adenda"
};

export default async function ContratosPage() {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");

  let filas = [];
  let fallo = false;
  try {
    filas = await sql`
      SELECT c.id::text AS id, c.codigo, c.tipo, c.estado, c.moneda,
             c.precio_total::text AS precio, c.fecha_emision::text AS emision,
             p.titulo, cl.nombre_completo AS comprador
      FROM public.contratos c
      JOIN public.propiedades p ON p.id = c.propiedad_id
      JOIN public.clientes cl ON cl.id = c.comprador_id
      ORDER BY c.creado_en DESC LIMIT 200`;
  } catch {
    fallo = true;
  }

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-6xl space-y-4">
        <div className="page-head">
          <div>
            <h2 className="page-title">Contratos</h2>
            <p className="page-sub">Contratos de reserva, promesas, compraventas y adendas.</p>
          </div>
        </div>
        {fallo && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">No se pudieron cargar los contratos.</p>}
        {!fallo && filas.length === 0 && <div className="vacio">Aún no hay contratos.</div>}
        {filas.map(f => (
          <Link key={f.id} href={`/admin/contratos/${f.id}`} className="card block space-y-1 transition hover:shadow-lift">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-slate-900">{f.codigo}</span>
              <span className={badges[f.estado] || "badge-neutral"}>{estados[f.estado] || f.estado}</span>
            </div>
            <p className="text-sm text-slate-700">{tipos[f.tipo] || f.tipo} · {f.titulo}</p>
            <p className="text-sm text-slate-500">{f.comprador} · <span className="num font-semibold text-slate-900">{dinero(f.precio, f.moneda)}</span></p>
            <p className="text-xs text-slate-400">Emitido: {fecha(f.emision)}</p>
          </Link>
        ))}
      </div>
    </PanelShell>
  );
}
