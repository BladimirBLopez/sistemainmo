import { cookies } from "next/headers";
import { COOKIE_NAME, verificarSesion } from "@/lib/auth";
import { sql } from "@/lib/db";
import { NextResponse as R } from "next/server";
import PDFDocument from "pdfkit";

async function auth() {
  const s = await cookies();
  if (!(await verificarSesion(s.get(COOKIE_NAME)?.value)))
    return R.json({ error: "No autorizado" }, { status: 401 });
  return null;
}

const dinero = (v, m) => Number(v||0).toLocaleString("es-BO",{minimumFractionDigits:2}) + " " + m;

function crearPDF(titulo, cabeceras, filas, totales) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 40, layout: "landscape" });
    const chunks = [];
    doc.on("data", c => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    doc.fontSize(16).font("Helvetica-Bold").text("BOLIVIA MARKET", { align: "center" });
    doc.fontSize(12).font("Helvetica").text(titulo, { align: "center" });
    doc.moveDown(0.3);
    doc.fontSize(8).fillColor("#666").text("Generado: " + new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" }), { align: "center" });
    doc.moveDown();

    const startX = 40;
    let y = doc.y;
    const colW = Math.floor((doc.page.width - 80) / cabeceras.length);

    // cabeceras
    doc.fontSize(9).font("Helvetica-Bold").fillColor("#333");
    cabeceras.forEach((c, i) => {
      doc.text(c, startX + i * colW, y, { width: colW - 5, align: i >= cabeceras.length - 2 ? "right" : "left" });
    });
    y += 18;
    doc.moveTo(startX, y).lineTo(doc.page.width - 40, y).strokeColor("#ccc").stroke();
    y += 5;

    // filas
    doc.font("Helvetica").fontSize(8).fillColor("#444");
    filas.forEach(fila => {
      if (y > doc.page.height - 60) { doc.addPage(); y = 40; }
      fila.forEach((val, i) => {
        doc.text(String(val ?? "—"), startX + i * colW, y, { width: colW - 5, align: i >= cabeceras.length - 2 ? "right" : "left" });
      });
      y += 16;
    });

    // totales
    if (totales) {
      y += 5;
      doc.moveTo(startX, y).lineTo(doc.page.width - 40, y).strokeColor("#ccc").stroke();
      y += 8;
      doc.font("Helvetica-Bold").fontSize(9).fillColor("#111");
      totales.forEach((val, i) => {
        doc.text(String(val ?? ""), startX + i * colW, y, { width: colW - 5, align: i >= cabeceras.length - 2 ? "right" : "left" });
      });
    }

    doc.end();
  });
}

export async function GET(req) {
  const e = await auth(); if (e) return e;
  const url = new URL(req.url);
  const tipo = url.searchParams.get("tipo");

  if (tipo === "ventas") {
    const rows = await sql`
      SELECT v.fecha_venta::text AS fecha, p.titulo AS propiedad, c.nombre_completo AS cliente,
        a.nombre_completo AS agente, v.precio_total::text AS precio, v.moneda, v.estado,
        v.comision_porcentaje
      FROM public.ventas v
      LEFT JOIN public.propiedades p ON p.id = v.propiedad_id
      LEFT JOIN public.clientes c ON c.id = v.cliente_id
      LEFT JOIN public.agentes a ON a.id = v.agente_id
      ORDER BY v.fecha_venta DESC`;
    const cab = ["Fecha","Propiedad","Cliente","Agente","Estado","%Com","Precio"];
    const filas = rows.map(r => [r.fecha?.slice(0,10), r.propiedad, r.cliente, r.agente, r.estado, (r.comision_porcentaje||0)+"%", dinero(r.precio, r.moneda)]);
    const tBOB = rows.filter(r=>r.moneda==="BOB").reduce((s,r)=>s+Number(r.precio||0),0);
    const tUSD = rows.filter(r=>r.moneda==="USD").reduce((s,r)=>s+Number(r.precio||0),0);
    const tots = ["","","","",`${rows.length} ventas`,"",`${tBOB>0?dinero(tBOB,"BOB"):""} ${tUSD>0?dinero(tUSD,"USD"):""}`];
    const buf = await crearPDF("Reporte de Ventas", cab, filas, tots);
    return new R(buf, { headers: { "Content-Type":"application/pdf", "Content-Disposition":'attachment; filename="reporte_ventas.pdf"' }});
  }

  if (tipo === "cobranza") {
    const rows = await sql`
      SELECT p.fecha_pago::text AS fecha, cl.nombre_completo AS cliente,
        pr.titulo AS propiedad, p.monto::text AS monto, p.moneda, p.metodo_pago, p.estado
      FROM public.pagos p
      LEFT JOIN public.ventas v ON v.id = p.venta_id
      LEFT JOIN public.clientes cl ON cl.id = v.cliente_id
      LEFT JOIN public.propiedades pr ON pr.id = v.propiedad_id
      ORDER BY p.fecha_pago DESC`;
    const cab = ["Fecha","Cliente","Propiedad","Método","Estado","Monto"];
    const filas = rows.map(r => [r.fecha?.slice(0,10), r.cliente, r.propiedad, r.metodo_pago, r.estado, dinero(r.monto, r.moneda)]);
    const tBOB = rows.filter(r=>r.moneda==="BOB"&&r.estado==="verificado").reduce((s,r)=>s+Number(r.monto||0),0);
    const tUSD = rows.filter(r=>r.moneda==="USD"&&r.estado==="verificado").reduce((s,r)=>s+Number(r.monto||0),0);
    const tots = ["","","","",`${rows.length} pagos`,`${tBOB>0?dinero(tBOB,"BOB"):""} ${tUSD>0?dinero(tUSD,"USD"):""}`];
    const buf = await crearPDF("Reporte de Cobranza", cab, filas, tots);
    return new R(buf, { headers: { "Content-Type":"application/pdf", "Content-Disposition":'attachment; filename="reporte_cobranza.pdf"' }});
  }

  if (tipo === "gastos") {
    const rows = await sql`
      SELECT g.fecha::text, pr.nombre AS proyecto, g.categoria, g.concepto,
        p.nombre AS proveedor, g.monto::text, g.moneda
      FROM public.proyecto_gastos g
      JOIN public.proyectos pr ON pr.id = g.proyecto_id
      LEFT JOIN public.proveedores p ON p.id = g.proveedor_id
      ORDER BY g.fecha DESC`;
    const cab = ["Fecha","Proyecto","Categoría","Concepto","Proveedor","Monto"];
    const filas = rows.map(r => [r.fecha?.slice(0,10), r.proyecto, r.categoria?.replaceAll("_"," "), r.concepto, r.proveedor, dinero(r.monto, r.moneda)]);
    const tBOB = rows.filter(r=>r.moneda==="BOB").reduce((s,r)=>s+Number(r.monto||0),0);
    const tUSD = rows.filter(r=>r.moneda==="USD").reduce((s,r)=>s+Number(r.monto||0),0);
    const tots = ["","","","",`${rows.length} gastos`,`${tBOB>0?dinero(tBOB,"BOB"):""} ${tUSD>0?dinero(tUSD,"USD"):""}`];
    const buf = await crearPDF("Reporte de Gastos de Obra", cab, filas, tots);
    return new R(buf, { headers: { "Content-Type":"application/pdf", "Content-Disposition":'attachment; filename="reporte_gastos.pdf"' }});
  }

  return R.json({ error: "Tipo de reporte no válido. Use: ventas, cobranza, gastos" }, { status: 400 });
}
