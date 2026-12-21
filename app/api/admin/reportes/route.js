import PDFDocument from "pdfkit";
import { cookies } from "next/headers";
import { COOKIE_NAME } from "@/lib/auth";
import { verificarSesion } from "@/lib/auth-admin";
import { sql } from "@/lib/db";
import { fecha, numero } from "@/lib/formato";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ESTADOS = {
  activa: "Activa", completada: "Completada", anulada: "Anulada",
  registrado: "Registrado", anulado: "Anulado"
};
const METODOS = {
  efectivo: "Efectivo", qr: "QR", transferencia: "Transferencia", deposito: "Depósito"
};

// Cada reporte: titulo, columnas [encabezado, ancho, valor(fila)]
// y su consulta.
const REPORTES = {
  ventas: {
    titulo: "Ventas",
    columnas: [
      ["Fecha", 70, r => fecha(r.fecha_venta)],
      ["Propiedad", 170, r => r.propiedad || "—"],
      ["Cliente", 130, r => r.cliente || "—"],
      ["Asesor", 110, r => r.asesor || "—"],
      ["Precio", 90, r => numero(r.precio_total)],
      ["Moneda", 45, r => r.moneda],
      ["Estado", 70, r => ESTADOS[r.estado] || r.estado]
    ],
    consultar: () => sql`
      SELECT v.fecha_venta::text AS fecha_venta, v.precio_total, v.moneda, v.estado,
        c.nombre_completo AS cliente, a.nombre_completo AS asesor, p.titulo AS propiedad
      FROM public.ventas v
      LEFT JOIN public.clientes c ON c.id = v.cliente_id
      LEFT JOIN public.agentes a ON a.id = v.agente_id
      LEFT JOIN public.propiedades p ON p.id = v.propiedad_id
      ORDER BY v.fecha_venta DESC, v.id DESC
      LIMIT 500
    `
  },
  cobranza: {
    titulo: "Cobranza",
    columnas: [
      ["Fecha", 70, r => fecha(r.fecha_pago)],
      ["Cliente", 150, r => r.cliente || "—"],
      ["Propiedad", 170, r => r.propiedad || "—"],
      ["Monto", 90, r => numero(r.monto)],
      ["Moneda", 45, r => r.moneda],
      ["Método", 80, r => METODOS[r.metodo] || r.metodo],
      ["Estado", 70, r => ESTADOS[r.estado] || r.estado]
    ],
    consultar: () => sql`
      SELECT pg.fecha_pago::text AS fecha_pago, pg.monto, pg.moneda, pg.metodo, pg.estado,
        c.nombre_completo AS cliente, p.titulo AS propiedad
      FROM public.pagos pg
      LEFT JOIN public.ventas v ON v.id = pg.venta_id
      LEFT JOIN public.clientes c ON c.id = v.cliente_id
      LEFT JOIN public.propiedades p ON p.id = v.propiedad_id
      ORDER BY pg.fecha_pago DESC, pg.id DESC
      LIMIT 500
    `
  },
  gastos: {
    titulo: "Gastos de obra",
    columnas: [
      ["Fecha", 70, r => fecha(r.fecha)],
      ["Proyecto", 140, r => r.proyecto || "—"],
      ["Categoría", 90, r => String(r.categoria || "").replaceAll("_", " ")],
      ["Concepto", 200, r => r.concepto || ""],
      ["Proveedor", 120, r => r.proveedor || "—"],
      ["Monto", 80, r => numero(r.monto)],
      ["Moneda", 45, r => r.moneda]
    ],
    consultar: () => sql`
      SELECT g.fecha::text AS fecha, g.categoria, g.concepto, g.monto, g.moneda,
        p.nombre AS proyecto, pr.nombre AS proveedor
      FROM public.proyecto_gastos g
      LEFT JOIN public.proyectos p ON p.id = g.proyecto_id
      LEFT JOIN public.proveedores pr ON pr.id = g.proveedor_id
      ORDER BY g.fecha DESC, g.id DESC
      LIMIT 500
    `
  }
};

const MARGEN = 40;
const LIMITE = 612 - MARGEN; // alto de carta horizontal

function tabla(doc, columnas, filas) {
  const xs = columnas.reduce((acc, [, ancho], i) => {
    acc.push(i === 0 ? MARGEN : acc[i - 1] + columnas[i - 1][1]);
    return acc;
  }, []);

  const fila = (valores, negrita) => {
    doc.font(negrita ? "Helvetica-Bold" : "Helvetica").fontSize(8);
    const alto = Math.max(...valores.map((v, i) =>
      doc.heightOfString(String(v), { width: columnas[i][1] - 6 }))) + 6;

    if (doc.y + alto > LIMITE) doc.addPage();

    const y = doc.y;
    valores.forEach((v, i) =>
      doc.text(String(v), xs[i], y, { width: columnas[i][1] - 6 }));
    doc.y = y + alto;
    doc.x = MARGEN;
  };

  fila(columnas.map(([titulo]) => titulo), true);
  filas.forEach(r => fila(columnas.map(([, , valor]) => valor(r) ?? "")));

  if (filas.length === 0) {
    doc.font("Helvetica").fontSize(9).text("Sin registros.", MARGEN);
  }
}

export async function GET(request) {
  const almacen = await cookies();

  if (!(await verificarSesion(almacen.get(COOKIE_NAME)?.value))) {
    return new Response("No autorizado", { status: 401 });
  }

  const tipo = new URL(request.url).searchParams.get("tipo");
  const reporte = Object.hasOwn(REPORTES, tipo) ? REPORTES[tipo] : null;

  if (!reporte) {
    return new Response("Tipo inválido", { status: 400 });
  }

  try {
    const filas = await reporte.consultar();

    const doc = new PDFDocument({ layout: "landscape", size: "letter", margin: MARGEN });
    const partes = [];
    doc.on("data", parte => partes.push(parte));
    const fin = new Promise(resolver => doc.on("end", resolver));

    doc.font("Helvetica-Bold").fontSize(16)
      .text(`BOLIVIA MARKET · Reporte de ${reporte.titulo}`, { align: "center" });
    doc.font("Helvetica").fontSize(9)
      .text(`Generado el ${fecha(new Date())} · ${filas.length} registros`, { align: "center" });
    doc.moveDown();

    tabla(doc, reporte.columnas, filas);

    doc.end();
    await fin;

    return new Response(Buffer.concat(partes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=reporte_${tipo}.pdf`,
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    console.error("Reporte:", tipo, error?.code ?? error?.message);
    return new Response("No se pudo generar el reporte", { status: 503 });
  }
}
