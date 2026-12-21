
import Link from "next/link";
import { Encabezado, Filtros } from "@/components/ui";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";

export const dynamic = "force-dynamic";

const etiquetas = {
  propietario: "Propietario",
  comprador: "Comprador",
  arrendatario: "Arrendatario",
  buscador: "Buscador",
  vendedor: "Vendedor",
  otro: "Otro"
};

export default async function MisClientes({ searchParams }) {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect("/acceso");

  const parametros = searchParams ? await searchParams : {};
  const q = typeof parametros.q === "string"
    ? parametros.q.trim().slice(0, 100)
    : "";

  const roles = Object.keys(etiquetas);
  const rolSolicitado = typeof parametros.rol === "string"
    ? parametros.rol
    : "";
  const rol = roles.includes(rolSolicitado) ? rolSolicitado : "";
  const patron = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const clientes = await sql`
    SELECT
      c.id, c.nombre_completo, c.telefono,
      c.email, c.roles, c.ciudad, c.estado
    FROM public.agente_clientes ac
    JOIN public.clientes c ON c.id = ac.cliente_id
    WHERE ac.agente_id = ${agente.id}
      AND (
        ${q} = ''
        OR c.nombre_completo ILIKE ${patron}
        OR c.telefono ILIKE ${patron}
        OR COALESCE(c.email, '') ILIKE ${patron}
      )
      AND (${rol} = '' OR ${rol} = ANY(c.roles))
    ORDER BY c.creado_en DESC
    LIMIT 200
  `;

  return (
    <main className="p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <Encabezado
          titulo="Mis clientes"
          descripcion="Los clientes que tienes asignados."
        />

        <Filtros
          busqueda={q}
          placeholder="Nombre, teléfono o correo"
          activos={rol ? 1 : 0}
          limpiar="/agente/clientes"
        >
          <select name="rol" defaultValue={rol} className="input" aria-label="Perfil">
            <option value="">Todos los perfiles</option>
            {roles.map(r => (
              <option key={r} value={r}>{etiquetas[r]}</option>
            ))}
          </select>
        </Filtros>

        <section className="card divide-y divide-[#eef1f5] !py-1">
          <p className="py-3 text-sm text-slate-500">
            {clientes.length} {clientes.length === 1 ? "cliente" : "clientes"}
          </p>

          {clientes.map(c => (
            <Link
              key={String(c.id)}
              href={`/agente/clientes/${c.id}`}
              className="block py-3.5 hover:bg-brand-50/40"
            >
              <p className="font-display text-base font-semibold text-brand-950">{c.nombre_completo}</p>
              <p className="mt-1 text-sm text-slate-500">
                {c.telefono}{c.email ? ` · ${c.email}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {c.roles.map(r => (
                  <span key={r} className="badge-brand">
                    {etiquetas[r] || r}
                  </span>
                ))}
                <span className={`${c.estado === "activo" ? "badge-ok" : "badge-neutral"} capitalize`}>
                  {c.estado}
                </span>
              </div>
            </Link>
          ))}

          {clientes.length === 0 && (
            <p className="p-8 text-center text-sm text-slate-500">
              No tienes clientes asignados con esta búsqueda.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
