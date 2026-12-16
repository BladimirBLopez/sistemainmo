import { NextResponse } from "next/server";
import {
  PORTAL,
  PORTAL_COOKIE_OPTIONS,
  revocarSesionPortal
} from "@/lib/auth-portal";

export const runtime = "nodejs";

export async function POST(request) {
  const origen = request.headers.get("origin");
  if (!origen || origen !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Solicitud no permitida" }, { status: 403 });
  }

  const cookie = PORTAL.inversionista.cookie;
  const token = request.cookies.get(cookie)?.value;
  let revocada = true;

  try {
    if (token) await revocarSesionPortal("inversionista", token);
  } catch (e) {
    revocada = false;
    console.error("logout inversionista:", e?.message);
  }

  const respuesta = NextResponse.json(
    revocada ? { ok: true } : { error: "No se pudo cerrar la sesión en el servidor." },
    { status: revocada ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
  respuesta.cookies.set(cookie, "", { ...PORTAL_COOKIE_OPTIONS, maxAge: 0 });
  return respuesta;
}
