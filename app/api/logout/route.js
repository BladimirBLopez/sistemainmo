import { NextResponse } from "next/server";
import { COOKIE_NAME, COOKIE_OPTIONS } from "@/lib/auth";
import { revocarSesionAdmin } from "@/lib/auth-admin";

export const runtime = "nodejs";

export async function POST(request) {
  if (
    request.headers.get("origin") !==
    new URL(request.url).origin
  ) {
    return NextResponse.json(
      { error: "Origen no permitido" },
      { status: 403 }
    );
  }

  try {
    const token = request.cookies.get(
      COOKIE_NAME
    )?.value;

    await revocarSesionAdmin(token);

    const respuesta = NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );

    respuesta.cookies.set(COOKIE_NAME, "", {
      ...COOKIE_OPTIONS,
      maxAge: 0
    });

    return respuesta;
  } catch (error) {
    console.error(
      "logout admin:",
      error?.code
    );

    return NextResponse.json(
      { error: "No se pudo cerrar la sesion" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" }
      }
    );
  }
}
