import ChatPublico from "@/components/ChatPublico";
import Link from "next/link";
import {
  normalizarFiltros,
  buscarPropiedadesPublicas
} from "@/lib/propiedades-publicas";
import { listarProyectosPublicos } from "@/lib/proyectos-publicos";
import InicioMapa from "@/components/InicioMapa";

export const dynamic = "force-dynamic";

const WHATSAPP = "59169356292";

export default async function Home({ searchParams }) {
  const parametros = searchParams ? await searchParams : {};
  const filtros = normalizarFiltros(parametros);
  const { q: busqueda, operacion, tipo } = filtros;
  const hayFiltros = Boolean(busqueda || operacion || tipo);

  const [resultado, proyectos] = await Promise.all([
    buscarPropiedadesPublicas(filtros, { limite: 60 }),
    // Los proyectos se muestran al entrar, no al filtrar una busqueda.
    hayFiltros ? [] : listarProyectosPublicos().catch(error => {
      console.error("Proyectos publicos:", error?.code);
      return [];
    })
  ]);

  return (
    <main className="bg-slate-50">
      <h1 className="sr-only">Propiedades en venta, alquiler y anticrético en Bolivia</h1>
      <InicioMapa
        q={busqueda}
        operacion={operacion}
        tipo={tipo}
        filtros={filtros}
        total={resultado.total}
        propiedadesIniciales={resultado.items}
        proyectos={proyectos}
      >
        <section className="border-t border-[#e2e6ec] bg-white px-4 py-6">
          <h2 className="section-title">¿Tienes un inmueble para vender o alquilar?</h2>
          <p className="mt-1 max-w-[55ch] text-sm text-slate-600">
            Lo revisamos, lo fotografiamos y lo publicamos por ti. Sigues todo desde tu cuenta.
          </p>
          <Link href="/publicar" className="btn-primary mt-4">Publicar mi inmueble</Link>
        </section>

        <footer className="border-t border-[#e2e6ec] bg-brand-950 px-4 py-8 text-sm text-brand-100/80">
          <p className="font-display text-base font-semibold text-white">BOLIVIA MARKET</p>
          <p className="mt-0.5">Constructora y bienes raíces</p>

          <nav className="mt-5 grid grid-cols-2 gap-2" aria-label="Enlaces">
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="hover:text-white">
              WhatsApp +591 69356292
            </a>
            <Link href="/publicar" className="hover:text-white">Publicar mi inmueble</Link>
            <Link href="/trabaja" className="hover:text-white">Trabaja con nosotros</Link>
            <Link href="/acceso" className="hover:text-white">Entrar</Link>
          </nav>

          <p className="mt-6 text-xs text-brand-100/50">© {new Date().getFullYear()} Bolivia Market</p>
        </footer>
      </InicioMapa>
      <ChatPublico modoMapa />
    </main>
  );
}
