import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { LuBuilding2, LuCalendarCheck, LuCheck, LuHardHat, LuHouse } from "react-icons/lu";
import CabeceraPublica from "@/components/CabeceraPublica";
import ChatPublico from "@/components/ChatPublico";
import BarraContacto from "@/components/BarraContacto";
import GaleriaPublica from "@/components/GaleriaPublica";
import PiePagina from "@/components/PiePagina";
import { BloqueFicha, DatosClave, Migas, TarjetaPrecio, TituloFicha } from "@/components/ficha/FichaPublica";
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
    title: p.nombre,
    description: p.descripcion?.slice(0, 160) || descripcion,
    openGraph: {
      title: p.nombre,
      description: descripcion,
      type: "website",
      ...(foto ? { images: [{ url: foto, width: 1200, height: 630 }] } : {})
    }
  };
}

function Avance({ valor }) {
  const v = Math.min(100, Number(valor) || 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-slate-600">Avance de obra</span>
        <span className="num font-display text-2xl font-semibold text-slate-900">{v}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-gold-500" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

// Pagina publica de un proyecto: avance de obra, entrega y sus
// unidades con disponibilidad en vivo (de Ventas y Reservas).
export default async function ProyectoPage({ params }) {
  const p = await obtenerProyectoPublico((await params).id);
  if (!p) notFound();

  const lugar = [p.zona, p.ciudad, p.departamento].filter(Boolean).join(", ");
  const disponibles = p.unidades.filter(u => u.estado === "disponible");
  const terminado = p.estado === "terminado";
  const estado = ESTADOS_OBRA[p.estado] || "Proyecto";

  // Fotos de sus unidades, sin repetir.
  const fotos = [...new Set(p.unidades.map(u => u.foto).filter(Boolean))]
    .map((url, n) => ({ id: String(n), url, ambiente: "otros" }));

  // "Desde": la unidad disponible más barata (en la moneda de la primera).
  const conPrecio = disponibles.filter(u => Number(u.precio) > 0);
  const moneda = conPrecio[0]?.moneda;
  const desde = conPrecio.length
    ? precioPublico(Math.min(...conPrecio.filter(u => u.moneda === moneda).map(u => Number(u.precio))), moneda)
    : "Consultar precio";
  const cuantas = `${disponibles.length} de ${p.unidades.length} unidades disponibles`;

  const datos = [
    { Icono: LuHardHat, valor: estado, etiqueta: "Estado" },
    { Icono: LuCalendarCheck, valor: fecha(terminado ? p.entregado : p.entrega), etiqueta: terminado ? "Entregado" : "Entrega estimada" },
    { Icono: LuBuilding2, valor: `${disponibles.length} de ${p.unidades.length}`, etiqueta: "Unidades disponibles" }
  ];

  return (
    <div className="min-h-screen bg-white pb-24 lg:pb-0">
      <CabeceraPublica volver={{ href: "/", texto: "Inmuebles" }} />

      <main className="mx-auto max-w-6xl sm:px-6">
        <Migas items={[
          ["Inmuebles", "/"],
          p.departamento && [p.departamento, `/?departamento=${encodeURIComponent(p.departamento)}`],
          [p.nombre, null]
        ].filter(Boolean)} />

        <div className="flex flex-col">
          <div className="order-2 md:order-1">
            <TituloFicha
              etiquetas={[[estado, "badge-gold"], ...(disponibles.length ? [[`${disponibles.length} ${disponibles.length === 1 ? "disponible" : "disponibles"}`, "badge-ok"]] : [])]}
              titulo={p.nombre}
              ubicacion={lugar} />
          </div>
          <div className="order-1 md:order-2 md:mt-6">
            <GaleriaPublica fotos={fotos} titulo={p.nombre} />
          </div>
        </div>

        <div className="mt-6 grid gap-10 px-4 sm:px-0 md:mt-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-8">
            <div className="space-y-5 lg:hidden">
              <div>
                <p className="text-sm text-slate-500">Unidades desde</p>
                <p className="num font-display text-3xl font-semibold tracking-tight text-slate-900">{desde}</p>
                <p className="text-sm text-slate-500">{cuantas}</p>
              </div>
              {!terminado && <Avance valor={p.avance} />}
            </div>

            <DatosClave items={datos} />

            {p.descripcion && (
              <BloqueFicha titulo="Sobre el proyecto">
                <p className="max-w-[68ch] whitespace-pre-line leading-7 text-slate-700">{p.descripcion}</p>
              </BloqueFicha>
            )}

            <BloqueFicha titulo="Unidades">
              <p className="-mt-2 mb-4 text-sm text-slate-500">La disponibilidad se actualiza sola con cada reserva y venta.</p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {p.unidades.map(u => {
                  const [etiqueta, clase] = ESTADOS_UNIDAD[u.estado] || [u.estado, "badge-neutral"];
                  const libre = u.estado === "disponible";
                  const detalle = [
                    u.dormitorios ? `${u.dormitorios} dorm.` : null,
                    u.banos ? `${u.banos} baños` : null,
                    u.superficie ? `${numero(u.superficie)} m²` : null
                  ].filter(Boolean).join(" · ");

                  const contenido = (
                    <>
                      <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        {u.foto
                          ? <Image src={u.foto} alt="" fill sizes="96px" className={`object-cover ${libre ? "" : "opacity-60 grayscale"}`} />
                          : <LuHouse size={22} className="absolute inset-0 m-auto text-slate-300" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-semibold leading-snug text-slate-900">{u.titulo}</span>
                        {detalle && <span className="block truncate text-sm text-slate-500">{detalle}</span>}
                        <span className="mt-1.5 flex items-center justify-between gap-2">
                          <span className={`num text-sm font-semibold ${libre ? "text-slate-900" : "text-slate-400 line-through"}`}>
                            {precioPublico(u.precio, u.moneda)}
                          </span>
                          <span className={clase}>{etiqueta}</span>
                        </span>
                      </span>
                    </>
                  );

                  return (
                    <li key={u.id}>
                      {libre ? (
                        <Link href={`/propiedad/${u.id}`}
                          className="flex items-center gap-3 rounded-2xl border border-slate-200/80 p-2.5 pr-4 transition hover:border-slate-300 hover:shadow-sm">
                          {contenido}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-2.5 pr-4">{contenido}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </BloqueFicha>

            {p.etapas.length > 0 && (
              <BloqueFicha titulo="Etapas de la obra">
                <ol className="relative space-y-4 before:absolute before:bottom-3 before:left-[13px] before:top-3 before:w-px before:bg-slate-200">
                  {p.etapas.map((e, i) => {
                    const lista = e.estado === "terminada";
                    const curso = e.estado === "en_curso";
                    return (
                      <li key={i} className="relative flex items-center gap-3">
                        <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          lista ? "bg-gold-500 text-white" : curso ? "border-2 border-gold-500 bg-white text-gold-700" : "border border-slate-200 bg-white text-slate-400"}`}>
                          {lista ? <LuCheck size={14} aria-hidden="true" /> : i + 1}
                        </span>
                        <span className={`min-w-0 flex-1 text-sm ${lista || curso ? "font-medium text-slate-800" : "text-slate-500"}`}>{e.nombre}</span>
                        <span className="text-xs text-slate-500">{ESTADOS_ETAPA[e.estado] || `${Number(e.avance) || 0}%`}</span>
                      </li>
                    );
                  })}
                </ol>
              </BloqueFicha>
            )}
          </div>

          <aside className="hidden lg:block">
            <TarjetaPrecio etiqueta="Unidades desde" precio={desde} detalle={cuantas}>
              {!terminado && <Avance valor={p.avance} />}
            </TarjetaPrecio>
          </aside>
        </div>
      </main>

      <PiePagina />
      <BarraContacto />
      <ChatPublico proyectoId={p.id} titulo={p.nombre} ocultarLanzador />
    </div>
  );
}
