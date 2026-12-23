import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { leerCambio } from "@/lib/http-json";

// Lee el JSON de un cambio hecho por el administrador (sesión,
// mismo origen, JSON y tamaño limitado). { datos } o { respuesta }.
export async function leerAdminCambio(request, limite) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value))) {
    return { respuesta: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  }

  return leerCambio(request, limite);
}

// Lo mismo y además lo valida con zod.
export async function leerAdminJson(request, validador, mensaje) {
  const { datos, respuesta } = await leerAdminCambio(request);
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
