import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";

export const dynamic = "force-dynamic";

const dinero = (v, m) =>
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
        <h1 className="text-xl font-bold">Contratos</h1>
        {fallo && <p className="card">No se pudieron cargar los contratos.</p>}
        {!fallo && filas.length === 0 && <p className="card">Aún no hay contratos.</p>}
        {filas.map(f => (
          <Link key={f.id} href={`/admin/contratos/${f.id}`} className="card block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{f.codigo}</span>
              <span className={badges[f.estado]}>{estados[f.estado]}</span>
            </div>
            <p className="text-sm">{tipos[f.tipo]} · {f.titulo}</p>
            <p className="text-sm">{f.comprador} · {dinero(f.precio, f.moneda)}</p>
            <p className="text-xs opacity-70">Emitido: {fecha(f.emision)}</p>
          </Link>
        ))}
      </div>
    </PanelShell>
  );
}
