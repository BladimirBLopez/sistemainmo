import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "@/lib/db";
import { contactoDePropiedad } from "@/lib/marketing-datos";

// Plantillas: 1 = Clásica, 2 = Collage, 3 = Minimal clara.
const FORMATOS = { feed: [1080, 1350], historia: [1080, 1920], cuadrado: [1080, 1080] };
const OPERACIONES = { venta: "EN VENTA", alquiler: "EN ALQUILER", anticretico: "EN ANTICRÉTICO" };
const OPERACION_TXT = { venta: "en venta", alquiler: "en alquiler", anticretico: "en anticrético" };
const SELLOS = { reservada: "RESERVADA", vendida: "VENDIDA", alquilada: "ALQUILADA", anticretada: "ANTICRETADA" };
const MONEDAS = { BOB: "Bs", USD: "$us" };
const PRIORIDAD_COLLAGE = ["sala", "cocina", "dormitorio", "comedor", "bano", "patio", "vista", "comunes", "garaje", "otros"];

const ORO = "#c8923a";
const ORO_CLARO = "#e1c36f";
const AZUL = "#0f1f5c";
const AZUL_OSC = "#0a1440";
const GRIS = "#5b6478";
const BLANCO = "#ffffff";

const fallo = (error, status) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

const texto = (v, d = "") => String(v ?? d).trim();
const recortar = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

function numero(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function precioLegible(precio, moneda, operacion) {
  const n = numero(precio);
  if (n === null) return "Consultar precio";
  const m = MONEDAS[texto(moneda)] || texto(moneda);
  const cifra = n.toLocaleString("es-BO", { maximumFractionDigits: 0 });
  return (m + " " + cifra + (operacion === "alquiler" ? " /mes" : "")).trim();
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
      !u.pathname.startsWith("/" + nube + "/image/upload/")
    ) return null;
    u.pathname = u.pathname.replace(
      "/image/upload/",
      "/image/upload/c_fill,g_auto,w_" + Math.round(w) + ",h_" + Math.round(h) + ",q_auto:good,f_jpg/"
    );
    const r = await fetch(u, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || buf.length > 4 * 1024 * 1024) return null;
    return "data:image/jpeg;base64," + buf.toString("base64");
  } catch {
    return null;
  }
}

// ---------- Íconos (trazos simples) ----------
const TRAZOS = {
  cama: ["M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5", "M3 18h18", "M3 18v2", "M21 18v2",
    "M6 11V8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3", "M13 11V8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3"],
  bano: ["M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z", "M6 12V6a2 2 0 0 1 2-2h1", "M8 19l-1 2", "M16 19l1 2"],
  auto: ["M5 16H4a1 1 0 0 1-1-1v-3l2-5h14l2 5v3a1 1 0 0 1-1 1h-1", "M4 12h16",
    "M7 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0", "M13 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0"],
  area: ["M4 4h16v16H4z", "M4 9h3", "M4 14h3", "M9 4v3", "M14 4v3"],
  whatsapp: ["M3 21l1.6-4.6A9 9 0 1 1 7.6 19.4z", "M9 9.5c0 3 2.5 5.5 5.5 5.5"]
};

function icono(nombre, tam, color) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {TRAZOS[nombre].map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

function filaDatos(datos, color, tam) {
  if (!datos.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: tam * 0.9, marginTop: tam * 0.6 }}>
      {datos.map(x => (
        <div key={x.icono} style={{ display: "flex", alignItems: "center", gap: tam * 0.3 }}>
          {icono(x.icono, tam * 1.15, color)}
          <div style={{ display: "flex", fontSize: tam, color, fontWeight: 700 }}>{x.valor}</div>
        </div>
      ))}
    </div>
  );
}

function logo(claro, tam = 34) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: tam, fontWeight: 700, letterSpacing: tam * 0.12, color: claro ? BLANCO : AZUL_OSC }}>
        BOLIVIA
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 2 }}>
        <div style={{ display: "flex", width: tam * 0.9, height: 3, background: ORO }} />
        <div style={{ display: "flex", fontSize: tam * 0.55, fontWeight: 700, letterSpacing: tam * 0.18, color: ORO }}>
          MARKET
        </div>
      </div>
    </div>
  );
}

function insignia(t, tam = 26) {
  if (!t) return null;
  return (
    <div style={{
      display: "flex", background: ORO, color: BLANCO, fontSize: tam, fontWeight: 700,
      padding: tam * 0.45 + "px " + tam * 1.05 + "px", borderRadius: 999, letterSpacing: 2
    }}>
      {t}
    </div>
  );
}

