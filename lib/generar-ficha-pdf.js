import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import path from "node:path";
import { CAMPOS_POR_TIPO } from "@/lib/tipos-propiedad";

// Colores de la marca (tailwind.config.js)
const AZUL = "#0a1440";
const AZUL2 = "#1e35af";
const CELESTE = "#eff4ff";
const ORO = "#c8923a";
const ORO_CLARO = "#e1c36f";
const GRIS = "#64748b";
const TEXTO = "#334155";
const BORDE = "#e2e8f0";
const VERDE_WA = "#1fa855";

const PAG_W = 595.28;
const M = 36;
const W = PAG_W - M * 2;
const COL = 330;
const XD = M + COL + 12;
const WD = W - COL - 12;
const MAX_BYTES = 3 * 1024 * 1024;

const OPS = {
  venta: ["EN VENTA", "Venta"],
  alquiler: ["EN ALQUILER", "Alquiler"],
  anticretico: ["EN ANTICRÉTICO", "Anticrético"]
};

const texto = (v, d = "") => String(v ?? d).trim();

function numero(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function m2(v) {
  const n = numero(v);
  if (n === null || n <= 0) return null;
  return `${n.toLocaleString("es-BO", { maximumFractionDigits: 1 })} m²`;
}

function precio(valor, moneda) {
  const n = numero(valor);
  if (n === null || n <= 0) return "Consultar";
  const mon = moneda === "USD" ? "USD" : "Bs";
  const t = n.toLocaleString("es-BO", { maximumFractionDigits: 0 });
  return `${mon} ${t}`;
}

function miniatura(url, w, h) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || u.hostname !== "res.cloudinary.com")
      return null;
    if (!u.pathname.includes("/image/upload/")) return null;
    u.pathname = u.pathname.replace("/image/upload/",
      `/image/upload/c_fill,g_auto,w_${w},h_${h},q_auto:good,f_jpg/`);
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

function extras(tipo, detalle) {
  const defs = (CAMPOS_POR_TIPO[tipo] || []).filter(d => !d.columna);
  const d = detalle && typeof detalle === "object" ? detalle : {};
  const lista = [];
  for (const def of defs) {
    const v = d[def.key];
    if (v === null || v === undefined || v === "") continue;
    if (def.tipo === "si_no") {
      if (v === true || ["true", "si", "sí"].includes(String(v)))
        lista.push(def.label);
    } else if (Array.isArray(v)) {
      if (v.length) lista.push(`${def.label}: ${v.join(", ")}`);
    } else if (def.tipo === "numero") {
      const n = numero(v);
      if (n !== null) lista.push(`${def.label}: ${n}` +
        (def.unidad ? ` ${def.unidad}` : ""));
    } else {
      lista.push(`${def.label}: ${texto(v)}`);
    }
  }
  return lista.slice(0, 8);
}

function whatsapp(tel) {
  let n = texto(tel).replace(/\D/g, "");
  if (n.length === 8) n = "591" + n;
  return n.length >= 8 ? `https://wa.me/${n}` : null;
}

function dibujarQr(doc, url, x, y, lado) {
  try {
    const q = QRCode.create(url, { errorCorrectionLevel: "M" });
    const n = q.modules.size;
    const c = lado / n;
    for (let f = 0; f < n; f++)
      for (let k = 0; k < n; k++)
        if (q.modules.get(f, k)) doc.rect(x + k * c, y + f * c, c, c);
    doc.fill(AZUL);
    return true;
  } catch {
    return false;
  }
}

function elegirFuentes(doc) {
  try {
    const dir = path.join(process.cwd(), "lib", "fuentes");
    doc.registerFont("R", path.join(dir, "Inter-400.woff"));
    doc.registerFont("B", path.join(dir, "Inter-700.woff"));
    doc.font("B");
    doc.font("R");
    return { R: "R", B: "B" };
  } catch {
    return { R: "Helvetica", B: "Helvetica-Bold" };
  }
}

