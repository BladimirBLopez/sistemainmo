import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { leerJsonLimitado } from "@/lib/http-json";
import { cambiarClavePropia } from "@/lib/clave-usuario";
import { USUARIO_COOKIE_NAME, USUARIO_COOKIE_OPTIONS } from "@/lib/auth-usuario";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MENSAJES = {
  sin_sesion: [401, "Tu sesión terminó. Vuelve a entrar."],
  clave_corta: [400, "La nueva contraseña debe tener al menos 15 caracteres."],
  limite: [429, "Demasiados intentos. Espera 15 minutos."],
  actual_incorrecta: [400, "Tu contraseña actual no es correcta."],
  igual: [400, "Elige una contraseña distinta a la anterior."]
};

// Crear o cambiar la propia contraseña (Mi cuenta y primer ingreso).
export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origen no permitido" }, { status: 403 });
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
    return NextResponse.json({ error: "Se requiere JSON" }, { status: 415 });
  }

  const lectura = await leerJsonLimitado(request, 2048);
  if (!lectura.ok) return NextResponse.json({ error: "Solicitud incorrecta" }, { status: lectura.status });

  try {
    const r = await cambiarClavePropia(await cookies(), lectura.datos);
    if (r.estado !== "ok") {
      const [status, error] = MENSAJES[r.estado] ?? [503, "No se pudo completar. Intenta de nuevo."];
      return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
    }
    const respuesta = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    respuesta.cookies.set(USUARIO_COOKIE_NAME, r.token, USUARIO_COOKIE_OPTIONS);
    return respuesta;
  } catch (fallo) {
    console.error("cambio_clave:", fallo?.code, fallo?.message);
    return NextResponse.json({ error: "No se pudo completar. Intenta de nuevo." }, { status: 503 });
  }
}
