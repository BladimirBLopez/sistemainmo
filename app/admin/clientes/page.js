import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import PanelShell from "@/components/admin/PanelShell";
import { Encabezado, Filtros, Indicadores, Vacio } from "@/components/ui";

export const dynamic = "force-dynamic";

const etiquetas = {
  propietario: "Propietario",
  comprador: "Comprador",
  arrendatario: "Arrendatario",
  buscador: "Buscador",
  vendedor: "Vendedor",
  contratista: "Contratista",
  proveedor: "Proveedor",
  otro: "Otro"
};

export default async function ClientesPage({ searchParams }) {
  const cookieStore = await cookies();

  if (!(await verificarSesion(cookieStore.get(COOKIE_NAME)?.value))) {
    redirect("/acceso");
  }

  const parametros = searchParams ? await searchParams : {};
  const q = typeof parametros.q === "string"
    ? parametros.q.trim().slice(0, 100)
    : "";

  const roles = Object.keys(etiquetas);
  const rol = roles.includes(parametros.rol) ? parametros.rol : "";
  const estado = ["activo", "inactivo"].includes(parametros.estado)
    ? parametros.estado
    : "";

  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const clientes = await sql`
    SELECT
      c.id,
      c.nombre_completo,
      c.telefono,
      c.email,
      c.roles,
      c.ciudad,
      c.estado,
      c.creado_en,
      (
        SELECT COUNT(*)::int
        FROM public.cliente_propiedades cp
        WHERE cp.cliente_id = c.id
      ) AS propiedades_vinculadas
    FROM public.clientes c
    WHERE
      (
        ${q} = ''
        OR c.nombre_completo ILIKE ${patron}
        OR c.telefono ILIKE ${patron}
        OR COALESCE(c.email, '') ILIKE ${patron}
        OR COALESCE(c.numero_documento, '') ILIKE ${patron}
      )
      AND (${rol} = '' OR ${rol} = ANY(c.roles))
      AND (${estado} = '' OR c.estado = ${estado})
    ORDER BY c.creado_en DESC
    LIMIT 200
  `;

  const [res] = await sql`
    SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE estado = 'activo')::int AS activos,
      COUNT(*) FILTER (WHERE estado = 'inactivo')::int AS inactivos,
      COUNT(*) FILTER (WHERE creado_en >= NOW() - INTERVAL '30 days')::int AS nuevos
    FROM public.clientes
  `;

  return (
    <PanelShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <Encabezado
          titulo="Clientes"
          descripcion="Compradores, propietarios e inquilinos."
          accion={{ href: "/admin/clientes/nuevo", texto: "Nuevo" }}
        />

        <Indicadores items={[
          { titulo: "Total", valor: res.total, detalle: "Registrados" },
          { titulo: "Activos", valor: res.activos, detalle: "En seguimiento", tono: "ok" },
          { titulo: "Inactivos", valor: res.inactivos, detalle: "Sin movimiento", tono: "neutro" },
          { titulo: "Nuevos", valor: res.nuevos, detalle: "Últimos 30 días", tono: "alerta" }
        ]} />

        <Filtros
          busqueda={q}
          placeholder="Nombre, teléfono, correo o documento"
          activos={[rol, estado].filter(Boolean).length}
          limpiar="/admin/clientes"
        >
          <select name="rol" defaultValue={rol} className="input" aria-label="Perfil">
            <option value="">Todos los perfiles</option>
            {roles.map(r => (
              <option key={r} value={r}>{etiquetas[r]}</option>
            ))}
          </select>

          <select name="estado" defaultValue={estado} className="input" aria-label="Estado">
            <option value="">Todos los estados</option>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
          </select>
        </Filtros>

        <section className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">Lista</h2>
            <span className="text-sm text-slate-500">
              {clientes.length} {clientes.length === 1 ? "resultado" : "resultados"}
            </span>
          </div>

          {clientes.length === 0 ? (
            <Vacio
              titulo={q || rol || estado ? "Nada coincide con la búsqueda." : "Aún no hay clientes."}
              texto="También se crean solos cuando alguien publica su propiedad o compra."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {clientes.map(cliente => (
                <Link
                  key={String(cliente.id)}
                  href={`/admin/clientes/${cliente.id}`}
                  className="block rounded-xl p-4 transition hover:bg-slate-50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {cliente.nombre_completo}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {cliente.telefono}
                        {cliente.email ? ` · ${cliente.email}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {cliente.ciudad || "Ubicación no registrada"}
                        {" · "}
                        {cliente.propiedades_vinculadas} {Number(cliente.propiedades_vinculadas) === 1 ? "propiedad" : "propiedades"}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {cliente.roles.map(r => (
                        <span
                          key={r}
                          className="badge-brand"
                        >
                          {etiquetas[r] || r}
                        </span>
                      ))}
                      <span className={`${cliente.estado === "activo" ? "badge-ok" : "badge-neutral"} capitalize`}>
                        {cliente.estado}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </PanelShell>
  );
}