function contacto(d, color, tam = 28) {
  if (!d.contacto) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {icono("whatsapp", tam * 1.2, color)}
      <div style={{ display: "flex", fontSize: tam, fontWeight: 700, color }}>{d.contacto}</div>
    </div>
  );
}

function sello(d) {
  if (!d.sello) return null;
  return (
    <div style={{
      position: "absolute", top: d.historia ? 330 : 120, right: -150, width: 640, display: "flex",
      justifyContent: "center", background: "#b42318", color: BLANCO, fontSize: 44, fontWeight: 700,
      letterSpacing: 6, padding: "16px 0", transform: "rotate(35deg)"
    }}>
      {d.sello}
    </div>
  );
}

// ---------- 1. Clásica ----------
function plantillaClasica(d) {
  const { W, H, historia } = d;
  const arriba = historia ? 250 : 56;
  const abajo = historia ? 330 : 52;
  return (
    <div style={{ display: "flex", position: "relative", width: W, height: H, overflow: "hidden", background: AZUL_OSC, fontFamily: "Inter" }}>
      {d.fotos[0] ? (
        <img src={d.fotos[0]} width={W} height={H}
          style={{ position: "absolute", top: 0, left: 0, width: W, height: H, objectFit: "cover" }} />
      ) : null}
      <div style={{
        position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex",
        backgroundImage: "linear-gradient(to bottom, rgba(10,20,64,0.75) 0%, rgba(10,20,64,0) 22%, rgba(10,20,64,0) 55%, rgba(10,20,64,0.55) 75%)"
      }} />
      <div style={{
        position: "absolute", top: arriba, left: 60, right: 60, display: "flex",
        justifyContent: "space-between", alignItems: "center"
      }}>
        {logo(true)}
        {insignia(d.operacion)}
      </div>
      {sello(d)}
      <div style={{
        position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column",
        background: AZUL_OSC, borderTop: "8px solid " + ORO, padding: "40px 60px " + abajo + "px"
      }}>
        <div style={{ display: "flex", fontSize: historia ? 104 : 92, fontWeight: 700, color: ORO_CLARO, lineHeight: 1 }}>
          {d.precio}
        </div>
        <div style={{ display: "flex", fontSize: 36, color: BLANCO, marginTop: 16 }}>
          {d.linea}
        </div>
        {filaDatos(d.datos, BLANCO, 34)}
        <div style={{ display: "flex", marginTop: 26 }}>
          {contacto(d, "rgba(255,255,255,0.9)", 28)}
        </div>
      </div>
    </div>
  );
}

// ---------- 2. Collage ----------
function plantillaCollage(d) {
  const { W, H, historia, medidas } = d;
  const { padTop, padBot, pad, gap, anchoIn, altoPrincipal, altoChica, anchoChica } = medidas;
  const [f0, f1, f2] = d.fotos;
  const caja = (src, w, h) => (
    <div style={{ display: "flex", width: w, height: h, borderRadius: 20, overflow: "hidden", background: AZUL }}>
      {src ? <img src={src} width={w} height={h} style={{ width: w, height: h, objectFit: "cover" }} /> : null}
    </div>
  );
  return (
    <div style={{
      display: "flex", flexDirection: "column", position: "relative", width: W, height: H, overflow: "hidden",
      background: AZUL_OSC, fontFamily: "Inter", padding: padTop + "px " + pad + "px " + padBot + "px"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 90 }}>
        {logo(true, 32)}
        {insignia(d.operacion, 24)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap, marginTop: 20 }}>
        {caja(f0, anchoIn, altoPrincipal)}
        {altoChica > 0 ? (
          <div style={{ display: "flex", gap }}>
            {caja(f1, f2 ? anchoChica : anchoIn, altoChica)}
            {f2 ? caja(f2, anchoChica, altoChica) : null}
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 28 }}>
        <div style={{ display: "flex", fontSize: historia ? 92 : 80, fontWeight: 700, color: ORO_CLARO, lineHeight: 1 }}>
          {d.precio}
        </div>
        <div style={{ display: "flex", fontSize: 32, color: BLANCO, marginTop: 12 }}>
          {d.linea}
        </div>
        {filaDatos(d.datos, BLANCO, 30)}
        <div style={{ display: "flex", marginTop: 20 }}>
          {contacto(d, "rgba(255,255,255,0.9)", 26)}
        </div>
      </div>
      {sello(d)}
    </div>
  );
}

