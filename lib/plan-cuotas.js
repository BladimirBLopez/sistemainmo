// Plan de cobro en centavos enteros (sin errores de decimales).
const aCentavos = v => {
  const [e, d = ""] = String(v ?? "0").split(".");
  return Number(e) * 100 + Number((d + "00").slice(0, 2));
};
const deCentavos = c =>
  `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;

function sumarMeses(fecha, n) {
  const [y, m, d] = fecha.split("-").map(Number);
  const t = (m - 1) + n;
  const ny = y + Math.floor(t / 12);
  const nm = t % 12;
  const ultimo = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  const dia = Math.min(d, ultimo);
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function planCuotas(p) {
  const total = aCentavos(p.precioTotal);
  const ant = aCentavos(p.anticipo);
  const conInicial = p.modalidad === "cuotas" || p.modalidad === "credito_bancario";
  const ini = conInicial ? aCentavos(p.inicial) : 0;
  const resto = total - ant - ini;
  if (total <= 0 || resto < 0)
    return { error: "El anticipo más la inicial superan el precio" };
  const items = [];
  const poner = (concepto, monto, vence) => items.push({
    numero: items.length + 1, concepto, monto: deCentavos(monto), vence_en: vence
  });
  if (ant > 0) poner("anticipo", ant, p.fechaVenta);
  if (ini > 0) poner("inicial", ini, p.fechaVenta);
  if (resto > 0) {
    if (p.modalidad === "contado") poner("pago_unico", resto, p.primerVencimiento);
    else if (p.modalidad === "credito_bancario")
      poner("desembolso_banco", resto, p.primerVencimiento);
    else {
      const n = Number(p.numCuotas);
      if (!Number.isInteger(n) || n < 1 || n > 360)
        return { error: "Cantidad de cuotas inválida" };
      const base = Math.floor(resto / n);
      if (base < 1) return { error: "El saldo es muy pequeño para tantas cuotas" };
      for (let i = 0; i < n; i++)
        poner("cuota", i === n - 1 ? resto - base * (n - 1) : base,
          sumarMeses(p.primerVencimiento, i));
    }
  }
  return { items };
}
