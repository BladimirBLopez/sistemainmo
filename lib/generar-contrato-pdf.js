import PDFDocument from "pdfkit";

const TIPOS = {
  contrato_reserva: "CONTRATO DE RESERVA",
  promesa_compraventa: "PROMESA DE COMPRAVENTA",
  compraventa: "CONTRATO DE COMPRAVENTA",
  adenda: "ADENDA CONTRACTUAL"
};

function texto(valor, defecto = "") {
  return String(valor ?? defecto).trim();
}

function fechaLegible(valor) {
  const f = texto(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return f || "No especificada";
  return f.split("-").reverse().join("/");
}

export function generarContratoPdf(contrato) {
  const codigo = texto(contrato.codigo, "SIN CÓDIGO");
  const tipo = TIPOS[contrato.tipo] || "DOCUMENTO CONTRACTUAL";
  const fecha = fechaLegible(contrato.fecha_emision);
  const lugar = texto(contrato.lugar_firma);
  const contenido = texto(contrato.contenido_snapshot);

  if (!contenido) {
    throw new Error("El contenido del contrato está vacío");
  }

  return new Promise((resolve, reject) => {
    const partes = [];

    const doc = new PDFDocument({
      size: "A4",
      margins: {
        top: 62,
        bottom: 70,
        left: 58,
        right: 58
      },
      bufferPages: true,
      compress: true,
      info: {
        Title: `${tipo} ${codigo}`,
        Author: "BOLIVIA MARKET",
        Subject: "Documento contractual inmobiliario"
      }
    });

    doc.on("data", parte => partes.push(parte));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(partes)));

    // ENCABEZADO
    doc
      .font("Helvetica-Bold")
      .fontSize(17)
      .fillColor("#24364b")
      .text("BOLIVIA MARKET", { align: "center" });

    doc.moveDown(0.3);

    doc
      .strokeColor("#c49a55")
      .lineWidth(2)
      .moveTo(58, doc.y)
      .lineTo(doc.page.width - 58, doc.y)
      .stroke();

    doc.moveDown(1.2);

    // TÍTULO
    doc
      .font("Helvetica-Bold")
      .fontSize(14)
      .fillColor("#24364b")
      .text(tipo, { align: "center" });

    doc.moveDown(1);

    // INFORMACIÓN DEL DOCUMENTO
    doc.font("Helvetica").fontSize(9).fillColor("#334155");

    doc.text(`Código: ${codigo}`);
    doc.text(`Fecha de emisión: ${fecha}`);

    if (lugar) {
      doc.text(`Lugar de firma: ${lugar}`);
    }

    doc.moveDown(1.5);

    // CONTENIDO CONTRACTUAL
    doc
      .font("Helvetica")
      .fontSize(10.5)
      .fillColor("#1e293b")
      .text(contenido, {
        width: doc.page.width - 116,
        align: "justify",
        lineGap: 3,
        paragraphGap: 7
      });

    // ESPACIO PARA FIRMAS
    if (doc.y > doc.page.height - doc.page.margins.bottom - 145) {
      doc.addPage();
    }

    doc.moveDown(2);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#24364b")
      .text("FIRMAS DE LAS PARTES", { align: "center" });

    doc.moveDown(3);

    const izquierda = doc.page.margins.left;
    const separacion = 34;
    const ancho = (
      doc.page.width -
      doc.page.margins.left -
      doc.page.margins.right -
      separacion
    ) / 2;

    const x1 = izquierda;
    const x2 = izquierda + ancho + separacion;
    const y = doc.y;

    for (const x of [x1, x2]) {
      doc
        .strokeColor("#475569")
        .lineWidth(0.7)
        .moveTo(x, y)
        .lineTo(x + ancho, y)
        .stroke();
    }

    doc.font("Helvetica").fontSize(8.5).fillColor("#334155");

    doc.text("FIRMA - PARTE 1", x1, y + 9, { width: ancho, align: "center" });
    doc.text("FIRMA - PARTE 2", x2, y + 9, { width: ancho, align: "center" });

    doc.text("Nombre y CI: __________________", x1, y + 29, {
      width: ancho,
      align: "center"
    });

    doc.text("Nombre y CI: __________________", x2, y + 29, {
      width: ancho,
      align: "center"
    });

    // PIE Y NUMERACIÓN DE TODAS LAS PÁGINAS
    const rango = doc.bufferedPageRange();

    for (let i = rango.start; i < rango.start + rango.count; i++) {
      doc.switchToPage(i);

      const pieY = doc.page.height - 48;

      doc
        .save()
        .strokeColor("#cbd5e1")
        .lineWidth(0.5)
        .moveTo(58, pieY - 8)
        .lineTo(doc.page.width - 58, pieY - 8)
        .stroke();

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#64748b")
        .text(
          `BOLIVIA MARKET | ${codigo} | Página ${i + 1} de ${rango.count}`,
          58,
          pieY,
          {
            width: doc.page.width - 116,
            align: "center",
            lineBreak: false
          }
        );

      doc.restore();
    }

    doc.end();
  });
}
