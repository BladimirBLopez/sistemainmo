import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import AccionesContrato from "@/components/admin/AccionesContrato";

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

export default async function ContratoPage({ params }) {
  const cookieStore = await cookies();
  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value)))
    redirect("/admin/login");
  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) notFound();

  const [c] = await sql`
    SELECT c.codigo, c.tipo, c.estado, c.moneda, c.precio_total::text AS precio,
           c.anticipo::text AS anticipo, c.saldo::text AS saldo,
           c.fecha_emision::text AS emision, c.fecha_firma::text AS firma,
           c.motivo_anulacion, p.titulo, cl.nombre_completo AS comprador
    FROM public.contratos c
    JOIN public.propiedades p ON p.id = c.propiedad_id
    JOIN public.clientes cl ON cl.id = c.comprador_id
    WHERE c.id = ${id}::bigint`;
  if (!c) notFound();

  const docs = await sql`
    SELECT tipo, version, left(sha256, 16) AS sha, es_actual
    FROM public.contrato_documentos WHERE contrato_id = ${id}::bigint ORDER BY id`;
  const eventos = await sql`
    SELECT evento, estado_nuevo,
           to_char(creado_en AT TIME ZONE 'America/La_Paz', 'DD/MM/YYYY HH24:MI') AS cuando
    FROM public.contrato_eventos WHERE contrato_id = ${id}::bigint ORDER BY id DESC`;

  const actual = t => docs.some(d => d.tipo === t && d.es_actual);

  return (
    <PanelShell>
      <div className="animate-entrada mx-auto max-w-3xl space-y-4">
        <Link href="/admin/contratos" className="text-sm underline">← Contratos</Link>
        <div className="card space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold">{c.codigo}</h1>
            <span className={badges[c.estado]}>{estados[c.estado]}</span>
          </div>
          <p className="text-sm">{c.titulo}</p>
          <p className="text-sm">Comprador: {c.comprador}</p>
          <p className="text-sm">
            Precio {dinero(c.precio, c.moneda)} · Anticipo {dinero(c.anticipo, c.moneda)} · Saldo {dinero(c.saldo, c.moneda)}
          </p>
          <p className="text-xs opacity-70">
            Emitido: {fecha(c.emision)} · Firmado: {fecha(c.firma)}
          </p>
          {c.motivo_anulacion && <p className="text-sm">Motivo de anulación: {c.motivo_anulacion}</p>}
        </div>

        <div className="space-y-2">
          {actual("pdf_generado") && (
            <a className="btn-primary block text-center" target="_blank" rel="noopener"
               href={`/api/admin/contratos/${id}/descargar`}>
              Descargar / imprimir PDF
            </a>
          )}
          {actual("pdf_firmado") && (
            <a className="btn-primary block text-center" target="_blank" rel="noopener"
               href={`/api/admin/contratos/${id}/descargar?tipo=firmado`}>
              Descargar PDF firmado
            </a>
          )}
        </div>

        <AccionesContrato id={id} estado={c.estado} />

        <div className="card space-y-1">
          <p className="font-semibold">Documentos</p>
          {docs.length === 0 && <p className="text-sm">Sin documentos.</p>}
          {docs.map((d, i) => (
            <p key={i} className="text-sm">
              {d.tipo === "pdf_firmado" ? "Firmado" : "Generado"} v{d.version}
              {d.es_actual ? " (vigente)" : ""} · SHA-256 {d.sha}…
            </p>
          ))}
        </div>

        <div className="card space-y-1">
          <p className="font-semibold">Historial</p>
          {eventos.map((e, i) => (
            <p key={i} className="text-sm">
              {e.cuando} · {e.evento}{e.estado_nuevo ? ` → ${e.estado_nuevo}` : ""}
            </p>
          ))}
        </div>
      </div>
    </PanelShell>
  );
}
