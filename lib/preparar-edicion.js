import {
  validarEdicionPropiedad,
  esquemaDatosDinamicos,
  completarDatosDinamicos
} from "@/lib/validacion-propiedad";

// Normaliza y valida la edicion. Devuelve { ok, p } o { ok:false, error }.
export function prepararEdicion(datos) {
  const tipo = typeof datos.tipo === "string" ? datos.tipo.trim() : "";
  let ops = Array.isArray(datos.operaciones) ? datos.operaciones : [];

  // Principal automatica: la marcada, o la primera.
  const ip = Math.max(0, ops.findIndex(o => o?.es_principal === true));
  ops = ops.map((o, i) => ({
    ...o,
    es_principal: i === ip,
    activa: i === ip ? true : o?.activa !== false
  }));

  const din = esquemaDatosDinamicos(tipo).safeParse(
    completarDatosDinamicos(tipo, {
      operaciones: ops,
      detalle: datos.detalle ?? {}
    })
  );

  if (!din.success) {
    const i = din.error.issues[0];
    return {
      ok: false,
      error: "Dato dinámico inválido: " +
        (i?.path?.join(".") || "datos") + ". " + (i?.message || "")
    };
  }

  const { operaciones, detalle } = din.data;
  const pr = operaciones.find(o => o.es_principal);

  const val = validarEdicionPropiedad.safeParse({
    ...datos,
    tipo_operacion: pr.tipo_operacion,
    precio: String(pr.precio),
    moneda: pr.moneda
  });

  if (!val.success) {
    return {
      ok: false,
      error: "Dato invalido: " + (val.error.issues[0]?.path?.[0] || "datos")
    };
  }

  return { ok: true, p: { ...val.data, operaciones, detalle } };
}
