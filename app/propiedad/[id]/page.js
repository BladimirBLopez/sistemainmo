import Link from "next/link";
import { notFound } from "next/navigation";
import {
  LuBath, LuBedDouble, LuBuilding2, LuCar, LuChevronRight, LuExternalLink, LuLandPlot, LuMapPin, LuRuler
} from "react-icons/lu";
import { dinero, precioPublico } from "@/lib/formato";
import { sql } from "@/lib/db";
import { buscarPropiedadesPublicas } from "@/lib/propiedades-publicas";
import ChatPublico from "@/components/ChatPublico";
import BarraContacto from "@/components/BarraContacto";
import RegistrarVista from "@/components/RegistrarVista";
import CabeceraPublica from "@/components/CabeceraPublica";
import GaleriaPublica from "@/components/GaleriaPublica";
import SimuladorCuotas from "@/components/SimuladorCuotas";
import TarjetaInmueble from "@/components/TarjetaInmueble";
import PiePagina from "@/components/PiePagina";
import { BloqueFicha, DatosClave, Migas, TarjetaPrecio, TituloFicha } from "@/components/ficha/FichaPublica";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }) {
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) return {};

  const [p] = await sql`
    SELECT titulo, tipo, descripcion,
      departamento, ciudad, zona,
      tipo_operacion, precio::text AS precio, moneda,
      dormitorios, banos,
      (SELECT i.secure_url FROM public.propiedad_imagenes i
       WHERE i.propiedad_id = propiedades.id
       ORDER BY i.es_portada DESC, i.orden, i.id LIMIT 1) AS imagen
    FROM public.propiedades
    WHERE id = ${id}
      AND estado_publicacion = 'publicada'
      AND estado_comercial = 'disponible'
    LIMIT 1
  `;

  if (!p) return {};

  const ubicacion = [p.zona, p.ciudad, p.departamento].filter(Boolean).join(", ");
  const precioTxt = p.precio
    ? dinero(p.precio, p.moneda)
    : "Consultar";
  const op = p.tipo_operacion === "venta" ? "Venta"
    : p.tipo_operacion === "alquiler" ? "Alquiler" : "Anticrético";
  const titulo = `${p.titulo} | ${op} ${precioTxt}`;
  const desc = [
    `${p.tipo} en ${op.toLowerCase()}`,
    ubicacion ? `en ${ubicacion}` : "",
    p.dormitorios ? `${p.dormitorios} dorm.` : "",
    p.banos ? `${p.banos} baños` : "",
    precioTxt
  ].filter(Boolean).join(" · ");

  return {
    title: titulo,
    description: p.descripcion?.slice(0, 160) || desc,
    openGraph: {
      title: titulo,
      description: desc,
      type: "website",
      ...(p.imagen ? { images: [{ url: p.imagen, width: 1200, height: 630 }] } : {})
    },
    twitter: {
      card: "summary_large_image",
      title: titulo,
      description: desc,
      ...(p.imagen ? { images: [p.imagen] } : {})
    }
  };
}



function etiquetaOperacion(valor) {
  if (valor === "venta") return "Venta";
  if (valor === "alquiler") return "Alquiler";
  if (valor === "anticretico") return "Anticrético";
  return "Operación";
}

const EN_OPERACION = { venta: "En venta", alquiler: "En alquiler", anticretico: "En anticrético" };

const medida = (valor, unidad = "") =>
  `${Number(valor).toLocaleString("es-BO", { maximumFractionDigits: 2 })}${unidad}`;

