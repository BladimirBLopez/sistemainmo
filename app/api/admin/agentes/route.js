import { NextResponse } from "next/server";
import { leerAdminCambio } from "@/lib/api-admin";
import { validarDatosAgente } from "@/lib/validacion-agente";
import { sqlAuth as sql } from "@/lib/db";
import { perfilPorActivar } from "@/lib/acceso-perfiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const { respuesta, datos } = await leerAdminCambio(request, 8192);
  if (respuesta) return respuesta;

  const valido = validarDatosAgente(datos);
  if (valido.error) {
    return NextResponse.json({ error: valido.error }, { status: 400 });
  }
  const { nombre, email, telefono } = valido.datos;

  try {
    const [agente] = await sql`
      INSERT INTO public.agentes (
        nombre_completo,
        email,
        telefono,
        estado
      )
      VALUES (
        ${nombre},
        ${email},
        ${telefono},
        'activo'
      )
      RETURNING id
    `;

    // El asesor queda listo para entrar con su Gmail.
    const aviso = await perfilPorActivar("agente", String(agente.id));

    return NextResponse.json({
      ok: true,
      id: String(agente.id),
      mensaje: "Agente registrado correctamente",
      aviso
    }, { status: 201 });

  } catch (error) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Ya existe un agente con ese correo electrónico" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "No se pudo registrar el agente" },
      { status: 503 }
    );
  }
}
