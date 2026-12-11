import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "@/lib/db";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { contactoDePropiedad } from "@/lib/marketing-datos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const FORMATOS = { feed: [1080, 1350], historia: [1080, 1920], cuadrado: [1080, 1080] };
const OPERACIONES = { venta: "EN VENTA", alquiler: "EN ALQUILER", anticretico: "EN ANTICRÉTICO" };
const ORO = "#c8923a";
const ORO_CLARO = "#e1c36f";
const AZUL = "#0f1f5c";
const AZUL_OSC = "#0a1440";

const fallo = (error, status) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

const texto = (v, d = "") => String(v ?? d).trim();
const recortar = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

function numero(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function precioLegible(precio, moneda) {
  const n = numero(precio);
  if (n === null) return "Consultar precio";
  return `${texto(moneda)} ${n.toLocaleString("es-BO", { maximumFractionDigits: 0 })}`.trim();
}

let fuentesCache;
async function cargarFuentes() {
  if (fuentesCache) return fuentesCache;
  const dir = path.join(process.cwd(), "lib", "fuentes");
  const leer = async nombre => {
    const b = await readFile(path.join(dir, nombre));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  };
  fuentesCache = [
    { name: "Inter", data: await leer("Inter-400.woff"), weight: 400, style: "normal" },
    { name: "Inter", data: await leer("Inter-700.woff"), weight: 700, style: "normal" }
  ];
  return fuentesCache;
}

async function fotoDataUri(url, w, h) {
  try {
    const u = new URL(url);
    const nube = process.env.CLOUDINARY_CLOUD_NAME;
    if (
      u.protocol !== "https:" ||
      u.hostname !== "res.cloudinary.com" ||
      !nube ||
      !u.pathname.startsWith(`/${nube}/image/upload/`)
    ) return null;
    u.pathname = u.pathname.replace(
      "/image/upload/",
      `/image/upload/c_fill,g_auto,w_${w},h_${h},q_auto:good,f_jpg/`
    );
    const r = await fetch(u, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || buf.length > 4 * 1024 * 1024) return null;
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

function marca() {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: 38, fontWeight: 700, color: "#ffffff", letterSpacing: 4 }}>
        {"BOLIVIA MARKET"}
      </div>
      <div style={{ display: "flex", width: 72, height: 4, background: ORO, marginTop: 8 }} />
    </div>
  );
}

function insignia(t) {
  if (!t) return null;
  return (
    <div style={{
      display: "flex", background: ORO, color: "#ffffff", fontSize: 28, fontWeight: 700,
      padding: "12px 28px", borderRadius: 999, letterSpacing: 2
    }}>
      {t}
    </div>
  );
}

function chips(lista) {
  if (!lista.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 26 }}>
      {lista.map(c => (
        <div key={c} style={{
          display: "flex", fontSize: 28, color: "#ffffff", padding: "10px 22px",
          borderRadius: 999, background: "rgba(255,255,255,0.16)"
        }}>
          {c}
        </div>
      ))}
    </div>
  );
}

