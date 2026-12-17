import { NextResponse } from "next/server";
import {
  buscarPropiedadesPublicas,
  fichaPublicaResumen
} from "@/lib/propiedades-publicas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const p = new URL(request.url).searchParams;

  const maxTxt = p.get("max") || "";
  const max = /^\d{1,12}$/.test(maxTxt)
    ? maxTxt : "";

  try {
    const datos = await buscarPropiedadesPublicas({
      operacion: p.get("operacion"),
      tipo: p.get("tipo"),
      q: (p.get("zona") || "").trim().slice(0, 80),
      moneda: max
        ? (p.get("moneda") === "BOB" ? "BOB" : "USD")
        : "",
      max
    }, { limite: 3 });

    const resultados =
      datos.items.map(fichaPublicaResumen);

    return NextResponse.json(
      { resultados },
      { headers: { "Cache-Control": "no-store" } }
    );

  } catch {
    return NextResponse.json(
      { error: "No se pudo buscar." },
      { status: 500 }
    );
  }
}