// ---------- 3. Minimal clara ----------
function plantillaMinimal(d) {
  const { W, H, historia } = d;
  const pad = 56;
  const padTop = historia ? 250 : 56;
  const padBot = historia ? 330 : 56;
  const anchoFoto = W - pad * 2;
  const altoFoto = historia ? 880 : 720;
  return (
    <div style={{
      display: "flex", flexDirection: "column", position: "relative", width: W, height: H, overflow: "hidden",
      background: BLANCO, fontFamily: "Inter", padding: padTop + "px " + pad + "px " + padBot + "px"
    }}>
      <div style={{ display: "flex", position: "relative", width: anchoFoto, height: altoFoto, borderRadius: 28, overflow: "hidden", background: "#e8ecf4" }}>
        {d.fotos[0] ? (
          <img src={d.fotos[0]} width={anchoFoto} height={altoFoto}
            style={{ position: "absolute", top: 0, left: 0, width: anchoFoto, height: altoFoto, objectFit: "cover" }} />
        ) : null}
        <div style={{ position: "absolute", top: 24, left: 24, display: "flex" }}>
          {insignia(d.operacion, 24)}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", marginTop: 34 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: ORO, letterSpacing: 4 }}>
            {d.etiqueta}
          </div>
          <div style={{ display: "flex", fontSize: historia ? 100 : 88, fontWeight: 700, color: AZUL_OSC, lineHeight: 1, marginTop: 12 }}>
            {d.precio}
          </div>
          <div style={{ display: "flex", fontSize: 34, color: GRIS, marginTop: 14 }}>
            {d.ubicacion}
          </div>
          {filaDatos(d.datos, AZUL_OSC, 32)}
        </div>
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          borderTop: "2px solid #e5e8ef", paddingTop: 24, marginTop: 24
        }}>
          {logo(false, 30)}
          {contacto(d, AZUL_OSC, 24)}
        </div>
      </div>
      {sello(d)}
    </div>
  );
}

// URL de Cloudinary con recorte inteligente al tamaño pedido.
function urlTransformada(url, w, h) {
  try {
    const u = new URL(url);
    const nube = process.env.CLOUDINARY_CLOUD_NAME;
    if (u.protocol !== "https:" || u.hostname !== "res.cloudinary.com" || !nube ||
        !u.pathname.startsWith("/" + nube + "/image/upload/")) return "";
    u.pathname = u.pathname.replace("/image/upload/",
      "/image/upload/c_fill,g_auto,w_" + w + ",h_" + h + ",q_auto:good,f_jpg/");
    return u.toString();
  } catch {
    return "";
  }
}

// Fotos para el video: portada y luego una por ambiente (sin planos), máx. 7.
const ORDEN_VIDEO = ["fachada", "sala", "comedor", "cocina", "dormitorio", "bano", "patio", "vista", "comunes", "garaje", "otros"];
function fotosParaVideo(lista) {
  const base = lista.filter(f => f.ambiente !== "plano");
  if (!base.length) return [];
  const portada = base.find(f => f.es_portada) || base[0];
  const resto = base.filter(f => f !== portada);
  const elegidas = [portada];
  for (const amb of ORDEN_VIDEO) {
    const f = resto.find(x => (x.ambiente || "otros") === amb && !elegidas.includes(x));
    if (f) elegidas.push(f);
    if (elegidas.length >= 7) break;
  }
  for (const f of resto) {
    if (elegidas.length >= 7) break;
    if (!elegidas.includes(f)) elegidas.push(f);
  }
  return elegidas;
}

function elegirFotosCollage(lista) {
  if (!lista.length) return [];
  const sinPlano = lista.filter(f => f.ambiente !== "plano");
  const base = sinPlano.length ? sinPlano : lista;
  const principal = base.find(f => f.es_portada) || base[0];
  const resto = base.filter(f => f !== principal);
  const pos = f => {
    const i = PRIORIDAD_COLLAGE.indexOf(f.ambiente || "otros");
    return i < 0 ? 99 : i;
  };
  const elegidas = [];
  const usados = new Set();
  for (const f of [...resto].sort((a, b) => pos(a) - pos(b))) {
    if (elegidas.length >= 2) break;
    if (usados.has(f.ambiente) && resto.some(x => !usados.has(x.ambiente) && !elegidas.includes(x))) continue;
    elegidas.push(f);
    usados.add(f.ambiente);
  }
  for (const f of resto) {
    if (elegidas.length >= 2) break;
    if (!elegidas.includes(f)) elegidas.push(f);
  }
  return [principal, ...elegidas];
}

