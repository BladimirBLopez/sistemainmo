import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import CabeceraPublica from "@/components/CabeceraPublica";
import ChatPublico from "@/components/ChatPublico";
import BarraContacto from "@/components/BarraContacto";
import { obtenerProyectoPublico } from "@/lib/proyectos-publicos";
import { ESTADOS_OBRA, ESTADOS_UNIDAD } from "@/lib/proyectos-opciones";
import { fecha, numero, precioPublico } from "@/lib/formato";

export const dynamic = "force-dynamic";

const ESTADOS_ETAPA = { pendiente: "Pendiente", en_curso: "En curso", terminada: "Terminada" };

export async function generateMetadata({ params }) {
  const p = await obtenerProyectoPublico((await params).id);
  if (!p) return {};

  const lugar = [p.zona, p.ciudad].filter(Boolean).join(", ");
  const foto = p.unidades.find(u => u.foto)?.foto;
  const descripcion = `${ESTADOS_OBRA[p.estado] || "Proyecto"} en ${lugar}. ${p.unidades.filter(u => u.estado === "disponible").length} unidades disponibles.`;

  return {
    title: `${p.nombre} | BOLIVIA MARKET`,
    description: p.descripcion?.slice(0, 160) || descripcion,
    openGraph: {
      title: p.nombre,
      description: descripcion,
      type: "website",
      ...(foto ? { images: [{ url: foto, width: 1200, height: 630 }] } : {})
    }
  };
}

// Pagina publica de un proyecto: avance de obra, entrega y sus
// unidades con disponibilidad en vivo (de Ventas y Reservas).
export default async function ProyectoPage({ params }) {
  const p = await obtenerProyectoPublico((await params).id);
  if (!p) notFound();

  const lugar = [p.zona, p.ciudad, p.departamento].filter(Boolean).join(", ");
  const foto = p.unidades.find(u => u.foto)?.foto;
  const disponibles = p.unidades.filter(u => u.estado === "disponible");
  const terminado = p.estado === "terminado";

  const datos = [
    ["Estado", ESTADOS_OBRA[p.estado] || p.estado],
    terminado
      ? ["Entregado", fecha(p.entregado)]
      : ["Entrega estimada", fecha(p.entrega)],
    ["Unidades disponibles", `${disponibles.length} de ${p.unidades.length}`]
  ];

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <CabeceraPublica volver={{ href: "/", texto: "Inmuebles" }} />

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6">
        <section className="grid gap-6 md:grid-cols-[1.2fr_1fr] md:items-start">
          <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-brand-50">
            {foto && <Image src={foto} alt={p.nombre} fill priority sizes="(max-width: 768px) 100vw, 560px" className="object-cover" />}
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-gold-700">{ESTADOS_OBRA[p.estado] || "Proyecto"}</p>
              <h1 className="mt-1 font-display text-3xl font-semibold leading-tight text-brand-950">{p.nombre}</h1>
              {lugar && <p className="mt-1 text-slate-600">{lugar}</p>}
            </div>

            {!terminado && (
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-slate-600">Avance de obra</span>
                  <span className="num font-display text-2xl font-semibold text-brand-950">{Number(p.avance) || 0}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.min(100, Number(p.avance) || 0)}%` }} />
                </div>
              </div>
            )}

            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#e2e6ec] bg-[#e2e6ec]">
              {datos.map(([k, v]) => (
                <div key={k} className="bg-white px-3 py-2.5">
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-brand-950">{v}</dd>
                </div>
              ))}
            </dl>

            <BarraContacto />
          </div>
        </section>

        {p.descripcion && (
          <section className="max-w-[65ch]">
            <h2 className="section-title">Sobre el proyecto</h2>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-slate-700">{p.descripcion}</p>
          </section>
        )}

        <section>
          <h2 className="section-title">Unidades</h2>
          <p className="mt-1 text-sm text-slate-500">La disponibilidad se actualiza sola con cada reserva y venta.</p>

          <ul className="mt-4 divide-y divide-[#eef1f5] overflow-hidden rounded-xl border border-[#e2e6ec] bg-white">
            {p.unidades.map(u => {
              const [estado, clase] = ESTADOS_UNIDAD[u.estado] || [u.estado, "badge-neutral"];
              const detalle = [
                u.dormitorios ? `${u.dormitorios} dorm.` : null,
                u.banos ? `${u.banos} baños` : null,
                u.superficie ? `${numero(u.superficie)} m²` : null
              ].filter(Boolean).join(", ");
              const contenido = (
                <>
                  <div className="min-w-0">
                    <p className="font-semibold text-brand-950">{u.titulo}</p>
                    <p className="text-sm text-slate-500">{[u.tipo, detalle].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`num text-sm font-semibold ${u.estado === "disponible" ? "text-brand-950" : "text-slate-400 line-through"}`}>
                      {precioPublico(u.precio, u.moneda)}
                    </p>
                    <span className={`mt-1 ${clase}`}>{estado}</span>
                  </div>
                </>
              );

              return (
                <li key={u.id}>
                  {u.estado === "disponible" ? (
                    <Link href={`/propiedad/${u.id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-brand-50/40">
                      {contenido}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between gap-3 px-4 py-3.5">{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {p.etapas.length > 0 && (
          <section>
            <h2 className="section-title">Etapas de la obra</h2>
            <ol className="mt-4 space-y-3">
              {p.etapas.map((e, i) => (
                <li key={i} className="flex items-center gap-3">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    e.estado === "terminada" ? "bg-gold-500 text-brand-950" : "border border-[#d6dce5] bg-white text-slate-500"}`}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-slate-700">{e.nombre}</span>
                  <span className="text-xs text-slate-500">{ESTADOS_ETAPA[e.estado] || `${Number(e.avance) || 0}%`}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>

      <ChatPublico proyectoId={p.id} titulo={p.nombre} ocultarLanzador />
    </div>
  );
}