function plantillaFoto(d) {
  const { W, H, historia, foto } = d;
  const padTop = historia ? 230 : 64;
  const padBot = historia ? 290 : 64;
  const tTitulo = historia ? 76 : 66;
  const tPrecio = historia ? 100 : 88;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, background: AZUL_OSC, fontFamily: "Inter" }}>
      {foto ? (
        <img src={foto} width={W} height={H}
          style={{ position: "absolute", top: 0, left: 0, width: W, height: H, objectFit: "cover" }} />
      ) : null}
      <div style={{
        position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex",
        backgroundImage: "linear-gradient(to bottom, rgba(10,20,64,0.65) 0%, rgba(10,20,64,0) 26%, rgba(10,20,64,0.2) 44%, rgba(10,20,64,0.96) 100%)"
      }} />
      <div style={{
        position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex",
        flexDirection: "column", justifyContent: "space-between",
        padding: `${padTop}px 72px ${padBot}px`
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {marca()}
          {insignia(d.operacion)}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: ORO_CLARO, letterSpacing: 3 }}>
            {d.tipoTxt}
          </div>
          <div style={{ display: "flex", fontSize: tTitulo, fontWeight: 700, color: "#ffffff", lineHeight: 1.1, marginTop: 14 }}>
            {d.titulo}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "rgba(255,255,255,0.88)", marginTop: 16 }}>
            {d.ubicacion}
          </div>
          <div style={{ display: "flex", fontSize: tPrecio, fontWeight: 700, color: ORO_CLARO, marginTop: 26 }}>
            {d.precio}
          </div>
          {chips(d.chips)}
          {d.contacto ? (
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: "#ffffff", marginTop: 34 }}>
              {d.contacto}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function plantillaTarjeta(d) {
  const { W, H, historia, foto, formato } = d;
  const padX = 64;
  const padTop = historia ? 200 : 56;
  const padBot = historia ? 260 : 56;
  const altoFoto = formato.alto;
  const tTitulo = historia ? 66 : 56;
  const tPrecio = historia ? 88 : 76;
  return (
    <div style={{
      display: "flex", flexDirection: "column", width: W, height: H, fontFamily: "Inter",
      backgroundImage: "linear-gradient(to bottom, #0f1f5c 0%, #0a1440 100%)",
      padding: `${padTop}px ${padX}px ${padBot}px`
    }}>
      <div style={{
        display: "flex", position: "relative", width: W - padX * 2, height: altoFoto,
        borderRadius: 28, overflow: "hidden", background: "#16286e"
      }}>
        {foto ? (
          <img src={foto} width={W - padX * 2} height={altoFoto}
            style={{ position: "absolute", top: 0, left: 0, width: W - padX * 2, height: altoFoto, objectFit: "cover" }} />
        ) : null}
        <div style={{ position: "absolute", top: 24, left: 24, display: "flex" }}>
          {insignia(d.operacion)}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", marginTop: 30 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: ORO_CLARO, letterSpacing: 3 }}>
            {d.tipoTxt}
          </div>
          <div style={{ display: "flex", fontSize: tTitulo, fontWeight: 700, color: "#ffffff", lineHeight: 1.1, marginTop: 10 }}>
            {d.titulo}
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.85)", marginTop: 12 }}>
            {d.ubicacion}
          </div>
          <div style={{ display: "flex", fontSize: tPrecio, fontWeight: 700, color: ORO_CLARO, marginTop: 18 }}>
            {d.precio}
          </div>
          {chips(d.chips)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24 }}>
          {marca()}
          {d.contacto ? (
            <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#ffffff" }}>
              {d.contacto}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export async function GET(request, { params }) {
  if (!(await verificarSesion(request.cookies.get(COOKIE_NAME)?.value)))
    return fallo("No autorizado", 401);

  const { id } = await params;
  if (!/^[1-9]\d{0,17}$/.test(id)) return fallo("Propiedad inválida", 400);

  const q = new URL(request.url).searchParams;
  const claveFormato = Object.hasOwn(FORMATOS, q.get("formato")) ? q.get("formato") : "feed";
  const plantilla = q.get("plantilla") === "2" ? 2 : 1;
  const [W, H] = FORMATOS[claveFormato];
  const altoTarjeta = { feed: 600, historia: 860, cuadrado: 420 }[claveFormato];

  try {
    const [p] = await sql`
      SELECT pr.titulo, pr.tipo, pr.departamento, pr.ciudad, pr.zona,
             pr.dormitorios, pr.banos, pr.parqueos,
             pr.superficie_terreno_m2::text AS terreno,
             pr.superficie_construida_m2::text AS construida,
             COALESCE(po.tipo_operacion, pr.tipo_operacion) AS tipo_operacion,
             COALESCE(po.precio, pr.precio)::text AS precio,
             COALESCE(po.moneda, pr.moneda) AS moneda
      FROM public.propiedades pr
      LEFT JOIN LATERAL (
        SELECT tipo_operacion, precio, moneda FROM public.propiedad_operaciones
        WHERE propiedad_id = pr.id AND activa
        ORDER BY es_principal DESC, tipo_operacion LIMIT 1
      ) po ON true
      WHERE pr.id = ${id}::bigint`;
    if (!p) return fallo("La propiedad no existe", 404);

    const [portada] = await sql`
      SELECT secure_url FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}::bigint
      ORDER BY es_portada DESC, orden ASC, id ASC LIMIT 1`;

    const fw = plantilla === 1 ? W : W - 128;
    const fh = plantilla === 1 ? H : altoTarjeta;
    const [foto, fuentes] = await Promise.all([
      portada ? fotoDataUri(portada.secure_url, fw, fh) : null,
      cargarFuentes()
    ]);

    const n = v => numero(v);
    const lista = [
      n(p.dormitorios) > 0 && `${n(p.dormitorios)} dorm.`,
      n(p.banos) > 0 && `${n(p.banos)} baños`,
      n(p.parqueos) > 0 && `${n(p.parqueos)} parqueos`,
      n(p.construida) > 0 && `${n(p.construida)} m² constr.`,
      n(p.terreno) > 0 && `${n(p.terreno)} m² terreno`
    ].filter(Boolean).slice(0, 4);

    const ct = await contactoDePropiedad(id);
    const wa = texto(ct.telefono);
    const asesor = texto(ct.nombre).split(" ")[0];
    const datos = {
      W, H, foto,
      historia: claveFormato === "historia",
      formato: { alto: altoTarjeta },
      operacion: OPERACIONES[p.tipo_operacion] || texto(p.tipo_operacion).toUpperCase(),
      tipoTxt: texto(p.tipo).toUpperCase(),
      titulo: recortar(texto(p.titulo), 62),
      ubicacion: recortar([p.zona, p.ciudad].map(x => texto(x)).filter(Boolean).join(", "), 60),
      precio: precioLegible(p.precio, p.moneda),
      chips: lista,
      contacto: wa ? `${asesor ? asesor + " · " : ""}WhatsApp ${wa}` : ""
    };

    const imagen = new ImageResponse(
      plantilla === 1 ? plantillaFoto(datos) : plantillaTarjeta(datos),
      { width: W, height: H, fonts: fuentes }
    );
    const buffer = await imagen.arrayBuffer();

    return new Response(buffer, {
      status: 200,
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store" }
    });
  } catch (e) {
    console.error("diseno og:", e?.code, e?.message);
    return fallo("No se pudo generar el diseño", 503);
  }
}
