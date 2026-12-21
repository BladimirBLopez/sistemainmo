import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { leerCambio } from "@/lib/panel/actor";

// Lee y valida el JSON de un cambio hecho por el administrador.
// Devuelve { datos } o { respuesta } con el error listo.
export async function leerAdminJson(request, validador, mensaje) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value))) {
    return { respuesta: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  }

  const { datos, respuesta } = await leerCambio(request);
  if (respuesta) return { respuesta };

  const v = validador.safeParse(datos);

  if (!v.success) {
    return {
      respuesta: NextResponse.json(
        { error: mensaje, campo: v.error.issues[0]?.path?.[0] },
        { status: 400 }
      )
    };
  }

  return { datos: v.data };
}