export default async function PropiedadPublica({ params }) {
  const { id } = await params;

  if (!/^[1-9]\d*$/.test(id)) notFound();

  const [propiedad] = await sql`
    SELECT
      id, titulo, tipo, descripcion,
      departamento, ciudad, zona,
      tipo_operacion, precio::text AS precio, moneda,
      dormitorios, banos, parqueos,
      superficie_terreno_m2::text AS superficie_terreno_m2,
      superficie_construida_m2::text AS superficie_construida_m2,
      latitud::text AS latitud,
      longitud::text AS longitud,
      proyecto_id::text AS proyecto_id,
      (SELECT pr.nombre FROM public.proyectos pr
       WHERE pr.id = propiedades.proyecto_id AND pr.estado <> 'cancelado') AS proyecto_nombre
    FROM public.propiedades
    WHERE id = ${id}
      AND estado_publicacion = 'publicada'
      AND estado_comercial = 'disponible'
    LIMIT 1
  `;

  if (!propiedad) notFound();

  const [fotos, parecidos] = await Promise.all([
    sql`
      SELECT id, secure_url, es_portada, ambiente
      FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}
      ORDER BY es_portada DESC, orden, id
      LIMIT 30
    `,
    buscarPropiedadesPublicas(
      { departamento: propiedad.departamento || "", operacion: propiedad.tipo_operacion || "" },
      { limite: 4 }
    ).then(r => r.items.filter(x => String(x.id) !== String(propiedad.id)).slice(0, 3))
      .catch(() => [])
  ]);

  const ubicacion = [
    propiedad.zona,
    propiedad.ciudad,
    propiedad.departamento
  ].filter(Boolean).join(", ");

  const tipo = propiedad.tipo ? propiedad.tipo[0].toUpperCase() + propiedad.tipo.slice(1) : "Inmueble";
  const precio = precioPublico(propiedad.precio, propiedad.moneda);

  const datos = [
    propiedad.dormitorios != null && { Icono: LuBedDouble, valor: propiedad.dormitorios, etiqueta: propiedad.dormitorios === 1 ? "Dormitorio" : "Dormitorios" },
    propiedad.banos != null && { Icono: LuBath, valor: propiedad.banos, etiqueta: propiedad.banos === 1 ? "Baño" : "Baños" },
    propiedad.parqueos != null && { Icono: LuCar, valor: propiedad.parqueos, etiqueta: propiedad.parqueos === 1 ? "Parqueo" : "Parqueos" },
    propiedad.superficie_construida_m2 != null && { Icono: LuRuler, valor: medida(propiedad.superficie_construida_m2, " m²"), etiqueta: "Construidos" },
    propiedad.superficie_terreno_m2 != null && { Icono: LuLandPlot, valor: medida(propiedad.superficie_terreno_m2, " m²"), etiqueta: "Terreno" }
  ].filter(Boolean);

  // Precio por m² (de lo construido; en terrenos, del terreno).
  const base = Number(propiedad.superficie_construida_m2 || propiedad.superficie_terreno_m2) || 0;
  const porMetro = propiedad.tipo_operacion === "venta" && Number(propiedad.precio) > 0 && base > 0
    ? `${dinero(Math.round(Number(propiedad.precio) / base), propiedad.moneda)} por m²`
    : null;

  const mapaUrl = propiedad.latitud && propiedad.longitud
    ? `https://www.google.com/maps?q=${encodeURIComponent(
        `${propiedad.latitud},${propiedad.longitud}`
      )}`
    : null;

  const operacion = etiquetaOperacion(propiedad.tipo_operacion);

  return (
    <div className="min-h-screen bg-white pb-24 lg:pb-0">
      <RegistrarVista id={id} />
      <CabeceraPublica volver={propiedad.proyecto_nombre
        ? { href: `/proyecto/${propiedad.proyecto_id}`, texto: propiedad.proyecto_nombre }
        : { href: "/", texto: "Inmuebles" }} />

      <main className="mx-auto max-w-6xl sm:px-6">
        <Migas items={[
          ["Inmuebles", "/"],
          propiedad.departamento && [propiedad.departamento, `/?departamento=${encodeURIComponent(propiedad.departamento)}`],
          propiedad.proyecto_nombre && [propiedad.proyecto_nombre, `/proyecto/${propiedad.proyecto_id}`],
          [tipo, null]
        ].filter(Boolean)} />

        <div className="flex flex-col">
          <div className="order-2 md:order-1">
            <TituloFicha
              etiquetas={[[operacion, "badge-brand"], ["Disponible", "badge-ok"], [tipo, "badge-neutral"]]}
              titulo={propiedad.titulo}
              ubicacion={ubicacion || "Ubicación no registrada"} />
          </div>
          <div className="order-1 md:order-2 md:mt-6">
            <GaleriaPublica
              fotos={fotos.map(x => ({
                id: String(x.id),
                url: x.secure_url,
                ambiente: x.ambiente || "otros"
              }))}
              titulo={propiedad.titulo}
            />
          </div>
        </div>

        <div className="mt-6 grid gap-10 px-4 sm:px-0 md:mt-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-8">
            {/* Precio en celular y tableta (en computadora va al costado). */}
            <div className="lg:hidden">
              <p className="text-sm text-slate-500">{EN_OPERACION[propiedad.tipo_operacion] || operacion}</p>
              <p className="num font-display text-3xl font-semibold tracking-tight text-slate-900">{precio}</p>
              {porMetro && <p className="text-sm text-slate-500">{porMetro}</p>}
            </div>

            <DatosClave items={datos} />

            {propiedad.descripcion && (
              <BloqueFicha titulo="Descripción">
                <p className="max-w-[68ch] whitespace-pre-wrap leading-7 text-slate-700">{propiedad.descripcion}</p>
              </BloqueFicha>
            )}

            <BloqueFicha titulo="Ubicación">
              <div className="flex flex-col gap-4 rounded-2xl bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2.5 text-slate-700">
                  <LuMapPin size={20} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
                  {ubicacion || "Ubicación no registrada"}
                </p>
                {mapaUrl && (
                  <a href={mapaUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary shrink-0">
                    <LuExternalLink size={16} aria-hidden="true" /> Ver en el mapa
                  </a>
                )}
              </div>
            </BloqueFicha>

            {propiedad.tipo_operacion === "venta" && Number(propiedad.precio) > 0 && (
              <BloqueFicha titulo="¿Cuánto pagarías al mes?">
                <SimuladorCuotas precio={propiedad.precio} moneda={propiedad.moneda} />
              </BloqueFicha>
            )}

            {propiedad.proyecto_nombre && (
              <Link href={`/proyecto/${propiedad.proyecto_id}`}
                className="flex items-center gap-4 rounded-2xl border border-slate-200/80 p-4 transition hover:border-slate-300 hover:bg-slate-50">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-700">
                  <LuBuilding2 size={20} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-slate-500">Es parte del proyecto</span>
                  <span className="block truncate font-semibold text-slate-900">{propiedad.proyecto_nombre}</span>
                </span>
                <LuChevronRight size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
              </Link>
            )}
          </div>

          <aside className="hidden lg:block">
            <TarjetaPrecio etiqueta={EN_OPERACION[propiedad.tipo_operacion] || operacion} precio={precio} detalle={porMetro} />
          </aside>
        </div>

        {parecidos.length > 0 && (
          <section className="mt-14 border-t border-slate-200/80 px-4 pt-10 sm:px-0">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-xl font-semibold text-slate-900 md:text-2xl">También te puede interesar</h2>
              <Link href="/" className="shrink-0 text-sm font-medium text-brand-700 hover:text-brand-900">Ver todos</Link>
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {parecidos.map(p => <TarjetaInmueble key={p.id} p={p} />)}
            </div>
          </section>
        )}
      </main>

      <PiePagina />
      <BarraContacto />
      <ChatPublico propiedadId={String(propiedad.id)} titulo={propiedad.titulo} ocultarLanzador />
    </div>
  );
}
