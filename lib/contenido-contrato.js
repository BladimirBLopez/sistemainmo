const dinero = (moneda, valor) =>
  `${moneda} ${Number(valor).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fechaCorta = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v.split("-").reverse().join("/") : "sin fecha");

const parte = (c, rol) => {
  if (!c) return `${rol}: (datos por completar antes de la firma).`;
  const doc = c.numero_documento
    ? `${c.tipo_documento || "documento"} N.º ${c.numero_documento}`
    : "documento (por completar)";
  const dom = c.direccion || c.ciudad || "(domicilio por completar)";
  return `${rol}: ${c.nombre_completo}, con ${doc}, domiciliado(a) en ${dom}, teléfono ${c.telefono}.`;
};

const inmueble = p => {
  const ubic = [p.direccion_privada, p.zona, p.ciudad, p.departamento].filter(Boolean).join(", ")
    || "(ubicación por completar)";
  const sup = [
    p.terreno ? `superficie de terreno ${p.terreno} m²` : null,
    p.construida ? `superficie construida ${p.construida} m²` : null
  ].filter(Boolean).join(", ");
  return `${p.titulo} (${p.tipo_propiedad}), ubicado en ${ubic}${sup ? `, con ${sup}` : ""}`;
};

export function armarContenidoContrato(d) {
  const hoy = new Date().toLocaleDateString("es-BO", {
    day: "numeric", month: "long", year: "numeric", timeZone: "America/La_Paz"
  });
  const lugar = d.lugar || "(lugar por completar)";
  const L = [];

  L.push(`En ${lugar}, a ${hoy}, se celebra el presente documento entre las partes siguientes:`);
  L.push(parte(d.vendedor, "EL VENDEDOR / PROPIETARIO"));
  L.push(parte(d.comprador, "EL COMPRADOR"));
  L.push(`CLÁUSULA PRIMERA – OBJETO.\nEl presente documento tiene por objeto el inmueble: ${inmueble(d.propiedad)}.`);

  if (d.tipo === "contrato_reserva") {
    L.push(`CLÁUSULA SEGUNDA – PRECIO Y ANTICIPO.\nEl precio de referencia del inmueble es ${dinero(d.moneda, d.precio)}. EL COMPRADOR entrega ${dinero(d.moneda, d.anticipo)} en calidad de anticipo de reserva (método: ${d.metodo_anticipo}), con fecha ${fechaCorta(d.fecha_reserva)}. El saldo pendiente de ${dinero(d.moneda, d.saldo)} se pagará al formalizar la compraventa.`);
    L.push(`CLÁUSULA TERCERA – PLAZO DE LA RESERVA.\nLa reserva se mantiene vigente hasta el ${fechaCorta(d.vence_en)}. Durante ese plazo el inmueble no será ofrecido a terceros.`);
    L.push("CLÁUSULA CUARTA – EFECTOS.\nSi dentro del plazo las partes formalizan la compraventa, el anticipo se aplicará al precio. Si EL COMPRADOR desiste o el plazo vence sin formalizarse, se estará a lo acordado por las partes por escrito respecto del anticipo.");
  } else {
    const etiqueta = d.tipo === "promesa_compraventa" ? "promete comprar y EL VENDEDOR promete vender" : "compra y EL VENDEDOR vende";
    L.push(`CLÁUSULA SEGUNDA – PRECIO.\nEL COMPRADOR ${etiqueta} el inmueble por el precio total de ${dinero(d.moneda, d.precio)}.`);
    L.push(`CLÁUSULA TERCERA – FORMA DE PAGO.\nModalidad: ${d.modalidad}. Anticipo/pagos iniciales: ${dinero(d.moneda, d.anticipo)}. Saldo: ${dinero(d.moneda, d.saldo)}.${
      d.cuotas.length
        ? "\nPlan de pagos:\n" + d.cuotas.map(c =>
            `- Cuota ${c.numero} (${c.concepto}): ${dinero(d.moneda, c.monto)}, vence el ${fechaCorta(c.vence_en)}.`).join("\n")
        : ""}`);
    L.push("CLÁUSULA CUARTA – OBLIGACIONES.\nEL VENDEDOR garantiza ser titular del inmueble y que se encuentra libre de gravámenes no declarados. EL COMPRADOR se obliga a pagar en los plazos indicados. El incumplimiento de cualquiera de las partes faculta a la otra a exigir el cumplimiento o la resolución, conforme a ley.");
  }

  L.push("CLÁUSULA FINAL – CONFORMIDAD.\nLas partes declaran haber leído y comprendido este documento y lo firman en señal de conformidad, en dos ejemplares de un mismo tenor.");
  if (d.observaciones) L.push(`OBSERVACIONES.\n${d.observaciones}`);
  return L.join("\n\n");
}
