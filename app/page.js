import Link from "next/link";
import { cookies } from "next/headers";
import {
  FiArrowRight, FiCheckCircle, FiHome, FiMap, FiSmartphone, FiTool
} from "react-icons/fi";
import ChatPublico from "@/components/ChatPublico";
import TarjetaInmueble from "@/components/TarjetaInmueble";
import TarjetaProyecto from "@/components/TarjetaProyecto";
import BuscadorInmuebles, {
  OPERACIONES_BUSQUEDA, TIPOS_BUSQUEDA, enlaceBusqueda
} from "@/components/BuscadorInmuebles";
import { USUARIO_COOKIE_NAME, verificarSesionUsuario } from "@/lib/auth-usuario";
import { buscarPropiedadesPublicas, normalizarFiltros } from "@/lib/propiedades-publicas";
import { listarProyectosPublicos } from "@/lib/proyectos-publicos";
import { numero } from "@/lib/formato";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "BOLIVIA MARKET | Casas, departamentos y terrenos en Bolivia",
  description:
    "Proyectos de nuestra constructora e inmuebles verificados en venta, alquiler y anticrético en toda Bolivia."
};

const WHATSAPP = "59169356292";
const POR_PAGINA = 12;

const RAZONES = [
  {
    Icono: FiTool,
    titulo: "Construimos lo que vendemos",
    texto: "Nuestros proyectos muestran el avance de obra y las unidades disponibles al día."
  },
  {
    Icono: FiCheckCircle,
    titulo: "Inmuebles verificados",
    texto: "Un asesor revisa cada inmueble antes de publicarlo. Nada sale al público sin verificar."
  },
  {
    Icono: FiSmartphone,
    titulo: "Todo desde tu celular",
    texto: "Al comprar, sigues tus cuotas, pagos y el avance de tu inmueble en tu cuenta."
  }
];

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

  const [resultado, proyectos, usuario] = await Promise.all([
    buscarPropiedadesPublicas(filtros, { limite: POR_PAGINA * paginas }),
    // Los proyectos se muestran al entrar, no al filtrar.
    hayFiltros ? [] : listarProyectosPublicos(6).catch(error => {
      console.error("Proyectos publicos:", error?.code);
      return [];
    }),
    token ? verificarSesionUsuario(token).catch(() => null) : null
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
          <Link href={usuario ? "/acceso?seleccionar=1" : "/acceso"}
            className="rounded-lg border border-white/25 px-3 py-2 text-sm font-medium hover:bg-white/10">
            {usuario ? "Mi cuenta" : "Entrar"}
          </Link>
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
        {proyectos.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pt-10" aria-labelledby="titulo-proyectos">
            <h2 id="titulo-proyectos" className="font-display text-2xl font-semibold text-brand-950">
              Proyectos de la constructora
            </h2>
            <p className="mt-1 text-sm text-slate-500">Obras propias, con avance y precios al día.</p>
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
                <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hola, busco un inmueble. ¿Me pueden ayudar?")}`}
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

        <section className="mx-auto max-w-6xl px-4 pt-14" aria-labelledby="titulo-razones">
          <h2 id="titulo-razones" className="font-display text-2xl font-semibold text-brand-950">Por qué elegirnos</h2>
          <ul className="mt-4 grid gap-px overflow-hidden rounded-xl border border-[#e2e6ec] bg-[#e2e6ec] sm:grid-cols-3">
            {RAZONES.map(({ Icono, titulo, texto }) => (
              <li key={titulo} className="bg-white p-5">
                <Icono className="text-gold-600" size={22} aria-hidden="true" />
                <h3 className="mt-3 font-semibold text-brand-950">{titulo}</h3>
                <p className="mt-1 text-sm text-slate-600">{texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="flex flex-col gap-4 rounded-2xl border border-[#e2e6ec] bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="font-display text-xl font-semibold text-brand-950">¿Quieres vender o alquilar tu inmueble?</h2>
              <p className="mt-1 max-w-[52ch] text-sm text-slate-600">
                Nos envías los datos y fotos en 3 minutos. Lo verificamos y lo publicamos por ti.
              </p>
            </div>
            <Link href="/publicar" className="btn-primary shrink-0 justify-center px-6 py-3">
              Publicar mi inmueble <FiArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-brand-950 text-sm text-brand-100/80">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <p className="font-display text-base font-semibold text-white">BOLIVIA MARKET</p>
            <p className="mt-1 max-w-[36ch]">Constructora y bienes raíces. Proyectos propios e inmuebles verificados en toda Bolivia.</p>
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer"
              className="mt-4 inline-block font-medium text-white hover:underline">
              WhatsApp +591 69356292
            </a>
          </div>
          <nav aria-label="Inmuebles" className="space-y-2">
            <p className="font-medium text-white">Inmuebles</p>
            <Link href="/?operacion=venta#inmuebles" className="block hover:text-white">Comprar</Link>
            <Link href="/?operacion=alquiler#inmuebles" className="block hover:text-white">Alquilar</Link>
            <Link href="/?operacion=anticretico#inmuebles" className="block hover:text-white">Anticrético</Link>
            <Link href="/mapa" className="block hover:text-white">Buscar en el mapa</Link>
          </nav>
          <nav aria-label="Empresa" className="space-y-2">
            <p className="font-medium text-white">Más</p>
            <Link href="/publicar" className="block hover:text-white">Publicar mi inmueble</Link>
            <Link href="/trabaja" className="block hover:text-white">Trabaja con nosotros</Link>
            <Link href={usuario ? "/acceso?seleccionar=1" : "/acceso"} className="block hover:text-white">
              {usuario ? "Mi cuenta" : "Entrar"}
            </Link>
          </nav>
        </div>
        <p className="mx-auto max-w-6xl border-t border-white/10 px-4 py-4 text-xs text-brand-100/50">
          © {new Date().getFullYear()} Bolivia Market
        </p>
      </footer>

      <ChatPublico />
    </div>
  );
}
