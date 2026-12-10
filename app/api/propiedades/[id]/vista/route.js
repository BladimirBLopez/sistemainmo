import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { sql } from "@/lib/db";
import { reservarVista } from "@/lib/vistas-limite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse/i;
const vacio = status => new NextResponse(null, { status });

export async function POST(request, { params }) {
  const { id } = await params;
  if (!/^[1-9]\d{0,18}$/.test(id)) return vacio(400);

  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT.test(ua)) return vacio(204);

  const ip = (request.headers.get("x-forwarded-for") || "")
    .split(",")[0].trim() || "0";

  const salt = process.env.VISTAS_SALT;
  if (!salt) return vacio(204);

  const visitante = createHash("sha256")
    .update(`${salt}|${ip}|${ua}`)
    .digest("hex");

  const ipHash = createHash("sha256")
    .update(`${salt}|ip|${ip}`)
    .digest("hex");

  try {
    if (!(await reservarVista(ipHash))) return vacio(204);
  } catch (e) {
    console.error("Error en límite de vistas:", e);
    return vacio(204);
  }

  try {
    await sql`
      INSERT INTO public.propiedad_vistas (propiedad_id, visitante)
      SELECT p.id, ${visitante}
      FROM public.propiedades p
      WHERE p.id = ${id} AND p.estado_publicacion = 'publicada'
      ON CONFLICT DO NOTHING
    `;
  } catch (e) {
    console.error("Error al registrar vista:", e);
  }
  return vacio(204);
}
