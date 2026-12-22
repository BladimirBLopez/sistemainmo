import Link from "next/link";
import { cookies } from "next/headers";
import { FiHome, FiMap } from "react-icons/fi";
import ChatPublico from "@/components/ChatPublico";
import BotonIngresar from "@/components/BotonIngresar";
import TarjetaInmueble from "@/components/TarjetaInmueble";
import TarjetaProyecto from "@/components/TarjetaProyecto";
import BuscadorInmuebles, {
  OPERACIONES_BUSQUEDA, TIPOS_BUSQUEDA, enlaceBusqueda
} from "@/components/BuscadorInmuebles";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";
import { buscarPropiedadesPublicas, contarPorDepartamento, normalizarFiltros } from "@/lib/propiedades-publicas";
import Servicios from "@/components/inicio/Servicios";
import PasosCompra from "@/components/inicio/PasosCompra";
import ExplorarCiudades from "@/components/inicio/ExplorarCiudades";
import PreguntasFrecuentes from "@/components/inicio/PreguntasFrecuentes";
import PiePagina from "@/components/PiePagina";
import { enlaceWhatsappEmpresa } from "@/lib/empresa";
import { listarProyectosPublicos } from "@/lib/proyectos-publicos";
import { numero } from "@/lib/formato";

export const dynamic = "force-dynamic";

export const metadata = {
  title: { absolute: "BOLIVIA MARKET | Casas, departamentos y terrenos en Bolivia" },
  description:
    "Proyectos de nuestra constructora e inmuebles verificados en venta, alquiler y anticrético en toda Bolivia."
};

const POR_PAGINA = 12;


function describir(f) {
  const operacion = f.operacion && OPERACIONES_BUSQUEDA.find(([v]) => v === f.operacion)?.[1];
  const tipo = TIPOS_BUSQUEDA.find(([v]) => v === f.tipo)?.[1];
  return [operacion, tipo, f.departamento, f.q && `“${f.q}”`].filter(Boolean).join(" · ");
}