export async function generarFichaPdf(p) {
  const fotos = Array.isArray(p.fotos) ? p.fotos : [];
  const [portada, ...mini] = await Promise.all([
    descargar(miniatura(fotos[0], 1046, 472)),
    ...fotos.slice(1, 4).map(f => descargar(miniatura(f, 320, 220)))
  ]);

  const ops = (Array.isArray(p.operaciones) && p.operaciones.length
    ? p.operaciones
    : [{ tipo_operacion: p.tipo_operacion, precio: p.precio,
         moneda: p.moneda }]).slice(0, 3);
  const principal = ops[0];

  const datos = [
    ["Dormitorios", numero(p.dormitorios)],
    ["Baños", numero(p.banos)],
    ["Parqueos", numero(p.parqueos)],
    ["Terreno", m2(p.terreno)],
    ["Construida", m2(p.construida)]
  ].filter(([, v]) => v !== null && v !== 0);

  const ubicacion = [p.zona, p.ciudad, p.departamento]
    .map(x => texto(x)).filter(Boolean).join(", ");
  const lista = extras(p.tipo, p.detalle);
  const fecha = new Date().toLocaleDateString("es-BO",
    { timeZone: "America/La_Paz" });

  return new Promise((resolve, reject) => {
    const partes = [];
    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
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
    const F = elegirFuentes(doc);
    const sinSalto = { lineBreak: false };

    // ENCABEZADO
    doc.rect(0, 0, PAG_W, 62).fill(AZUL);
    doc.rect(0, 62, PAG_W, 4).fill(ORO);
    doc.fillColor("#ffffff").font(F.B).fontSize(19)
      .text("BOLIVIA MARKET", M, 21, sinSalto);
    doc.fillColor(ORO_CLARO).font(F.B).fontSize(8)
      .text("FICHA COMERCIAL", M, 20,
        { width: W, align: "right", characterSpacing: 1.2, ...sinSalto });
    doc.fillColor("#ffffff").font(F.R).fontSize(8)
      .text(`Ref. #${texto(p.id)}  ·  ${fecha}`, M, 33,
        { width: W, align: "right", ...sinSalto });

    // FOTO PRINCIPAL
    const yF = 80;
    const hF = 236;
    if (portada) {
      try {
        doc.image(portada, M, yF, { width: W, height: hF });
      } catch { /* imagen no valida */ }
    } else {
      doc.rect(M, yF, W, hF).fill("#e8edf5");
      doc.fillColor(GRIS).font(F.R).fontSize(11)
        .text("Sin fotografía", M, yF + hF / 2 - 6,
          { width: W, align: "center", ...sinSalto });
    }
    if (p.enlace) doc.link(M, yF, W, hF, p.enlace);

    const etiqueta = OPS[principal?.tipo_operacion]?.[0] ||
      texto(principal?.tipo_operacion).toUpperCase();
    if (etiqueta) {
      doc.font(F.B).fontSize(9);
      const wE = doc.widthOfString(etiqueta) + 24;
      doc.roundedRect(M + 12, yF + 12, wE, 22, 11).fill(ORO);
      doc.fillColor("#ffffff")
        .text(etiqueta, M + 12, yF + 18.5,
          { width: wE, align: "center", ...sinSalto });
    }

    // TITULO Y UBICACION (columna izquierda)
    const yT = 330;
    doc.fillColor(ORO).font(F.B).fontSize(8)
      .text(texto(p.tipo).toUpperCase() || "INMUEBLE", M, yT,
        { width: COL, characterSpacing: 1.2, ...sinSalto });
    doc.fillColor(AZUL).font(F.B).fontSize(17)
      .text(texto(p.titulo), M, yT + 14,
        { width: COL, height: 44, ellipsis: true, lineGap: 1 });
    if (ubicacion)
      doc.fillColor(GRIS).font(F.R).fontSize(10)
        .text(ubicacion, M, yT + 62,
          { width: COL, height: 14, ellipsis: true });

    // PRECIOS (columna derecha)
    const hP = 76;
    doc.roundedRect(XD, yT, WD, hP, 10).fill(CELESTE);
    const nombreOp = OPS[principal?.tipo_operacion]?.[1] || "Precio";
    doc.fillColor(GRIS).font(F.B).fontSize(7.5)
      .text(nombreOp.toUpperCase(), XD + 14, yT + 12,
        { width: WD - 28, characterSpacing: 1, ...sinSalto });
    doc.fillColor(AZUL2).font(F.B).fontSize(20)
      .text(precio(principal?.precio, principal?.moneda),
        XD + 14, yT + 25, { width: WD - 28, ...sinSalto });
    ops.slice(1).forEach((o, i) => {
      doc.fillColor(TEXTO).font(F.R).fontSize(8.5)
        .text(`${OPS[o.tipo_operacion]?.[1] || o.tipo_operacion}: ` +
          precio(o.precio, o.moneda), XD + 14, yT + 50 + i * 11,
          { width: WD - 28, ...sinSalto });
    });

    // DATOS PRINCIPALES
    const yD = 418;
    if (datos.length) {
      const gap = 8;
      const w = (W - gap * (datos.length - 1)) / datos.length;
      datos.forEach(([nombre, valor], i) => {
        const x = M + i * (w + gap);
        doc.roundedRect(x, yD, w, 46, 8).fill("#f5f7fb");
        doc.roundedRect(x, yD, 3, 46, 1.5).fill(ORO);
        doc.fillColor(AZUL).font(F.B).fontSize(14)
          .text(String(valor), x, yD + 9,
            { width: w, align: "center", ...sinSalto });
        doc.fillColor(GRIS).font(F.R).fontSize(7.5)
          .text(nombre, x, yD + 29,
            { width: w, align: "center", ...sinSalto });
      });
    }

    // DESCRIPCION Y CARACTERISTICAS (izquierda)
    const titulo = (t, y) => {
      doc.fillColor(AZUL).font(F.B).fontSize(10.5)
        .text(t, M, y, sinSalto);
      doc.rect(M, y + 15, 24, 2).fill(ORO);
    };
    let y = 480;
    const hMax = lista.length ? 96 : 150;
    const desc = texto(p.descripcion).slice(0, 1500);
    if (desc) {
      titulo("Descripción", y);
      doc.fillColor(TEXTO).font(F.R).fontSize(9.5)
        .text(desc, M, y + 24,
          { width: COL, height: hMax, ellipsis: true, lineGap: 2 });
      y += 24 + hMax + 10;
    }
    if (lista.length) {
      titulo("Características", y);
      const wC = (COL - 10) / 2;
      lista.forEach((t, i) => {
        const x = M + (i % 2) * (wC + 10);
        const yy = y + 26 + Math.floor(i / 2) * 15;
        doc.circle(x + 3, yy + 4.5, 2.2).fill(ORO);
        doc.fillColor(TEXTO).font(F.R).fontSize(8.5)
          .text(t, x + 10, yy, { width: wC - 10, height: 11,
            ellipsis: true, ...sinSalto });
      });
    }

    // FOTOS ADICIONALES (izquierda, abajo)
    const yM = 680;
    const wM = (COL - 16) / 3;
    mini.forEach((buf, i) => {
      if (!buf) return;
      try {
        doc.image(buf, M + i * (wM + 8), yM,
          { width: wM, height: 72 });
      } catch { /* imagen no valida */ }
    });

    // TARJETA DEL ASESOR (derecha)
    const yA = 480;
    const hA = 272;
    doc.roundedRect(XD, yA, WD, hA, 12).fill(AZUL);
    doc.fillColor(ORO_CLARO).font(F.B).fontSize(7.5)
      .text(p.asesor ? "TU ASESOR" : "CONTÁCTANOS", XD + 16, yA + 16,
        { width: WD - 32, characterSpacing: 1.2, ...sinSalto });
    doc.fillColor("#ffffff").font(F.B).fontSize(12)
      .text(texto(p.asesor) || "Bolivia Market", XD + 16, yA + 30,
        { width: WD - 32, height: 16, ellipsis: true, ...sinSalto });
    if (texto(p.contacto))
      doc.fillColor("#cbd5e1").font(F.R).fontSize(9.5)
        .text(texto(p.contacto), XD + 16, yA + 48,
          { width: WD - 32, ...sinSalto });

    const wa = whatsapp(p.contacto);
    if (wa) {
      doc.roundedRect(XD + 16, yA + 68, WD - 32, 30, 15).fill(VERDE_WA);
      doc.fillColor("#ffffff").font(F.B).fontSize(9.5)
        .text("Escribir por WhatsApp", XD + 16, yA + 78,
          { width: WD - 32, align: "center", ...sinSalto });
      doc.link(XD + 16, yA + 68, WD - 32, 30, wa);
    }

    const lado = 118;
    const xQ = XD + (WD - lado - 16) / 2;
    const yQ = yA + 112;
    if (p.enlaceQr) {
      doc.roundedRect(xQ, yQ, lado + 16, lado + 16, 8).fill("#ffffff");
      if (dibujarQr(doc, p.enlaceQr, xQ + 8, yQ + 8, lado)) {
        doc.link(xQ, yQ, lado + 16, lado + 16, p.enlaceQr);
        doc.fillColor("#cbd5e1").font(F.R).fontSize(7.5)
          .text("Escanea para ver fotos, mapa y más",
            XD + 10, yQ + lado + 24,
            { width: WD - 20, align: "center", ...sinSalto });
      }
    }

    // PIE
    doc.moveTo(M, 772).lineTo(M + W, 772)
      .lineWidth(0.5).strokeColor(BORDE).stroke();
    doc.fillColor(AZUL).font(F.B).fontSize(8.5)
      .text("BOLIVIA MARKET  ·  Constructora y bienes raíces",
        M, 782, sinSalto);
    doc.fillColor(GRIS).font(F.R).fontSize(7)
      .text("Información referencial sujeta a cambios sin previo aviso.",
        M, 784, { width: W, align: "right", ...sinSalto });

    doc.end();
  });
}
