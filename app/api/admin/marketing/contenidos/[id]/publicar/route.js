import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { publicarContenido } from "@/lib/marketing/publicar-contenido";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const responder = (cuerpo, status = 200) =>
  NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request, { params }) {
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!(await verificarSesion(token))) return responder({ error: "No autorizado" }, 401);

  if (request.headers.get("origin") !== new URL(request.url).origin)
    return responder({ error: "Solicitud no permitida" }, 403);

  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(String(id))) return responder({ error: "Contenido inválido" }, 400);

  const r = await publicarContenido(id);
  return r.ok
    ? responder({ ok: true, url: r.url })
    : responder({ error: r.error }, r.status);
}
