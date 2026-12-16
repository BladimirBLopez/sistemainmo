import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id))
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  try {
    const [lead] = await sql`
      SELECT id, cliente_id, nombre_contacto, telefono, telefono_norm, email,
             tipo_operacion, departamento, ciudad, zona
      FROM public.leads WHERE id = ${id}
    `;
    if (!lead) return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    if (lead.cliente_id)
      return NextResponse.json({ ok: true, cliente_id: String(lead.cliente_id), ya: true });

    let [cli] = await sql`
      SELECT id FROM public.clientes
      WHERE public.normalizar_telefono_bo(telefono) = ${lead.telefono_norm}
      ORDER BY id LIMIT 1
    `;
    let creado = false;
    if (!cli) {
      const op = String(lead.tipo_operacion || "").toLowerCase();
      const rol = op.startsWith("alquil") ? "arrendatario"
        : op.startsWith("compra") ? "comprador" : "buscador";
      const nombre = String(lead.nombre_contacto || "").trim();
      [cli] = await sql`
        INSERT INTO public.clientes
          (nombre_completo, telefono, email, roles, departamento, ciudad, zona, estado)
        VALUES (
          ${nombre.length >= 2 ? nombre : "Sin nombre"}, ${lead.telefono}, ${lead.email || null},
          ${[rol]}, ${lead.departamento || null}, ${lead.ciudad || null}, ${lead.zona || null},
          'activo'
        )
        RETURNING id
      `;
      creado = true;
    }

    await sql`
      UPDATE public.leads
      SET cliente_id = ${cli.id},
          convertido_en = COALESCE(convertido_en, NOW()),
          actualizado_en = NOW()
      WHERE id = ${id}
    `;
    await sql`
      INSERT INTO public.lead_actividades
        (lead_id, tipo, titulo, descripcion, estado, completado_en, creado_por_tipo)
      VALUES (
        ${id}, 'nota', 'Convertido en cliente',
        ${creado ? "Se creó un cliente nuevo." : "Se vinculó a un cliente que ya existía."},
        'completada', NOW(), 'admin'
      )
    `;
    return NextResponse.json({ ok: true, cliente_id: String(cli.id), creado });
  } catch (e) {
    console.error("leads/convertir:", e);
    return NextResponse.json({ error: "No se pudo convertir" }, { status: 503 });
  }
}