export default async function Inicio({ searchParams }) {
  const p = { ...((await searchParams) ?? {}) };

  // La moneda solo filtra cuando hay un precio.
  if (!p.max && !p.min) delete p.moneda;

  const filtros = normalizarFiltros(p);
  const hayFiltros = Boolean(
    filtros.q || filtros.operacion || filtros.tipo || filtros.departamento ||
    filtros.max != null || filtros.dormitorios != null
  );
  const paginas = Math.min(5, Math.max(1, Math.trunc(Number(p.pagina)) || 1));

  const token = (await cookies()).get(USUARIO_COOKIE_NAME)?.value;

  const [resultado, proyectos, usuario, departamentos] = await Promise.all([
    buscarPropiedadesPublicas(filtros, { limite: POR_PAGINA * paginas }),
    // Los proyectos se muestran al entrar, no al filtrar.
    hayFiltros ? [] : listarProyectosPublicos(6).catch(error => {
      console.error("Proyectos publicos:", error?.code);
      return [];
    }),
    token ? verificarSesionUsuario(token).catch(() => null) : null,
    hayFiltros ? [] : contarPorDepartamento().catch(() => [])
  ]);

  const { items, total } = resultado;

  return (
    <div className="min-h-screen bg-[#f4f6f8]">
      <header className="bg-brand-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3.5">
          <Link href="/" className="mr-auto leading-tight">
            <span className="block font-display text-lg font-semibold">BOLIVIA MARKET</span>
            <span className="block text-[11px] text-brand-200">Constructora y bienes raíces</span>
          </Link>
          <Link href="/publicar" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-brand-100 hover:bg-white/10 sm:inline-block">
            Publicar mi inmueble
          </Link>
          <BotonIngresar conSesion={Boolean(usuario)}
            className="rounded-lg border border-white/25 px-3 py-2 text-sm font-medium hover:bg-white/10" />
        </div>

        <section className="mx-auto max-w-6xl px-4 pb-8 pt-6 sm:pb-12 sm:pt-10">
          <h1 className="max-w-[18ch] font-display text-[2rem] font-semibold leading-[1.08] tracking-tight [font-stretch:87.5%] sm:text-5xl">
            Tu próximo hogar en Bolivia, de quienes lo construyen
          </h1>
          <p className="mt-3 max-w-[52ch] text-[15px] text-brand-100/85 sm:text-base">
            Proyectos de nuestra constructora e inmuebles verificados en venta,
            alquiler y anticrético, en toda Bolivia.
          </p>
          <div className="mt-6">
            <BuscadorInmuebles filtros={filtros} />
          </div>
        </section>
      </header>

      <main>
        {!hayFiltros && <Servicios hayProyectos={proyectos.length > 0} />}

        {proyectos.length > 0 && (
          <section id="proyectos" className="mx-auto max-w-6xl scroll-mt-4 px-4 pt-10" aria-labelledby="titulo-proyectos">
            <h2 id="titulo-proyectos" className="font-display text-2xl font-semibold text-brand-950">
              Proyectos de la constructora
            </h2>
            <p className="mt-1 text-sm text-slate-500">Obras propias, con avance y precios al día. Pagas en cuotas directo con nosotros.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {proyectos.map(x => <TarjetaProyecto key={x.id} p={x} />)}
            </div>
          </section>
        )}

        <section id="inmuebles" className="mx-auto max-w-6xl scroll-mt-4 px-4 pt-10" aria-labelledby="titulo-inmuebles">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="titulo-inmuebles" className="font-display text-2xl font-semibold text-brand-950">
                {hayFiltros ? `${numero(total, 0)} ${total === 1 ? "inmueble encontrado" : "inmuebles encontrados"}` : "Inmuebles disponibles"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {hayFiltros ? describir(filtros) || "Con tus filtros" : "Los más recientes, revisados por nuestro equipo."}
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm font-medium">
              {hayFiltros && <Link href="/#inmuebles" className="text-slate-500 hover:text-brand-800">Quitar filtros</Link>}
              <Link href={enlaceBusqueda("/mapa", filtros)} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
                <FiMap size={15} aria-hidden="true" /> Ver en el mapa
              </Link>
            </div>
          </div>

          <nav aria-label="Tipo de inmueble" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[["", "Todos"], ...TIPOS_BUSQUEDA].map(([valor, texto]) => {
              const activo = filtros.tipo === valor;
              return (
                <Link key={texto} href={enlaceBusqueda("/", { ...filtros, tipo: valor }) + "#inmuebles"}
                  aria-current={activo ? "true" : undefined} scroll={false}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    activo ? "border-brand-900 bg-brand-900 text-white" : "border-[#d6dce5] bg-white text-slate-700 hover:border-brand-300"
                  }`}>
                  {texto}
                </Link>
              );
            })}
          </nav>

          {items.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#d6dce5] bg-white px-6 py-10 text-center">
              <FiHome className="mx-auto text-slate-300" size={32} aria-hidden="true" />
              <p className="mt-3 font-medium text-slate-800">
                {hayFiltros ? "No encontramos inmuebles con esta búsqueda." : "Pronto publicaremos nuevos inmuebles."}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {hayFiltros ? "Prueba con otro departamento o quita algún filtro." : "Escríbenos y te avisamos cuando haya uno para ti."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {hayFiltros && <Link href="/#inmuebles" className="btn-ghost">Ver todos</Link>}
                <a href={enlaceWhatsappEmpresa("Hola, busco un inmueble. ¿Me pueden ayudar?")}
                  target="_blank" rel="noopener noreferrer" className="btn-primary">
                  Escribir por WhatsApp
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(x => <TarjetaInmueble key={x.id} p={x} />)}
              </div>
              {items.length < total && paginas < 5 && (
                <div className="mt-6 text-center">
                  <Link href={enlaceBusqueda("/", { ...filtros, pagina: paginas + 1 }) + `#inmueble-${items.at(-1).id}`}
                    scroll={false} className="btn-ghost px-6">
                    Ver más inmuebles
                  </Link>
                </div>
              )}
              {items.length < total && paginas >= 5 && (
                <p className="mt-6 text-center text-sm text-slate-500">
                  Hay más resultados: afina tu búsqueda o{" "}
                  <Link href={enlaceBusqueda("/mapa", filtros)} className="font-medium text-brand-700 hover:underline">míralos en el mapa</Link>.
                </p>
              )}
            </>
          )}
        </section>

        {!hayFiltros && (
          <>
            <PasosCompra />
            <ExplorarCiudades departamentos={departamentos} />
            <PreguntasFrecuentes />
          </>
        )}
      </main>

      <PiePagina conSesion={Boolean(usuario)} />

      <ChatPublico />
    </div>
  );
}
