import {
  destinoAccesoComercial
} from "@/lib/autorizacion-usuario";

import Link from "next/link";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { obtenerAgenteDeCookies } from "@/lib/autorizacion-agente";
import FormularioCliente from "@/components/admin/FormularioCliente";

export const dynamic = "force-dynamic";

export default async function EditarClienteAgente({ params }) {
  const store = await cookies();
  const agente = await obtenerAgenteDeCookies(store);

  if (!agente) redirect(destinoAccesoComercial(store, "agente"));

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) notFound();

  const [cliente] = await sql`
    SELECT c.id, c.nombre_completo, c.telefono, c.telefono_secundario, c.email, c.tipo_documento, c.numero_documento, c.roles, c.departamento, c.ciudad, c.zona, c.direccion, c.notas, c.estado, c.creado_en, c.actualizado_en
    FROM public.clientes c
    WHERE c.id = ${id}
      AND EXISTS (
        SELECT 1
        FROM public.agente_clientes ac
        WHERE ac.agente_id = ${agente.id}
          AND ac.cliente_id = c.id
      )
    LIMIT 1
  `;

  if (!cliente) notFound();

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <Link
          href={`/agente/clientes/${id}`}
          className="inline-block text-sm font-semibold text-brand-600"
        >
          ← Volver a la ficha del cliente
        </Link>
        <FormularioCliente cliente={cliente} modo="agente" />
      </div>
    </main>
  );
}
