import { NextResponse } from "next/server";
import { liberarReservasVencidas } from "@/lib/liberar-reservas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`)
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    await liberarReservasVencidas();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("cron reservas:", e?.code, e?.message);
    return NextResponse.json({ error: "No se pudo ejecutar" }, { status: 503 });
  }
}
