import ChatPublico from "@/components/ChatPublico";
import Link from "next/link";
import {
  normalizarFiltros,
  buscarPropiedadesPublicas
} from "@/lib/propiedades-publicas";
import InicioMapa from "@/components/InicioMapa";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }) {
  const parametros = searchParams ? await searchParams : {};

  const filtros = normalizarFiltros(parametros);

  const {
    q: busqueda,
    operacion,
    tipo
  } = filtros;

  const resultado = await buscarPropiedadesPublicas(
    filtros,
    { limite: 60 }
  );

  const propiedades = resultado.items;

  return (
    <main className="bg-slate-50">
      <h1 className="sr-only">Propiedades en venta, alquiler y anticrético en Bolivia</h1>
      <InicioMapa q={busqueda} operacion={operacion} tipo={tipo} filtros={filtros} total={resultado.total}
        propiedadesIniciales={propiedades}
      >
      
      {/* ── Sección Inversionistas ── */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 px-5 py-20 text-white">
        <div className="mx-auto max-w-5xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-400">
            Oportunidad de inversión
          </p>
          <h2 className="mt-4 text-3xl font-black md:text-4xl">
            Invierte con nosotros
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-300">
            Participa en proyectos inmobiliarios con rendimientos atractivos.
            Bolivia Market te ofrece transparencia, seguimiento en tiempo real
            y respaldo profesional en cada inversión.
          </p>

          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-700 bg-slate-800/60 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-2xl">📊</div>
              <h3 className="mt-4 text-lg font-bold text-white">Seguimiento digital</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Monitorea tu inversión, rendimientos y movimientos desde tu portal personal.</p>
            </div>
            <div className="rounded-2xl border border-slate-700 bg-slate-800/60 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-2xl">🏗️</div>
              <h3 className="mt-4 text-lg font-bold text-white">Proyectos reales</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Inversiones respaldadas por proyectos de construcción en desarrollo con documentación completa.</p>
            </div>
            <div className="rounded-2xl border border-slate-700 bg-slate-800/60 p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-2xl">🔒</div>
              <h3 className="mt-4 text-lg font-bold text-white">Transparencia total</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Contratos claros, reportes periódicos y acceso directo al equipo de gestión.</p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link href="/invertir" className="rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-900 transition hover:bg-amber-400">
              Quiero invertir
            </Link>
            <a href="https://wa.me/59169356292" target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-600 px-8 py-3 text-sm font-semibold text-slate-300 transition hover:border-amber-500 hover:text-amber-400">
              Solicitar información
            </a>
          </div>
          <p className="mt-4 text-xs text-slate-500">Las inversiones están sujetas a términos y condiciones. Contacta a nuestro equipo para más detalles.</p>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-800 bg-slate-950 px-5 py-10 text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 md:flex-row md:justify-between">
          <div className="text-center md:text-left">
            <p className="text-lg font-bold text-white">BOLIVIA MARKET</p>
            <p className="mt-1 text-xs">Constructora &amp; Bienes Raíces</p>
          </div>
          <div className="flex flex-wrap justify-center gap-6 text-sm">
            <Link href="/" className="transition hover:text-white">Propiedades</Link>
            <Link href="/publicar" className="transition hover:text-white">Publicar mi propiedad</Link>
            <Link href="/trabaja" className="transition hover:text-white">Trabaja con nosotros</Link>
            <Link href="/acceso" className="transition hover:text-white">Mi acceso</Link>
          </div>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Bolivia Market. Todos los derechos reservados.</p>
        </div>
      </footer>
    </InicioMapa>
      <ChatPublico modoMapa />
    </main>
  );
}
