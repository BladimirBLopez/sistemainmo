import {
  obtenerSesionesAnteriores,
  cookiesComerciales,
  eliminarCookiesComerciales
} from "@/lib/auth-portal";
import { NextResponse } from "next/server";
import {
  passwordProcesable,
  verificarPassword
} from "@/lib/password";
import { sqlAuth as sql } from "@/lib/db";
import { leerJsonLimitado } from "@/lib/http-json";
import { obtenerIpHash, obtenerEmailHash } from "@/lib/login-ip";
import {
  reservarIntentoAgente,
  limpiarFallosAgente
} from "@/lib/agente-login-limite";
import {
  AGENTE_COOKIE_NAME,
  AGENTE_COOKIE_OPTIONS,
  crearSesionAgente
} from "@/lib/auth-agente";

export const runtime = "nodejs";

export async function POST(request) {
  const origen = request.headers.get("origin");

  if (!origen || origen !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Solicitud no permitida" },
      { status: 403 }
    );
  }

  try {
    const ipHash = obtenerIpHash(request);

    if (!(await reservarIntentoAgente(ipHash, 20))) {
      return NextResponse.json(
        { error: "Demasiados intentos. Intenta más tarde." },
        { status: 429 }
      );
    }

    const tipoContenido = request.headers.get("content-type") || "";

    if (!/^application\/json(?:\s*;|$)/i.test(tipoContenido)) {
      return NextResponse.json(
        { error: "Solicitud incorrecta" },
        { status: 415 }
      );
    }

    const lectura = await leerJsonLimitado(request, 8192);

    if (!lectura.ok) {
      return NextResponse.json(
        { error: "Solicitud incorrecta" },
        { status: lectura.status }
      );
    }

    const datos = lectura.datos;

    const email = typeof datos?.email === "string"
      ? datos.email.trim().toLowerCase()
      : "";

    const password = datos?.password;

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 180 ||
      !passwordProcesable(password)
    ) {
      return NextResponse.json(
        { error: "Credenciales incorrectas" },
        { status: 401 }
      );
    }

    const emailHash = obtenerEmailHash(email);

    if (!(await reservarIntentoAgente(emailHash, 5))) {
      return NextResponse.json(
        { error: "Demasiados intentos. Intenta más tarde." },
        { status: 429 }
      );
    }

    const [agente] = await sql`
      SELECT id, password_hash, estado, session_version
      FROM public.agentes a
      WHERE LOWER(email) = ${email}
      AND a.usuario_id IS NULL
      AND (to_jsonb(a)->>'acceso_central_desde') IS NULL
      LIMIT 1
    `;

    const claveCorrecta = await verificarPassword(
      password,
      agente?.password_hash
    );

    if (
      !agente ||
      agente.estado !== "activo" ||
      !claveCorrecta
    ) {
      return NextResponse.json(
        { error: "Credenciales incorrectas" },
        { status: 401 }
      );
    }

    const token = await crearSesionAgente(
      agente.id,
      agente.session_version,
      await obtenerSesionesAnteriores(request.cookies)
    );

    if (!token) {
      return NextResponse.json(
        { error: "Credenciales incorrectas" },
        { status: 401 }
      );
    }

    try {
      await limpiarFallosAgente(emailHash);
    } catch {
      console.error("agente login: limpieza_fallida");
    }


    const respuesta = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );

    eliminarCookiesComerciales(respuesta, cookiesComerciales());

    respuesta.cookies.set(
      AGENTE_COOKIE_NAME,
      token,
      AGENTE_COOKIE_OPTIONS
    );

    return respuesta;
  } catch {
    return NextResponse.json(
      { error: "Servicio temporalmente no disponible" },
      { status: 503 }
    );
  }
}
