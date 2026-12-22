import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FiHome, FiSearch, FiPlus } from "react-icons/fi";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Filtros } from "@/components/ui";
import TarjetaInteractiva from "@/components/admin/TarjetaInteractiva";
import TarjetaPropiedad from "@/components/TarjetaPropiedad";
import { sql } from "@/lib/db";
import { TIPOS as tipos } from "@/lib/tipos-propiedad";

export const dynamic = "force-dynamic";

export default async function PropiedadesPage({ searchParams }) {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!(await verificarSesion(token))) {
    redirect("/acceso");
  }

  const parametros = searchParams ? await searchParams : {};

  const leer = (campo) =>
    typeof parametros[campo] === "string"
      ? parametros[campo].trim()
      : "";

  const busqueda = leer("q").slice(0, 100);
  const porRevisar = leer("revisar") === "1";
  const ficha = leer("ficha");
  const tipoSolicitado = leer("tipo");
  const tipo = tipos.includes(tipoSolicitado) ? tipoSolicitado : "";

  const operacionSolicitada = leer("operacion");
  const operacion = ["venta", "alquiler", "anticretico"].includes(operacionSolicitada)
    ? operacionSolicitada
    : "";

  const estadosConsulta = await sql`
    SELECT DISTINCT BTRIM(estado_comercial) AS estado
    FROM public.propiedades
    WHERE estado_comercial IS NOT NULL
      AND BTRIM(estado_comercial) <> ''
    ORDER BY estado
  `;

  const estados = estadosConsulta
    .map(fila => fila.estado)
    .filter(Boolean);

  const estadoSolicitado = leer("estado");
  const estado = estadoSolicitado === "__SIN_ESTADO__" ||
    estados.includes(estadoSolicitado)
      ? estadoSolicitado
      : "";

  const monedaSolicitada = leer("moneda");
  const moneda = ["USD", "BOB"].includes(monedaSolicitada)
    ? monedaSolicitada
    : "";

  const validarPrecio = valor =>
    valor === "" || /^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(valor);

  let precioMin = leer("precio_min");
  let precioMax = leer("precio_max");
  let errorFiltro = "";

  if (!validarPrecio(precioMin)) {
    precioMin = "";
    errorFiltro = "El precio mínimo no tiene un formato válido.";
  }

  if (!validarPrecio(precioMax)) {
    precioMax = "";
    errorFiltro = errorFiltro ||
      "El precio máximo no tiene un formato válido.";
  }

  if (
    precioMin &&
    precioMax &&
    Number(precioMin) > Number(precioMax)
  ) {
    precioMin = "";
    precioMax = "";
    errorFiltro = "El precio mínimo no puede superar el máximo.";
  }

  const hayFiltros = Boolean(
    busqueda || tipo || operacion || estado || precioMin || precioMax
  );

  const [{ pendientes }] = await sql`
    SELECT count(*)::int AS pendientes
    FROM public.propiedades
    WHERE estado_publicacion = 'pendiente'
  `;

  const patronBusqueda =
    `%${busqueda.replace(/[\\%_]/g, "\\$&")}%`;

  const propiedades = await sql`
    SELECT
      p.id, p.titulo, p.tipo, p.ciudad,
      p.zona, p.estado_publicacion,
      p.tipo_operacion, p.precio,
      p.moneda, p.estado_comercial,
      (
        SELECT i.secure_url
        FROM public.propiedad_imagenes AS i
        WHERE i.propiedad_id = p.id
          AND i.es_portada = TRUE
        LIMIT 1
      ) AS portada_url,
      (SELECT count(*) FROM public.propiedad_vistas v
        WHERE v.propiedad_id = p.id)::int AS vistas_total,
      (SELECT count(*) FROM public.propiedad_vistas v
        WHERE v.propiedad_id = p.id
          AND v.dia >= (now() AT TIME ZONE 'America/La_Paz')::date - 6
      )::int AS vistas_semana,
      (SELECT count(*) FROM public.leads l
        WHERE l.propiedad_id = p.id)::int AS consultas,
      p.dormitorios, p.banos,
      COALESCE(p.superficie_construida_m2, p.superficie_terreno_m2)::text AS superficie,
      p.creado_en
    FROM public.propiedades AS p
    WHERE
      (
        ${busqueda} = ''
        OR p.titulo ILIKE ${patronBusqueda}
        OR COALESCE(p.ciudad, '') ILIKE ${patronBusqueda}
        OR COALESCE(p.zona, '') ILIKE ${patronBusqueda}
      )
      AND (NOT ${porRevisar}::boolean OR p.estado_publicacion = 'pendiente')
      AND (${tipo} = '' OR p.tipo = ${tipo})
      AND (${operacion} = '' OR p.tipo_operacion = ${operacion})
      AND (
        ${estado} = ''
        OR (
          ${estado} = '__SIN_ESTADO__'
          AND NULLIF(BTRIM(p.estado_comercial), '') IS NULL
        )
        OR BTRIM(p.estado_comercial) = ${estado}
      )
      AND (
        NULLIF(${precioMin}, '') IS NULL
        OR (
          (${moneda} = '' OR p.moneda = ${moneda})
          AND p.precio >= NULLIF(${precioMin}, '')::numeric
        )
      )
      AND (
        NULLIF(${precioMax}, '') IS NULL
        OR (
          (${moneda} = '' OR p.moneda = ${moneda})
          AND p.precio <= NULLIF(${precioMax}, '')::numeric
        )
      )
    ORDER BY p.creado_en DESC
    LIMIT 100
  `;

  return (
    <PanelShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <Encabezado
          titulo="Inmuebles"
          descripcion="Tu inventario: lo que está en venta, alquiler o anticrético."
          accion={{ href: "/admin/propiedades/nueva", texto: "Nuevo" }}
        />

        {pendientes > 0 && (
          <Link
            href={porRevisar ? "/admin/propiedades" : "/admin/propiedades?revisar=1"}
            className="alert alert-warn flex items-center justify-between gap-3"
          >
            <span>
              <strong>{pendientes}</strong> {pendientes === 1 ? "propiedad enviada por un dueño espera" : "propiedades enviadas por dueños esperan"} revisión.
            </span>
            <span className="font-semibold underline">{porRevisar ? "Ver todas" : "Revisar"}</span>
          </Link>
        )}

        <Filtros
          accion="/admin/propiedades"
          busqueda={busqueda}
          placeholder="Título, ciudad o zona"
          activos={[tipo, operacion, estado, precioMin, precioMax, moneda].filter(Boolean).length}
          limpiar="/admin/propiedades"
        >
          <select name="tipo" defaultValue={tipo} className="input" aria-label="Tipo de inmueble">
            <option value="">Todos los tipos</option>
            {tipos.map(valor => (
              <option key={valor} value={valor}>{valor}</option>
            ))}
          </select>

          <select name="operacion" defaultValue={operacion} className="input" aria-label="Operación">
            <option value="">Todas las operaciones</option>
            <option value="venta">Venta</option>
            <option value="alquiler">Alquiler</option>
            <option value="anticretico">Anticrético</option>
          </select>

          <select name="estado" defaultValue={estado} className="input capitalize" aria-label="Estado comercial">
            <option value="">Todos los estados</option>
            <option value="__SIN_ESTADO__">Sin estado</option>
            {estados.map(valor => (
              <option key={valor} value={valor}>{valor}</option>
            ))}
          </select>

          <select name="moneda" defaultValue={moneda} className="input" aria-label="Moneda del rango de precio">
            <option value="">Cualquier moneda</option>
            <option value="BOB">Bolivianos (Bs)</option>
            <option value="USD">Dólares ($us)</option>
          </select>

          <input name="precio_min" type="number" min="0" step="0.01" defaultValue={precioMin} placeholder="Precio desde" aria-label="Precio mínimo" className="input" />
          <input name="precio_max" type="number" min="0" step="0.01" defaultValue={precioMax} placeholder="Precio hasta" aria-label="Precio máximo" className="input" />
        </Filtros>

        {errorFiltro && (
          <p role="alert" className="alert alert-bad">{errorFiltro}</p>
        )}

        {propiedades.length === 0 && !hayFiltros ? (
          <section className="card flex flex-col items-center py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <FiHome size={30} />
            </span>
            <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
              Aún no hay propiedades
            </h3>
            <p className="mt-2 max-w-sm text-sm text-slate-500">
              Registra la primera para empezar a construir tu inventario.
            </p>
            <Link
              href="/admin/propiedades/nueva"
              className="btn-primary mt-6 inline-flex items-center gap-2"
            >
              <FiPlus size={18} /> Nuevo inmueble
            </Link>
          </section>
        ) : propiedades.length === 0 ? (
          <section className="card flex flex-col items-center py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <FiSearch size={28} />
            </span>
            <h3 className="mt-5 font-display text-lg font-bold text-slate-900">
              No encontramos propiedades
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Prueba cambiando los filtros o limpiando la búsqueda.
            </p>
            <Link href="/admin/propiedades" className="btn-primary mt-6">
              Ver todo el inventario
            </Link>
          </section>
        ) : (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {hayFiltros ? "Resultados de búsqueda" : "Inventario registrado"}
              </h3>
              <span className="badge-brand">
                {propiedades.length} {propiedades.length === 1 ? "propiedad" : "propiedades"}
                {propiedades.length === 100 ? " (máximo por consulta)" : ""}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {propiedades.map((propiedad) => (
                <TarjetaInteractiva
                  key={String(propiedad.id)}
                  id={String(propiedad.id)}
                  titulo={propiedad.titulo}
                  className="block h-full min-w-0 rounded-2xl"
                  abiertaInicial={ficha === String(propiedad.id)}
                  paramUrl="ficha"
                >
                  <TarjetaPropiedad propiedad={propiedad} />
                </TarjetaInteractiva>
              ))}
            </div>
          </section>
        )}
      </div>
    </PanelShell>
  );
}
