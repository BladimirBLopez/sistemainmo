import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { obtenerAgenteDeRequest, agenteTienePropiedad } from "@/lib/autorizacion-agente";

const fallo = (error, status) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

const origenValido = r =>
  r.method === "GET" || r.headers.get("origin") === new URL(r.url).origin;

const idValido = id => /^[1-9]\d{0,17}$/.test(id);

export const conAdmin = fn => async (request, { params }) => {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);
  if (!origenValido(request)) return fallo("Origen no permitido", 403);
  const { id } = await params;
  if (!idValido(id)) return fallo("Propiedad inválida", 400);
  return fn(request, id, { agenteId: null });
};

export const conAgente = fn => async (request, { params }) => {
  try {
    const agente = await obtenerAgenteDeRequest(request);
    if (!agente) return fallo("No autorizado", 401);
    if (!origenValido(request)) return fallo("Origen no permitido", 403);
    const { id } = await params;
    if (!idValido(id)) return fallo("Propiedad inválida", 400);
    if (!(await agenteTienePropiedad(agente.id, id)))
      return fallo("Propiedad no encontrada o no asignada", 404);
    return await fn(request, id, { agenteId: agente.id });
  } catch (e) {
    console.error("marketing agente:", e?.code, e?.message);
    return fallo("No se pudo completar la solicitud", 503);
  }
};