export async function responderDiseno(request, id, { agenteId }) {
  const q = new URL(request.url).searchParams;
  const claveFormato = Object.hasOwn(FORMATOS, q.get("formato")) ? q.get("formato") : "feed";
  const plantilla = ["2", "3"].includes(q.get("plantilla")) ? Number(q.get("plantilla")) : 1;
  const [W, H] = FORMATOS[claveFormato];
  const historia = claveFormato === "historia";

  try {
    const [p] = await sql`
      SELECT pr.titulo, pr.tipo, pr.departamento, pr.ciudad, pr.zona, pr.estado_comercial,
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

    const listaFotos = await sql`
      SELECT secure_url, ambiente, es_portada FROM public.propiedad_imagenes
      WHERE propiedad_id = ${id}::bigint
      ORDER BY es_portada DESC, orden ASC, id ASC LIMIT 40`;

    const n = v => numero(v);
    const area = n(p.construida) > 0 ? n(p.construida) : n(p.terreno);
    const datos = [
      n(p.dormitorios) > 0 && { icono: "cama", valor: String(n(p.dormitorios)) },
      n(p.banos) > 0 && { icono: "bano", valor: String(n(p.banos)) },
      n(p.parqueos) > 0 && { icono: "auto", valor: String(n(p.parqueos)) },
      area > 0 && { icono: "area", valor: area.toLocaleString("es-BO", { maximumFractionDigits: 0 }) + " m²" }
    ].filter(Boolean);

    const ct = await contactoDePropiedad(id, agenteId);
    const wa = texto(ct.telefono);
    const asesor = texto(ct.nombre).split(" ")[0];
    const tipo = texto(p.tipo);
    const ubicacion = recortar([p.zona, p.ciudad].map(x => texto(x)).filter(Boolean).join(", "), 44);

    const base = {
      operacion: OPERACIONES[p.tipo_operacion] || texto(p.tipo_operacion).toUpperCase(),
      sello: SELLOS[p.estado_comercial] || "",
      precio: precioLegible(p.precio, p.moneda, p.tipo_operacion),
      linea: recortar([tipo, ubicacion].filter(Boolean).join(" · "), 46),
      ubicacion,
      etiqueta: (tipo + " " + (OPERACION_TXT[p.tipo_operacion] || "")).trim().toUpperCase(),
      datos,
      contacto: wa ? (asesor ? asesor + " · " : "") + wa : ""
    };

    // Datos para el video (se arma en el navegador).
    if (q.get("datos") === "video") {
      return NextResponse.json(
        {
          ok: true,
          ...base,
          fotos: fotosParaVideo(listaFotos).map(f => ({
            url: urlTransformada(f.secure_url, 1188, 2112),
            ambiente: f.ambiente || "otros"
          })).filter(f => f.url)
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Medidas del collage
    const pad = 48, gap = 16;
    const padTop = historia ? 240 : 44;
    const padBot = historia ? 320 : 44;
    const anchoIn = W - pad * 2;
    const espacioFotos = H - padTop - padBot - 90 - 20 - (historia ? 330 : 290);
    const elegidas = plantilla === 2 ? elegirFotosCollage(listaFotos) : listaFotos.slice(0, 1);
    const hayChicas = plantilla === 2 && elegidas.length > 1;
    const altoPrincipal = Math.round(hayChicas ? (espacioFotos - gap) * 0.62 : espacioFotos);
    const altoChica = hayChicas ? espacioFotos - gap - altoPrincipal : 0;
    const anchoChica = Math.floor((anchoIn - gap) / 2);

    const tamanos = plantilla === 1
      ? [[W, H]]
      : plantilla === 3
        ? [[W - 112, historia ? 880 : 720]]
        : [[anchoIn, altoPrincipal], [elegidas[2] ? anchoChica : anchoIn, altoChica], [anchoChica, altoChica]];

    const [fotos, fuentes] = await Promise.all([
      Promise.all(elegidas.slice(0, tamanos.length).map((f, i) =>
        fotoDataUri(f.secure_url, tamanos[i][0], tamanos[i][1]))),
      cargarFuentes()
    ]);

    const d = {
      ...base, W, H, historia, fotos,
      medidas: { padTop, padBot, pad, gap, anchoIn, altoPrincipal, altoChica, anchoChica }
    };

    const vista = plantilla === 2 ? plantillaCollage(d) : plantilla === 3 ? plantillaMinimal(d) : plantillaClasica(d);
    const imagen = new ImageResponse(vista, { width: W, height: H, fonts: fuentes });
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
