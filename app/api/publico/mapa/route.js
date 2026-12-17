import { NextResponse } from "next/server";

import {
  buscarPropiedadesPublicas
} from "@/lib/propiedades-publicas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const sp = new URL(request.url).searchParams;

  try {
    const resultado = await buscarPropiedadesPublicas(
      sp,
      {
        mapa: sp.get("modo") !== "general",
        limite: sp.get("modo") === "general" ? 24 : 200,
        offset: sp.get("offset"),
        bounds: {
          norte: sp.get("norte") ?? -9,
          sur: sp.get("sur") ?? -23,
          este: sp.get("este") ?? -57,
          oeste: sp.get("oeste") ?? -70
        }
      }
    );

    return NextResponse.json(resultado, {
      headers: {
        "Cache-Control":
          "no-store"
      }
    });

  } catch (e) {
    console.error("mapa publico:", e?.code);

    return NextResponse.json(
      { error: "No se pudo cargar el mapa" },
      { status: 503 }
    );
  }
}
