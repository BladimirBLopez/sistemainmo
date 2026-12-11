import PDFDocument from "pdfkit";

const AZUL = "#24364b";
const GRIS = "#5b6675";
const VERDE = "#1d6b3a";
const MAX_BYTES = 3 * 1024 * 1024;
const L = 40;
const ANCHO = 515;

const OPERACIONES = {
  venta: "EN VENTA",
  alquiler: "EN ALQUILER",
  anticretico: "EN ANTICRÉTICO"
};

const texto = (v, d = "") => String(v ?? d).trim();

function numero(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function formatoM2(v) {
  const n = numero(v);
  if (n === null || n <= 0) return null;
  return `${Number.isInteger(n) ? n : n.toFixed(1)} m²`;
}

function precioLegible(precio, moneda) {
  const n = numero(precio);
  if (n === null) return "Consultar precio";
  return `${texto(moneda)} ${n.toLocaleString("es-BO", { maximumFractionDigits: 0 })}`.trim();
}

function urlMiniatura(url, w, h) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.hostname !== "res.cloudinary.com") return null;
    if (!u.pathname.includes("/image/upload/")) return null;
    u.pathname = u.pathname.replace(
      "/image/upload/",
      `/image/upload/c_fill,g_auto,w_${w},h_${h},q_auto:good,f_jpg/`
    );
    return u.toString();
  } catch {
    return null;
  }
}

async function descargar(url) {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const tipo = r.headers.get("content-type") || "";
    if (!/^image\/(jpeg|png)/i.test(tipo)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > 0 && buf.length <= MAX_BYTES ? buf : null;
  } catch {
    return null;
  }
}

export async function generarFichaPdf(p) {
  const fotos = Array.isArray(p.fotos) ? p.fotos : [];
  const [imgPortada, ...imgMini] = await Promise.all([
    descargar(urlMiniatura(fotos[0], 1030, 520)),
    ...fotos.slice(1, 4).map(f => descargar(urlMiniatura(f, 330, 200)))
  ]);

  const datos = [
    ["Dormitorios", numero(p.dormitorios)],
    ["Baños", numero(p.banos)],
    ["Parqueos", numero(p.parqueos)],
    ["Terreno", formatoM2(p.terreno)],
    ["Construida", formatoM2(p.construida)]
  ].filter(([, v]) => v !== null && v !== 0);

  const ubicacion = [p.zona, p.ciudad, p.departamento]
    .map(x => texto(x)).filter(Boolean).join(", ");

  return new Promise((resolve, reject) => {
    const partes = [];
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 40, bottom: 30, left: L, right: L },
      compress: true,
      info: {
        Title: `Ficha ${texto(p.titulo)}`.slice(0, 120),
        Author: "BOLIVIA MARKET",
        Subject: "Ficha comercial de propiedad"
      }
    });
    doc.on("data", x => partes.push(x));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(partes)));

    // ENCABEZADO
    doc.rect(0, 0, 595, 70).fill(AZUL);
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(20)
      .text("BOLIVIA MARKET", L, 24, { lineBreak: false });
    doc.font("Helvetica").fontSize(10)
      .text("Ficha comercial", L, 28, { width: ANCHO, align: "right", lineBreak: false });

    // PORTADA
    if (imgPortada) {
      try { doc.image(imgPortada, L, 85, { width: ANCHO, height: 260 }); }
      catch { /* imagen no válida */ }
    } else {
      doc.rect(L, 85, ANCHO, 260).fill("#e6e9ee");
      doc.fillColor(GRIS).font("Helvetica").fontSize(12)
        .text("Sin fotografía", L, 205, { width: ANCHO, align: "center", lineBreak: false });
    }

    if (p.enlace) doc.link(L, 85, ANCHO, 260, p.enlace);

    // TÍTULO, PRECIO, UBICACIÓN
    const op = OPERACIONES[p.tipo_operacion] || texto(p.tipo_operacion).toUpperCase();
    doc.fillColor(GRIS).font("Helvetica-Bold").fontSize(9)
      .text(`${op}  ·  ${texto(p.tipo).toUpperCase()}`, L, 358, { width: ANCHO, lineBreak: false });
    doc.fillColor(AZUL).font("Helvetica-Bold").fontSize(18)
      .text(texto(p.titulo), L, 374, { width: ANCHO, height: 48, ellipsis: true });
    doc.fillColor(VERDE).font("Helvetica-Bold").fontSize(22)
      .text(precioLegible(p.precio, p.moneda), L, 426, { width: ANCHO, lineBreak: false });
    doc.fillColor(GRIS).font("Helvetica").fontSize(11)
      .text(ubicacion, L, 454, { width: ANCHO, height: 16, ellipsis: true });

    // CARACTERÍSTICAS
    if (datos.length) {
      const gap = 8;
      const w = (ANCHO - gap * (datos.length - 1)) / datos.length;
      datos.forEach(([etiqueta, valor], i) => {
        const x = L + i * (w + gap);
        doc.roundedRect(x, 478, w, 44, 6).fill("#eef1f5");
        doc.fillColor(AZUL).font("Helvetica-Bold").fontSize(13)
          .text(String(valor), x, 486, { width: w, align: "center", lineBreak: false });
        doc.fillColor(GRIS).font("Helvetica").fontSize(8)
          .text(etiqueta, x, 505, { width: w, align: "center", lineBreak: false });
      });
    }

    // DESCRIPCIÓN
    const desc = texto(p.descripcion).slice(0, 1200);
    if (desc) {
      doc.fillColor(AZUL).font("Helvetica-Bold").fontSize(11)
        .text("Descripción", L, 534, { width: ANCHO, lineBreak: false });
      doc.fillColor("#333333").font("Helvetica").fontSize(10)
        .text(desc, L, 550, { width: ANCHO, height: 95, ellipsis: true });
    }

    // FOTOS ADICIONALES
    const gapF = 10;
    const wF = (ANCHO - gapF * 2) / 3;
    imgMini.forEach((buf, i) => {
      if (!buf) return;
      try { doc.image(buf, L + i * (wF + gapF), 660, { width: wF, height: 100 }); }
      catch { /* imagen no válida */ }
    });

    // PIE
    doc.moveTo(L, 772).lineTo(L + ANCHO, 772).lineWidth(0.5).strokeColor("#c9cfd8").stroke();
    const contacto = texto(p.contacto)
      ? `Consultas${texto(p.asesor) ? " con " + texto(p.asesor) : ""} por WhatsApp: ${texto(p.contacto)}  ·  Ref. #${texto(p.id)}`
      : `Ref. #${texto(p.id)}`;
    doc.fillColor(AZUL).font("Helvetica-Bold").fontSize(10)
      .text(contacto, L, 780, { width: ANCHO, align: "center", lineBreak: false });
    doc.fillColor(GRIS).font("Helvetica").fontSize(7)
      .text("Información referencial sujeta a cambios sin previo aviso.", L, 796,
        { width: ANCHO, align: "center", lineBreak: false });

    doc.end();
  });
}
