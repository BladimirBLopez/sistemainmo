import { NextResponse } from "next/server";
import { leerAdminCambio } from "@/lib/api-admin";
import { validarDatosAgente } from "@/lib/validacion-agente";
import { sqlAuth as sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  const { respuesta, datos } = await leerAdminCambio(request, 8192);
  if (respuesta) return respuesta;

  const { id } = await params;

  if (!/^[1-9]\d{0,18}$/.test(id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const valido = validarDatosAgente(datos);
  if (valido.error) {
    return NextResponse.json({ error: valido.error }, { status: 400 });
  }
  const { nombre, email, telefono } = valido.datos;

  const estado = datos.estado;

  if (!["activo", "inactivo"].includes(estado)) {
    return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
  }

  try {
    const resultado = await sql`
      UPDATE public.agentes
      SET
        nombre_completo = ${nombre},
        email = ${email},
        telefono = ${telefono},
        estado = ${estado},
        actualizado_en = NOW()
      WHERE id = ${id}
      RETURNING id
    `;

    if (!resultado[0]) {
      return NextResponse.json({ error: "Agente no encontrado" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      id: String(resultado[0].id),
      mensaje: "Agente actualizado correctamente"
    });

  } catch (error) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Ese correo ya pertenece a otro agente" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "No se pudo actualizar el agente" },
      { status: 503 }
    );
  }
}
