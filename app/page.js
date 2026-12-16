import ChatPublico from "@/components/ChatPublico";
import Link from "next/link";
import Image from "next/image";
import { sql } from "@/lib/db";
import BotonMapa from "@/components/BotonMapa";

export const dynamic = "force-dynamic";

const tipos = [
  "Casa",
  "Departamento",
  "Terreno",
  "Local comercial",
  "Oficina",
  "Galpon",
  "Quinta",
  "Otro"
];

const operaciones = [
  ["venta", "Venta"],
  ["alquiler", "Alquiler"],
  ["anticretico", "Anticrético"]
];

function etiquetaOperacion(valor) {
  return operaciones.find(([clave]) => clave === valor)?.[1] || valor;
}

function formatoPrecio(precio, moneda) {
  if (precio == null) return "Consultar precio";

  const numero = Number(precio);
  if (!Number.isFinite(numero)) return "Consultar precio";

  const valor = numero.toLocaleString("es-BO", {
    maximumFractionDigits: 2
  });

  return `${moneda === "BOB" ? "Bs" : moneda || ""} ${valor}`;
}

export default async function Home({ searchParams }) {
  const parametros = searchParams ? await searchParams : {};

  const leer = campo =>
    typeof parametros[campo] === "string"
      ? parametros[campo].trim()
      : "";

  const busqueda = leer("q").slice(0, 100);
  const operacionSolicitada = leer("operacion");
  const tipoSolicitado = leer("tipo");

  const operacion = operaciones.some(
    ([valor]) => valor === operacionSolicitada
  ) ? operacionSolicitada : "";

  const tipo = tipos.includes(tipoSolicitado)
    ? tipoSolicitado
    : "";

  const patron = `%${busqueda.replace(/[\\%_]/g, "\\$&")}%`;

  const propiedades = await sql`
    SELECT
      p.id,
      p.titulo,
      p.tipo,
      p.departamento,
      p.ciudad,
      p.zona,
      o.tipo_operacion,
      o.precio::text AS precio,
      o.moneda,
      p.dormitorios,
      p.banos,
      p.parqueos,
      (
        SELECT i.secure_url
        FROM public.propiedad_imagenes i
        WHERE i.propiedad_id = p.id
        ORDER BY i.es_portada DESC, i.orden, i.id
        LIMIT 1
      ) AS portada_url
    FROM public.propiedades p
    INNER JOIN LATERAL (
      SELECT x.tipo_operacion, x.precio, x.moneda
      FROM public.propiedad_operaciones x
      WHERE x.propiedad_id = p.id AND x.activa
        AND x.tipo_operacion IN ('venta', 'alquiler', 'anticretico')
        AND (${operacion} = '' OR x.tipo_operacion = ${operacion})
      ORDER BY x.es_principal DESC, x.id
      LIMIT 1
    ) o ON TRUE
    WHERE p.estado_publicacion = 'publicada'
      AND p.estado_comercial = 'disponible'
      AND (${tipo} = '' OR p.tipo = ${tipo})
      AND (
        ${busqueda} = ''
        OR p.titulo ILIKE ${patron}
        OR COALESCE(p.departamento, '') ILIKE ${patron}
        OR COALESCE(p.ciudad, '') ILIKE ${patron}
        OR COALESCE(p.zona, '') ILIKE ${patron}
      )
    ORDER BY p.creado_en DESC
    LIMIT 60
  `;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <Link href="/" className="text-2xl font-black tracking-tight text-slate-900">
            BOLIVIA MARKET<span className="text-brand-600">.</span>
          </Link>

          <span className="text-sm font-medium text-slate-500">
            Mercado inmobiliario
          </span>
        </div>
      </header>

      <section className="bg-slate-950 px-5 py-16 text-white md:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-300">
            Tu próximo inmueble comienza aquí
          </p>

          <h1 className="mt-4 max-w-3xl text-4xl font-black leading-tight md:text-6xl">
            Encuentra el lugar ideal para tu próxima etapa.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
            Explora propiedades para comprar, alquilar o adquirir
            mediante anticrético.
          </p>
        </div>
      </section>

      <section className="relative mx-auto -mt-6 max-w-7xl px-5">
        <form
          method="GET"
          action="/"
          className="grid gap-3 rounded-2xl bg-white p-4 shadow-xl md:grid-cols-4 md:p-5"
        >
          <input
            name="q"
            type="search"
            defaultValue={busqueda}
            placeholder="Ciudad, zona o inmueble..."
            className="input"
          />

          <select
            name="operacion"
            defaultValue={operacion}
            className="input"
          >
            <option value="">Todas las operaciones</option>
            {operaciones.map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>{etiqueta}</option>
            ))}
          </select>

          <select
            name="tipo"
            defaultValue={tipo}
            className="input"
          >
            <option value="">Todos los inmuebles</option>
            {tipos.map(valor => (
              <option key={valor} value={valor}>{valor}</option>
            ))}
          </select>

          <button
            type="submit"
            className="btn-primary min-h-[2.75rem]"
          >
            Buscar propiedades
          </button>
        </form>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-brand-600">
              INVENTARIO PUBLICADO
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              Propiedades disponibles
            </h2>
          </div>

          <p className="text-sm text-slate-500">
            {propiedades.length} resultados
          </p>

          <BotonMapa operacion={operacion} tipo={tipo} />
        </div>

        {propiedades.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
            <h3 className="text-xl font-bold text-slate-800">
              No hay propiedades disponibles con estos filtros.
            </h3>
            <p className="mt-3 text-sm text-slate-500">
              Las propiedades aparecerán aquí cuando sean publicadas
              desde el administrador.
            </p>
            <Link href="/" className="mt-5 inline-block font-semibold text-brand-600">
              Ver todas las propiedades
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {propiedades.map(propiedad => (
              <Link
                key={String(propiedad.id)}
                href={`/propiedad/${propiedad.id}`}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                  {propiedad.portada_url ? (
                    <Image
                      src={propiedad.portada_url}
                      alt={propiedad.titulo}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-slate-400">
                      Sin fotografía
                    </div>
                  )}

                  <span className="absolute left-3 top-3 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white">
                    {etiquetaOperacion(propiedad.tipo_operacion)}
                  </span>
                </div>

                <div className="p-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    {propiedad.tipo}
                  </p>

                  <h3 className="mt-2 line-clamp-2 text-lg font-bold text-slate-900">
                    {propiedad.titulo}
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {[propiedad.zona, propiedad.ciudad, propiedad.departamento]
                      .filter(Boolean).join(", ") || "Ubicación no registrada"}
                  </p>

                  <p className="mt-5 text-2xl font-black text-brand-700">
                    {formatoPrecio(propiedad.precio, propiedad.moneda)}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                    {propiedad.dormitorios != null && (
                      <span>{propiedad.dormitorios} dormitorios</span>
                    )}
                    {propiedad.banos != null && (
                      <span>{propiedad.banos} baños</span>
                    )}
                    {propiedad.parqueos != null && (
                      <span>{propiedad.parqueos} parqueos</span>
                    )}
                  </div>

                  <p className="mt-4 text-sm font-bold text-brand-600">
                    Ver propiedad →
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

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
            <Link href="/inversionista/login" className="rounded-xl bg-amber-500 px-8 py-3 text-sm font-bold text-slate-900 transition hover:bg-amber-400">
              Acceder como inversionista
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
            <Link href="/cliente/login" className="transition hover:text-white">Portal clientes</Link>
            <Link href="/inversionista/login" className="transition hover:text-white">Inversionistas</Link>
          </div>
          <p className="text-xs text-slate-500">© {new Date().getFullYear()} Bolivia Market. Todos los derechos reservados.</p>
        </div>
      </footer>
    <ChatPublico />
    </main>
  );
}
